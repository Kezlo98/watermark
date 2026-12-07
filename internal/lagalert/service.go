package lagalert

import (
	"context"
	"log"
	"path"
	"sync"
	"time"

	"watermark-01/internal/kafka"
	"watermark-01/internal/lagrecorder"
)

// LagAlertService monitors consumer group lag and emits alerts.
// The poll loop always runs while a cluster is monitored; alerting and tracked
// recording are opt-in via alert config.
type LagAlertService struct {
	kafkaSvc    *kafka.KafkaService
	store       *HistoryStore
	notifier    *Notifier
	recorder    *lagrecorder.Recorder
	ctx         context.Context
	cancel      context.CancelFunc
	running     bool
	mu          sync.Mutex
	clusterID   string
	// breachState tracks current alert level per group (empty = healthy)
	breachState map[string]AlertLevel
	// activeChartTopics/Groups are ephemeral entity lists set by frontend
	// for recording untracked entities currently shown on chart.
	activeChartTopics []string
	activeChartGroups []string
}

// NewLagAlertService creates a new LagAlertService.
func NewLagAlertService(kafkaSvc *kafka.KafkaService, configDir string) *LagAlertService {
	store := NewHistoryStore(configDir)
	// Run initial cleanup on startup
	store.RunCleanupIfNeeded()
	return &LagAlertService{
		kafkaSvc:    kafkaSvc,
		store:       store,
		notifier:    NewNotifier(),
		recorder:    lagrecorder.NewRecorder(configDir),
		breachState: make(map[string]AlertLevel),
	}
}

// SetContext stores the Wails runtime context for EventsEmit.
func (s *LagAlertService) SetContext(ctx context.Context) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.ctx = ctx
}

// Start begins the poll loop. The loop always records the active-group lag total;
// alerting and tracked recording stay gated by config inside pollOnce.
func (s *LagAlertService) Start(clusterID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	log.Printf("lagalert: Start() called for cluster=%s", clusterID)

	// Load persisted time-series data for charting
	if err := s.recorder.Load(clusterID); err != nil {
		log.Printf("lagalert: load recorder data: %v", err)
	}

	cfg := s.store.GetClusterConfig(clusterID)
	interval := 30 * time.Second
	recording, rules := false, 0
	if cfg != nil {
		recording, rules = cfg.RecordingEnabled, len(cfg.Rules)
		if cfg.PollIntervalSec > 0 {
			interval = time.Duration(cfg.PollIntervalSec) * time.Second
		}
	}

	log.Printf("lagalert: Start() launching poll loop — recording=%v interval=%v rules=%d", recording, interval, rules)

	// Stop any existing poller first
	s.stopLocked()

	ctx, cancel := context.WithCancel(context.Background())
	s.cancel = cancel
	s.running = true
	s.clusterID = clusterID
	s.breachState = make(map[string]AlertLevel)

	go s.pollLoop(ctx, clusterID, interval)
}

// Stop gracefully stops the poll loop.
func (s *LagAlertService) Stop() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.stopLocked()
}

// RestartMonitoring stops the current poller and re-evaluates config.
// Called by frontend after user saves alert config for the first time.
func (s *LagAlertService) RestartMonitoring(clusterID string) {
	s.Stop()
	s.Start(clusterID)
}

// stopLocked stops the poller. Caller must hold s.mu.
func (s *LagAlertService) stopLocked() {
	if s.running && s.cancel != nil {
		s.cancel()
		s.cancel = nil
	}
	s.running = false
	s.notifier.Reset()
	s.activeChartTopics = nil
	s.activeChartGroups = nil
}

// SetActiveChartEntities updates the ephemeral chart entity list.
// Called by frontend whenever chart selection changes.
func (s *LagAlertService) SetActiveChartEntities(topics []string, groups []string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.activeChartTopics = topics
	s.activeChartGroups = groups
}

// --- Helpers ---

// hasEnabledRules returns true if at least one rule is enabled.
func hasEnabledRules(rules []AlertRule) bool {
	for _, r := range rules {
		if r.Enabled {
			return true
		}
	}
	return false
}

// matchesAnyGlob returns true if name matches any glob pattern.
func matchesAnyGlob(name string, patterns []string) bool {
	for _, p := range patterns {
		if matched, _ := path.Match(p, name); matched {
			return true
		}
	}
	return false
}

// contains returns true if slice contains item.
func contains(slice []string, item string) bool {
	for _, s := range slice {
		if s == item {
			return true
		}
	}
	return false
}

// determineLevel returns the alert level for a given lag and rule.
// Returns empty string if lag is below warning threshold.
func determineLevel(lag int64, rule *AlertRule) AlertLevel {
	if rule.CriticalLag > 0 && lag >= rule.CriticalLag {
		return AlertLevelCritical
	}
	if rule.WarningLag > 0 && lag >= rule.WarningLag {
		return AlertLevelWarning
	}
	return ""
}

// matchRule returns the most specific enabled rule matching groupName.
// Specificity: exact match > prefix glob > catch-all.
func matchRule(groupName string, rules []AlertRule) *AlertRule {
	var best *AlertRule
	bestScore := -1

	for i := range rules {
		r := &rules[i]
		if !r.Enabled {
			continue
		}
		matched, err := path.Match(r.GroupPattern, groupName)
		if err != nil || !matched {
			continue
		}
		score := specificity(r.GroupPattern)
		if score > bestScore {
			bestScore = score
			best = r
		}
	}
	return best
}

// specificity scores a glob pattern: exact > prefix-* > catch-all.
func specificity(pattern string) int {
	if pattern == "*" {
		return 1
	}
	// Count non-wildcard prefix length
	for i, c := range pattern {
		if c == '*' || c == '?' || c == '[' {
			return i*10 + 2
		}
	}
	// No wildcards — exact match
	return len(pattern)*100 + 3
}
