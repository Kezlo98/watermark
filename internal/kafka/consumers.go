package kafka

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"time"

	"github.com/twmb/franz-go/pkg/kadm"
	"golang.org/x/sync/errgroup"
)

// safeLag calls k.admin.Lag with panic recovery because franz-go can panic with
// a nil pointer dereference inside loadCoordinators during cluster switches.
func (k *KafkaService) safeLag(ctx context.Context, groupIDs ...string) (lags kadm.DescribedGroupLags, lagErr error) {
	defer func() {
		if r := recover(); r != nil {
			lagErr = fmt.Errorf("recovered panic: %v", r)
		}
	}()
	return k.admin.Lag(ctx, groupIDs...)
}

// safeGo runs fn inside an errgroup goroutine with panic recovery.
// franz-go can panic with nil pointer dereference inside loadCoordinators
// when the underlying client connection is disrupted during a cluster switch.
func safeGo(g *errgroup.Group, fn func() error) {
	g.Go(func() (retErr error) {
		defer func() {
			if r := recover(); r != nil {
				retErr = fmt.Errorf("recovered panic: %v", r)
			}
		}()
		return fn()
	})
}

// GetConsumerGroups returns all consumer groups with state and lag summary.
// Parallelizes Lag + DescribeGroups calls for faster response.
func (k *KafkaService) GetConsumerGroups() ([]ConsumerGroup, error) {
	k.mu.RLock()
	defer k.mu.RUnlock()

	if err := k.ensureConnected(); err != nil {
		return nil, err
	}

	ctx := k.getCtx()
	groups, err := k.admin.ListGroups(ctx)
	if err != nil {
		return nil, fmt.Errorf("list groups: %w", err)
	}

	if len(groups) == 0 {
		return []ConsumerGroup{}, nil
	}

	groupIDs := make([]string, 0, len(groups))
	for _, g := range groups {
		groupIDs = append(groupIDs, g.Group)
	}

	// Fetch lag + group description in a single kadm.Lag() call
	// (kadm.Lag already calls DescribeGroups internally and populates gl.Members).
	// Recover from franz-go loadCoordinators nil-pointer panics and fall back gracefully.
	lags, lagsErr := k.safeLag(ctx, groupIDs...)

	// Fallback: return groups without lag info if Lag() failed or panicked
	if lagsErr != nil {
		result := make([]ConsumerGroup, 0, len(groups))
		for _, g := range groups {
			result = append(result, ConsumerGroup{
				GroupID:  g.Group,
				State:    mapGroupState(g.State),
				Members:  0,
				TotalLag: 0,
				Topics:   []string{},
			})
		}
		return result, nil
	}

	return consumerGroupsFromLags(lags), nil
}

// consumerGroupsFromLags converts a Lag() result into the UI summary; never nil.
func consumerGroupsFromLags(lags kadm.DescribedGroupLags) []ConsumerGroup {
	result := make([]ConsumerGroup, 0, len(lags))
	lags.Each(func(gl kadm.DescribedGroupLag) {
		result = append(result, ConsumerGroup{
			GroupID:  gl.Group,
			State:    mapGroupState(gl.State),
			Members:  len(gl.Members),
			TotalLag: effectiveGroupTotalLag(gl),
			Topics:   groupTopics(gl),
		})
	})
	return result
}

// groupTopics returns the sorted topic names in a group's lag data; never nil.
func groupTopics(gl kadm.DescribedGroupLag) []string {
	topics := make([]string, 0, len(gl.Lag))
	for t, parts := range gl.Lag {
		if len(parts) > 0 {
			topics = append(topics, t)
		}
	}
	sort.Strings(topics)
	return topics
}

// GetConsumerGroupDetail returns full detail for a single consumer group.
func (k *KafkaService) GetConsumerGroupDetail(groupID string) (*ConsumerGroupDetail, error) {
	k.mu.RLock()
	defer k.mu.RUnlock()

	if err := k.ensureConnected(); err != nil {
		return nil, err
	}

	ctx := k.getCtx()
	described, err := k.admin.DescribeGroups(ctx, groupID)
	if err != nil {
		return nil, fmt.Errorf("describe group: %w", err)
	}

	if len(described) == 0 {
		return nil, ErrGroupNotFound
	}

	dg := described[groupID]
	if dg.Err != nil {
		return nil, fmt.Errorf("describe group %s: %w", groupID, dg.Err)
	}

	// Map members
	members := make([]ConsumerGroupMember, 0, len(dg.Members))
	for _, m := range dg.Members {
		assigned := make([]int32, 0)
		if consumer, ok := m.Assigned.AsConsumer(); ok {
			for _, t := range consumer.Topics {
				assigned = append(assigned, t.Partitions...)
			}
		}

		members = append(members, ConsumerGroupMember{
			ClientID:           m.ClientID,
			Host:               m.ClientHost,
			AssignedPartitions: assigned,
		})
	}

	// Build partition→host map from member assignments
	type partKey struct {
		topic     string
		partition int32
	}
	partHost := make(map[partKey]string, len(members)*4)
	for _, m := range dg.Members {
		if consumer, ok := m.Assigned.AsConsumer(); ok {
			for _, t := range consumer.Topics {
				for _, p := range t.Partitions {
					partHost[partKey{t.Topic, p}] = m.ClientHost
				}
			}
		}
	}

	// Get lag details
	lags, err := k.safeLag(ctx, groupID)
	if err != nil {
		return nil, fmt.Errorf("group lag: %w", err)
	}

	var offsets []ConsumerGroupOffset
	lags.Each(func(gl kadm.DescribedGroupLag) {
		for _, ml := range gl.Lag.Sorted() {
			currentOffset, lag := effectivePartitionLag(ml)
			offsets = append(offsets, ConsumerGroupOffset{
				Topic:         ml.Topic,
				Partition:     ml.Partition,
				Host:          partHost[partKey{ml.Topic, ml.Partition}],
				CurrentOffset: currentOffset,
				EndOffset:     ml.End.Offset,
				Lag:           lag,
			})
		}
	})

	if offsets == nil {
		offsets = []ConsumerGroupOffset{}
	}

	return &ConsumerGroupDetail{
		GroupID:     groupID,
		State:       mapGroupState(dg.State),
		Coordinator: dg.Coordinator.NodeID,
		Members:     members,
		Offsets:     offsets,
	}, nil
}

// DeleteConsumerGroup removes a consumer group. Kafka requires the group to be
// Empty or Dead — otherwise the broker returns NON_EMPTY_GROUP.
func (k *KafkaService) DeleteConsumerGroup(groupID string) error {
	k.mu.RLock()
	defer k.mu.RUnlock()

	if err := k.ensureWritable(); err != nil {
		return err
	}

	ctx := k.getCtx()
	resp, err := k.admin.DeleteGroups(ctx, groupID)
	if err != nil {
		return fmt.Errorf("delete consumer group: %w", err)
	}
	if r, ok := resp[groupID]; ok && r.Err != nil {
		return fmt.Errorf("delete consumer group %s: %w", groupID, r.Err)
	}
	return nil
}

// mapGroupState normalizes Kafka group state strings for frontend display.
func mapGroupState(state string) string {
	switch state {
	case "Stable":
		return "Stable"
	case "PreparingRebalance", "CompletingRebalance":
		return "Rebalancing"
	case "Dead":
		return "Dead"
	case "Empty":
		return "Empty"
	default:
		return "Unknown"
	}
}

// GetAllGroupsLagDetail returns per-topic lag summary across all consumer groups.
// Single Lag() call — aggregates by topic instead of by group.
func (k *KafkaService) GetAllGroupsLagDetail() ([]TopicLagSummary, error) {
	k.mu.RLock()
	defer k.mu.RUnlock()

	if err := k.ensureConnected(); err != nil {
		return nil, err
	}

	ctx := k.getCtx()
	groups, err := k.admin.ListGroups(ctx)
	if err != nil {
		return nil, fmt.Errorf("list groups: %w", err)
	}

	if len(groups) == 0 {
		return []TopicLagSummary{}, nil
	}

	groupIDs := make([]string, 0, len(groups))
	for _, g := range groups {
		groupIDs = append(groupIDs, g.Group)
	}

	lags, lagErr := k.safeLag(ctx, groupIDs...)
	if lagErr != nil {
		return []TopicLagSummary{}, nil // graceful fallback
	}

	return topicLagFromLags(lags), nil
}

// ErrLagUnavailable means the whole lag read failed; callers must not treat it as zero lag.
var ErrLagUnavailable = errors.New("consumer group lag unavailable")

// PollResult is a background lag read. Unreliable* name entities whose lag may be understated
// because a describe/fetch/partition error was reported for them; callers must not record those as data.
type PollResult struct {
	Groups           []ConsumerGroup
	Topics           []TopicLagSummary
	UnreliableGroups map[string]bool
	UnreliableTopics map[string]bool
}

// Partial reports whether any group's lag is unreliable.
func (r PollResult) Partial() bool { return len(r.UnreliableGroups) > 0 }

// PollLag reads consumer groups and per-topic lag in one Lag() call for background pollers.
// Unlike GetConsumerGroups it never refreshes the cluster idle timer, never reconnects, and returns
// ErrNotConnected unless clusterID is the connected active cluster. A total Lag() failure yields
// ErrLagUnavailable; per-group/partition errors are flagged in PollResult instead of becoming zeros.
// The read is bounded by ctx and timeout so a hung cluster cannot hold the service lock indefinitely.
func PollLag(ctx context.Context, k *KafkaService, clusterID string, timeout time.Duration) (PollResult, error) {
	k.mu.RLock()
	defer k.mu.RUnlock()

	if !k.connected || k.activeProfile != clusterID {
		return PollResult{}, ErrNotConnected
	}

	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()

	groups, err := k.admin.ListGroups(ctx)
	if err != nil {
		return PollResult{}, fmt.Errorf("list groups: %w", err)
	}
	if len(groups) == 0 {
		return PollResult{Groups: []ConsumerGroup{}, Topics: []TopicLagSummary{}}, nil
	}

	groupIDs := make([]string, 0, len(groups))
	for _, g := range groups {
		groupIDs = append(groupIDs, g.Group)
	}
	lags, lagErr := k.safeLag(ctx, groupIDs...)
	if lagErr != nil {
		return PollResult{}, fmt.Errorf("%w: %v", ErrLagUnavailable, lagErr)
	}

	res := PollResult{
		Groups:           consumerGroupsFromLags(lags),
		Topics:           topicLagFromLags(lags),
		UnreliableGroups: map[string]bool{},
		UnreliableTopics: map[string]bool{},
	}
	flagUnreliable(lags, &res)
	return res, nil
}

// flagUnreliable marks groups with describe/fetch errors and topics with partition errors.
func flagUnreliable(lags kadm.DescribedGroupLags, res *PollResult) {
	for _, gl := range lags {
		bad := gl.Error() != nil
		for topic, parts := range gl.Lag {
			for _, ml := range parts {
				if ml.Err != nil {
					bad = true
					res.UnreliableTopics[topic] = true
				}
			}
		}
		if bad {
			res.UnreliableGroups[gl.Group] = true
		}
	}
}

// topicLagFromLags aggregates a Lag() result by topic; never nil.
func topicLagFromLags(lags kadm.DescribedGroupLags) []TopicLagSummary {
	// Aggregate by topic
	type topicAgg struct {
		totalLag, staleLag int64
		groups             map[string]bool // unique group IDs consuming this topic
		activeGroups       map[string]bool
	}
	agg := make(map[string]*topicAgg)

	lags.Each(func(gl kadm.DescribedGroupLag) {
		stale := gl.State == "Empty" || gl.State == "Dead"
		for _, ml := range gl.Lag.Sorted() {
			entry, ok := agg[ml.Topic]
			if !ok {
				entry = &topicAgg{groups: make(map[string]bool), activeGroups: make(map[string]bool)}
				agg[ml.Topic] = entry
			}
			_, lag := effectivePartitionLag(ml)
			entry.totalLag += lag
			entry.groups[gl.Group] = true
			if stale {
				entry.staleLag += lag
			} else {
				entry.activeGroups[gl.Group] = true
			}
		}
	})

	result := make([]TopicLagSummary, 0, len(agg))
	for topic, entry := range agg {
		result = append(result, TopicLagSummary{
			Topic:    topic,
			TotalLag: entry.totalLag,
			Groups:   len(entry.groups),

			ActiveLag:    entry.totalLag - entry.staleLag,
			StaleLag:     entry.staleLag,
			ActiveGroups: len(entry.activeGroups),
		})
	}

	return result
}

// effectivePartitionLag returns the effective current offset and remaining lag for a partition,
// accounting for truncated records where Start.Offset (LowWatermark) has advanced past Commit.At.
func effectivePartitionLag(ml kadm.GroupMemberLag) (currentOffset int64, lag int64) {
	currentOffset = ml.Commit.At
	lag = ml.Lag
	if lag < 0 {
		return currentOffset, 0
	}
	if ml.Start.Err == nil && ml.Start.Offset > currentOffset {
		currentOffset = ml.Start.Offset
		if ml.End.Err == nil && ml.End.Offset >= 0 {
			lag = ml.End.Offset - currentOffset
		}
	}
	if lag < 0 {
		lag = 0
	}
	return currentOffset, lag
}

// effectiveGroupTotalLag sums effectivePartitionLag across all topics and partitions in gl.Lag.
func effectiveGroupTotalLag(gl kadm.DescribedGroupLag) int64 {
	var total int64
	for _, topicParts := range gl.Lag {
		for _, ml := range topicParts {
			_, lag := effectivePartitionLag(ml)
			total += lag
		}
	}
	return total
}
