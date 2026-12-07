package kafka

import (
	"reflect"
	"testing"

	"github.com/twmb/franz-go/pkg/kadm"
)

func TestConsumerGroupsFromLagsTopics(t *testing.T) {
	part := func(topic string, p int32) kadm.GroupMemberLag {
		return kadm.GroupMemberLag{Topic: topic, Partition: p}
	}
	lag := func(ms ...kadm.GroupMemberLag) kadm.GroupLag {
		gl := kadm.GroupLag{}
		for _, m := range ms {
			if gl[m.Topic] == nil {
				gl[m.Topic] = map[int32]kadm.GroupMemberLag{}
			}
			gl[m.Topic][m.Partition] = m
		}
		return gl
	}
	tests := []struct {
		name string
		gl   kadm.DescribedGroupLag
		want []string
	}{
		{"single topic", kadm.DescribedGroupLag{Group: "g", Lag: lag(part("a", 0))}, []string{"a"}},
		{"multi sorted deduped", kadm.DescribedGroupLag{Group: "g", Lag: lag(part("b", 0), part("b", 1), part("a", 0), part("c", 2))}, []string{"a", "b", "c"}},
		{"no topics", kadm.DescribedGroupLag{Group: "g"}, []string{}},
		{"lag unavailable", kadm.DescribedGroupLag{Group: "g", DescribeErr: errTest, Lag: kadm.GroupLag{"x": {}}}, []string{}},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := consumerGroupsFromLags(kadm.DescribedGroupLags{"g": tc.gl})
			if len(got) != 1 || got[0].Topics == nil || !reflect.DeepEqual(got[0].Topics, tc.want) {
				t.Fatalf("topics = %#v, want %#v", got, tc.want)
			}
		})
	}
}

var errTest = kadmErr("lag unavailable")

type kadmErr string

func (e kadmErr) Error() string { return string(e) }
