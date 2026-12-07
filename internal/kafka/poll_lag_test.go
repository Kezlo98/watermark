package kafka

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/twmb/franz-go/pkg/kadm"
)

func TestPollLagOtherClusterOrDisconnectedIsNotConnectedAndNoTouch(t *testing.T) {
	k, a, b := newReaperService(t, false)
	addIdleConn(k, a, time.Hour)
	k.activeProfile = a
	before := k.pool[a].lastUsed.Load()

	k.connected = false
	if _, err := PollLag(context.Background(), k, a, time.Second); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("disconnected: %v", err)
	}

	k.connected = true
	if _, err := PollLag(context.Background(), k, b, time.Second); !errors.Is(err, ErrNotConnected) {
		t.Fatalf("other cluster: %v", err)
	}
	if got := k.pool[a].lastUsed.Load(); got != before {
		t.Fatal("PollLag must not touch the connection")
	}
}

func TestFlagUnreliableMarksDescribeFetchAndPartitionErrors(t *testing.T) {
	lags := kadm.DescribedGroupLags{
		"fine":    {Group: "fine", Lag: kadm.GroupLag{"t1": {0: {Topic: "t1", Partition: 0, Lag: 3}}}},
		"descErr": {Group: "descErr", DescribeErr: errors.New("describe")},
		"fetch":   {Group: "fetch", FetchErr: errors.New("fetch")},
		"part":    {Group: "part", Lag: kadm.GroupLag{"t2": {0: {Topic: "t2", Partition: 0, Err: errors.New("end offsets")}}}},
	}
	res := PollResult{UnreliableGroups: map[string]bool{}, UnreliableTopics: map[string]bool{}}
	flagUnreliable(lags, &res)

	if res.UnreliableGroups["fine"] || res.UnreliableTopics["t1"] {
		t.Fatalf("clean group flagged: %+v", res)
	}
	for _, g := range []string{"descErr", "fetch", "part"} {
		if !res.UnreliableGroups[g] {
			t.Fatalf("group %s must be unreliable", g)
		}
	}
	if !res.UnreliableTopics["t2"] || !res.Partial() {
		t.Fatalf("partition error must flag topic and result: %+v", res)
	}
}

func TestTopicLagFromLagsSplitsActiveAndStale(t *testing.T) {
	grp := func(name, state string, lag int64) kadm.DescribedGroupLag {
		return kadm.DescribedGroupLag{Group: name, State: state, Lag: kadm.GroupLag{
			"t": {0: {Topic: "t", Partition: 0, Lag: lag}},
		}}
	}
	got := topicLagFromLags(kadm.DescribedGroupLags{
		"live":  grp("live", "Stable", 5),
		"empty": grp("empty", "Empty", 100),
		"dead":  grp("dead", "Dead", 20),
	})
	if len(got) != 1 {
		t.Fatalf("want 1 topic, got %+v", got)
	}
	want := TopicLagSummary{Topic: "t", TotalLag: 125, Groups: 3, ActiveLag: 5, StaleLag: 120, ActiveGroups: 1}
	if got[0] != want {
		t.Fatalf("got %+v want %+v", got[0], want)
	}
}
