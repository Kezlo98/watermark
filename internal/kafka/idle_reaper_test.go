package kafka

import (
	"testing"
	"time"

	"watermark-01/internal/config"
)

func newReaperService(t *testing.T, pinFirst bool) (*KafkaService, string, string) {
	t.Helper()
	cfg, err := config.NewConfigServiceWithDir(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	for i, n := range []string{"a", "b"} {
		if err := cfg.SaveCluster(config.ClusterProfile{Name: n, BootstrapServers: "x:9092", SecurityProtocol: "NONE", KeepAlive: pinFirst && i == 0}); err != nil {
			t.Fatal(err)
		}
	}
	cl := cfg.GetClusters()
	return NewKafkaService(cfg), cl[0].ID, cl[1].ID
}

func addIdleConn(k *KafkaService, id string, idle time.Duration) {
	c := &clusterConn{profileID: id}
	c.lastUsed.Store(time.Now().Add(-idle).UnixNano())
	k.pool[id] = c
}

func poolHas(k *KafkaService, id string) bool {
	k.mu.RLock()
	defer k.mu.RUnlock()
	_, ok := k.pool[id]
	return ok
}

func TestReaperNoPinKeepsActiveReapsBackground(t *testing.T) {
	k, a, b := newReaperService(t, false)
	addIdleConn(k, a, 3*time.Hour)
	addIdleConn(k, b, inactiveClusterTTL+time.Minute)
	k.activeProfile = a

	k.reapIdleConnections()

	if !poolHas(k, a) {
		t.Fatal("active cluster must stay when nothing is pinned")
	}
	if poolHas(k, b) {
		t.Fatal("idle background cluster must be reaped")
	}
}

func TestReaperPinnedBackgroundKeptForever(t *testing.T) {
	k, a, b := newReaperService(t, true)
	addIdleConn(k, a, 24*time.Hour)
	addIdleConn(k, b, time.Minute)
	k.activeProfile = b

	k.reapIdleConnections()

	if !poolHas(k, a) || !poolHas(k, b) {
		t.Fatal("pinned background and fresh active must both stay")
	}
}

func TestReaperPinnedKeptWhenActive(t *testing.T) {
	k, a, _ := newReaperService(t, true)
	addIdleConn(k, a, 24*time.Hour)
	k.activeProfile = a

	k.reapIdleConnections()

	if !poolHas(k, a) {
		t.Fatal("pinned active cluster must stay")
	}
}

func TestReaperPinSetReapsIdleNonPinnedActive(t *testing.T) {
	k, a, b := newReaperService(t, true)
	addIdleConn(k, a, time.Minute)
	addIdleConn(k, b, activeClusterTTL+time.Minute)
	k.activeProfile = b
	k.connected = true

	k.reapIdleConnections()

	if poolHas(k, b) {
		t.Fatal("non-pinned active cluster must idle out when another is pinned")
	}
	if !poolHas(k, a) {
		t.Fatal("pinned cluster must stay")
	}
}
