package lagalert

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"watermark-01/internal/kafka"
	"watermark-01/internal/lagrecorder"
)

func TestActiveTotalLagSumsOnlyNonStaleGroups(t *testing.T) {
	groups := []kafka.ConsumerGroup{
		{GroupID: "a", State: "Stable", TotalLag: 10},
		{GroupID: "b", State: "Rebalancing", TotalLag: 5},
		{GroupID: "u", State: "Unknown", TotalLag: 2},
		{GroupID: "c", State: "Empty", TotalLag: 100},
		{GroupID: "d", State: "Dead", TotalLag: 1000},
	}
	if got := activeTotalLag(groups); got != 17 {
		t.Fatalf("want 17, got %d", got)
	}
}

func TestBuildSnapshotRecordsActiveTotalWithoutTracking(t *testing.T) {
	groups := []kafka.ConsumerGroup{{GroupID: "a", State: "Empty", TotalLag: 9}}
	cfg := &ClusterAlertConfig{Enabled: true, TrackedGroups: []string{"*"}}

	snap := buildSnapshot(time.Now(), kafka.PollResult{Groups: groups}, cfg, false)
	if snap.ActiveTotal == nil || *snap.ActiveTotal != 0 {
		t.Fatalf("want ActiveTotal=0 present, got %v", snap.ActiveTotal)
	}
	if len(snap.Groups) != 0 || len(snap.Topics) != 0 {
		t.Fatalf("untracked snapshot must have no groups/topics: %+v", snap)
	}

	nilCfg := buildSnapshot(time.Now(), kafka.PollResult{Groups: groups}, nil, false)
	if nilCfg.ActiveTotal == nil {
		t.Fatal("nil config must still produce ActiveTotal")
	}
}

func TestBuildSnapshotTrackedFiltering(t *testing.T) {
	groups := []kafka.ConsumerGroup{
		{GroupID: "keep", State: "Stable", TotalLag: 4},
		{GroupID: "skip", State: "Stable", TotalLag: 6},
	}
	topics := []kafka.TopicLagSummary{{Topic: "t1", TotalLag: 2}, {Topic: "t2", TotalLag: 3}}
	cfg := &ClusterAlertConfig{
		TrackedGroups:  []string{"*"},
		ExcludedGroups: []string{"skip"},
		TrackedTopics:  []string{"t1"},
	}
	snap := buildSnapshot(time.Now(), kafka.PollResult{Groups: groups, Topics: topics}, cfg, true)
	if *snap.ActiveTotal != 10 {
		t.Fatalf("active total must ignore tracking filters, got %d", *snap.ActiveTotal)
	}
	if len(snap.Groups) != 1 || snap.Groups["keep"] != 4 {
		t.Fatalf("groups: %+v", snap.Groups)
	}
	if len(snap.Topics) != 1 || snap.Topics["t1"] != 2 {
		t.Fatalf("topics: %+v", snap.Topics)
	}
}

func newRecordingService(t *testing.T, clusterID string) *LagAlertService {
	t.Helper()
	rec := lagrecorder.NewRecorder(t.TempDir())
	if err := rec.Load(clusterID); err != nil {
		t.Fatal(err)
	}
	return &LagAlertService{recorder: rec}
}

func TestRecordPollRecordsActiveTotalWithoutRules(t *testing.T) {
	svc := newRecordingService(t, "c1")
	groups := []kafka.ConsumerGroup{
		{GroupID: "a", State: "Stable", TotalLag: 8},
		{GroupID: "b", State: "Dead", TotalLag: 50},
	}
	proceed, err := svc.recordPoll(context.Background(), "c1", nil, kafka.PollResult{Groups: groups}, nil)
	if err != nil || !proceed {
		t.Fatalf("proceed=%v err=%v", proceed, err)
	}
	got := svc.GetActiveTotalSeries("1h")
	if len(got) != 1 || got[0].Lag != 8 {
		t.Fatalf("series: %+v", got)
	}
}

func TestRecordPollSkipsWhenLagUnavailableOrDisconnected(t *testing.T) {
	cfg := &ClusterAlertConfig{Enabled: true, RecordingEnabled: true, TrackedGroups: []string{"*"}}
	for _, pollErr := range []error{
		fmt.Errorf("%w: boom", kafka.ErrLagUnavailable),
		kafka.ErrNotConnected,
	} {
		svc := newRecordingService(t, "c1")
		proceed, err := svc.recordPoll(context.Background(), "c1", cfg, kafka.PollResult{}, pollErr)
		if err != nil || proceed {
			t.Fatalf("%v: proceed=%v err=%v", pollErr, proceed, err)
		}
		if got := svc.GetActiveTotalSeries("1h"); len(got) != 0 {
			t.Fatalf("%v: nothing must be recorded, got %+v", pollErr, got)
		}
	}

	svc := newRecordingService(t, "c1")
	if _, err := svc.recordPoll(context.Background(), "c1", nil, kafka.PollResult{}, errors.New("network")); err == nil {
		t.Fatal("generic poll errors must surface")
	}
}

func TestRecordPollDropsCancelledAndMismatchedCluster(t *testing.T) {
	svc := newRecordingService(t, "c1")
	groups := []kafka.ConsumerGroup{{GroupID: "a", State: "Stable", TotalLag: 1}}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if proceed, _ := svc.recordPoll(ctx, "c1", nil, kafka.PollResult{Groups: groups}, nil); proceed {
		t.Fatal("cancelled context must not proceed")
	}
	if _, err := svc.recordPoll(context.Background(), "c2", nil, kafka.PollResult{Groups: groups}, nil); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetActiveTotalSeries("1h"); len(got) != 0 {
		t.Fatalf("cancelled/mismatched ticks must not record, got %+v", got)
	}
}

func TestRecordPollPartialSkipsActiveTotalAndUnreliableTracked(t *testing.T) {
	svc := newRecordingService(t, "c1")
	cfg := &ClusterAlertConfig{Enabled: true, RecordingEnabled: true, TrackedGroups: []string{"*"}, TrackedTopics: []string{"*"}}
	res := kafka.PollResult{
		Groups: []kafka.ConsumerGroup{
			{GroupID: "ok", State: "Stable", TotalLag: 4},
			{GroupID: "bad", State: "Stable", TotalLag: 0},
		},
		Topics:           []kafka.TopicLagSummary{{Topic: "good", TotalLag: 4}, {Topic: "bad-topic", TotalLag: 0}},
		UnreliableGroups: map[string]bool{"bad": true},
		UnreliableTopics: map[string]bool{"bad-topic": true},
	}
	proceed, err := svc.recordPoll(context.Background(), "c1", cfg, res, nil)
	if err != nil || !proceed {
		t.Fatalf("partial read must still proceed: proceed=%v err=%v", proceed, err)
	}
	if got := svc.GetActiveTotalSeries("1h"); len(got) != 0 {
		t.Fatalf("partial tick must not write ActiveTotal, got %+v", got)
	}
	if g := svc.recorder.GetGroupTimeSeries("ok", "1h"); len(g) != 1 {
		t.Fatalf("reliable group must be recorded, got %+v", g)
	}
	if g := svc.recorder.GetGroupTimeSeries("bad", "1h"); len(g) != 0 {
		t.Fatalf("unreliable group must not be recorded, got %+v", g)
	}
	if g := svc.recorder.GetTopicTimeSeries("bad-topic", "1h"); len(g) != 0 {
		t.Fatalf("unreliable topic must not be recorded, got %+v", g)
	}
}

func TestPollTimeoutCapsAtSixtySeconds(t *testing.T) {
	for in, want := range map[time.Duration]time.Duration{0: time.Minute, 10 * time.Second: 10 * time.Second, 5 * time.Minute: time.Minute} {
		if got := pollTimeout(in); got != want {
			t.Fatalf("pollTimeout(%v)=%v want %v", in, got, want)
		}
	}
}
