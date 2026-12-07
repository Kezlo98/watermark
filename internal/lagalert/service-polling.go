package lagalert

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"watermark-01/internal/kafka"
	"watermark-01/internal/lagrecorder"

	"github.com/google/uuid"
	"github.com/wailsapp/wails/v3/pkg/application"
)

// pollLoop runs the periodic lag check. Uses panic recovery like consumers.go.
// Executes an immediate first poll before waiting for the ticker.
func (s *LagAlertService) pollLoop(ctx context.Context, clusterID string, interval time.Duration) {
	log.Printf("lagalert: pollLoop started for cluster=%s interval=%v", clusterID, interval)

	// Immediate first poll so data appears without waiting for full interval
	func() {
		defer func() {
			if r := recover(); r != nil {
				log.Printf("lagalert: recovered panic in initial poll: %v", r)
			}
		}()
		if err := s.pollOnce(ctx, clusterID, interval); err != nil {
			log.Printf("lagalert: initial poll error: %v", err)
		}
	}()

	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Printf("lagalert: pollLoop stopped for cluster=%s", clusterID)
			return
		case <-ticker.C:
			func() {
				defer func() {
					if r := recover(); r != nil {
						log.Printf("lagalert: recovered panic in poll: %v", r)
					}
				}()
				if err := s.pollOnce(ctx, clusterID, interval); err != nil {
					log.Printf("lagalert: poll error: %v", err)
				}
				// Run hourly cleanup if due (single disk-read)
				s.store.RunCleanupIfNeeded()
			}()
		}
	}
}

// activeTotalLag sums lag of non-stale groups (mirrors frontend isStale: Empty/Dead).
func activeTotalLag(groups []kafka.ConsumerGroup) int64 {
	var total int64
	for _, g := range groups {
		if g.State != "Empty" && g.State != "Dead" {
			total += g.TotalLag
		}
	}
	return total
}

// buildSnapshot carries the active total unless the read was partial (no point beats a wrong one).
// Tracked groups/topics are added only when tracked is true, skipping entities flagged unreliable.
func buildSnapshot(now time.Time, res kafka.PollResult, cfg *ClusterAlertConfig, tracked bool) lagrecorder.LagSnapshot {
	snapshot := lagrecorder.LagSnapshot{
		Timestamp: now,
		Groups:    make(map[string]int64),
		Topics:    make(map[string]int64),
	}
	if !res.Partial() {
		active := activeTotalLag(res.Groups)
		snapshot.ActiveTotal = &active
	}
	if !tracked {
		return snapshot
	}

	// Empty TrackedGroups/TrackedTopics = record nothing (opt-in); exclude wins over include
	for _, g := range res.Groups {
		if res.UnreliableGroups[g.GroupID] {
			continue
		}
		included := len(cfg.TrackedGroups) > 0 && matchesAnyGlob(g.GroupID, cfg.TrackedGroups)
		excluded := len(cfg.ExcludedGroups) > 0 && matchesAnyGlob(g.GroupID, cfg.ExcludedGroups)
		if included && !excluded {
			snapshot.Groups[g.GroupID] = g.TotalLag
		}
	}
	for _, tl := range res.Topics {
		if res.UnreliableTopics[tl.Topic] {
			continue
		}
		included := len(cfg.TrackedTopics) > 0 && matchesAnyGlob(tl.Topic, cfg.TrackedTopics)
		excluded := len(cfg.ExcludedTopics) > 0 && matchesAnyGlob(tl.Topic, cfg.ExcludedTopics)
		if included && !excluded {
			snapshot.Topics[tl.Topic] = tl.TotalLag
		}
	}
	return snapshot
}

// recordPoll classifies a lag read and records the chart snapshot.
// proceed is false when the tick must not continue to alert evaluation.
func (s *LagAlertService) recordPoll(ctx context.Context, clusterID string, cfg *ClusterAlertConfig, res kafka.PollResult, pollErr error) (proceed bool, err error) {
	if errors.Is(pollErr, kafka.ErrNotConnected) {
		return false, nil
	}
	if errors.Is(pollErr, kafka.ErrLagUnavailable) {
		log.Printf("lagalert: lag unavailable, skipping tick: %v", pollErr)
		return false, nil
	}
	if pollErr != nil {
		return false, fmt.Errorf("poll lag: %w", pollErr)
	}
	if ctx.Err() != nil {
		return false, nil
	}

	if s.recorder != nil {
		tracked := cfg != nil && cfg.Enabled && cfg.RecordingEnabled
		snapshot := buildSnapshot(time.Now().UTC(), res, cfg, tracked)
		if snapshot.ActiveTotal != nil || len(snapshot.Groups) > 0 || len(snapshot.Topics) > 0 {
			if !s.recorder.Record(clusterID, snapshot) {
				log.Printf("lagalert: snapshot dropped, recorder not loaded for cluster=%s", clusterID)
			}
		}
	}
	return true, nil
}

// pollTimeout bounds one lag read by the poll interval, capped at 60s.
func pollTimeout(interval time.Duration) time.Duration {
	if interval <= 0 || interval > 60*time.Second {
		return 60 * time.Second
	}
	return interval
}

// pollOnce reads lag, records the chart snapshot, matches rules, detects transitions, and emits events.
func (s *LagAlertService) pollOnce(ctx context.Context, clusterID string, interval time.Duration) error {
	cfg := s.store.GetClusterConfig(clusterID)
	alerting := cfg != nil && cfg.Enabled && (cfg.RecordingEnabled || hasEnabledRules(cfg.Rules))

	res, pollErr := kafka.PollLag(ctx, s.kafkaSvc, clusterID, pollTimeout(interval))
	proceed, err := s.recordPoll(ctx, clusterID, cfg, res, pollErr)
	if err != nil || !proceed {
		return err
	}
	groups := res.Groups

	if !alerting {
		return nil
	}

	var newAlerts []AlertEvent
	var recoveries []AlertEvent

	s.mu.Lock()
	for _, group := range groups {
		rule := matchRule(group.GroupID, cfg.Rules)
		if rule == nil {
			// No matching rule — check if was in breach (recovery)
			if prev, ok := s.breachState[group.GroupID]; ok && prev != "" {
				delete(s.breachState, group.GroupID)
				s.notifier.ClearState(clusterID, group.GroupID)
				// Mark existing alert as resolved
				go s.resolveActiveAlert(clusterID, group.GroupID)
				recoveries = append(recoveries, AlertEvent{
					ID:        uuid.New().String(),
					ClusterID: clusterID,
					GroupID:   group.GroupID,
					Resolved:  true,
				})
			}
			continue
		}

		currentLevel := determineLevel(group.TotalLag, rule)
		prevLevel := s.breachState[group.GroupID]

		if currentLevel == "" {
			// Healthy — check for recovery
			if prevLevel != "" {
				delete(s.breachState, group.GroupID)
				s.notifier.ClearState(clusterID, group.GroupID)
				go s.resolveActiveAlert(clusterID, group.GroupID)
				recoveries = append(recoveries, AlertEvent{
					ID:        uuid.New().String(),
					ClusterID: clusterID,
					GroupID:   group.GroupID,
					Resolved:  true,
				})
			}
			continue
		}

		// In breach — check for new or escalated state
		if currentLevel != prevLevel {
			s.breachState[group.GroupID] = currentLevel
			threshold := rule.WarningLag
			if currentLevel == AlertLevelCritical {
				threshold = rule.CriticalLag
			}

			event := AlertEvent{
				ID:          uuid.New().String(),
				ClusterID:   clusterID,
				GroupID:     group.GroupID,
				MatchedRule: rule.ID,
				RulePattern: rule.GroupPattern,
				Level:       currentLevel,
				Lag:         group.TotalLag,
				Threshold:   threshold,
				Timestamp:   time.Now().UTC(),
			}
			newAlerts = append(newAlerts, event)

			// OS notification (debounced by notifier)
			if cfg.NotifyOS {
				go s.notifier.NotifyBreach(clusterID, group.GroupID, currentLevel, group.TotalLag, threshold, cfg.NotificationSound)
			}
		}
	}
	s.mu.Unlock()

	// Persist new alerts
	for _, a := range newAlerts {
		if err := s.store.AppendAlert(a); err != nil {
			log.Printf("lagalert: append alert: %v", err)
		}
	}

	// Emit Wails events
	if app := application.Get(); app != nil {
		if len(newAlerts) > 0 {
			app.Event.Emit("lag:alert", LagAlertPayload{
				Type:   "breach",
				Alerts: newAlerts,
			})
		}
		if len(recoveries) > 0 {
			app.Event.Emit("lag:alert", LagAlertPayload{
				Type:   "recovery",
				Alerts: recoveries,
			})
		}
	}

	return nil
}

// resolveActiveAlert finds the most recent unresolved alert for a group and resolves it.
func (s *LagAlertService) resolveActiveAlert(clusterID, groupID string) {
	alerts := s.store.GetAlerts(clusterID)
	for _, a := range alerts {
		if a.GroupID == groupID && !a.Resolved {
			if err := s.store.ResolveAlert(a.ID); err != nil {
				log.Printf("lagalert: resolve alert error: %v", err)
			}
			return
		}
	}
}
