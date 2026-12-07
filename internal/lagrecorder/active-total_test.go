package lagrecorder

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func i64(v int64) *int64 { return &v }

func TestDownsampleAveragesActiveTotalAndSkipsLegacy(t *testing.T) {
	base := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	snaps := []LagSnapshot{
		{Timestamp: base, ActiveTotal: i64(10)},
		{Timestamp: base.Add(10 * time.Second), ActiveTotal: i64(30)},
		{Timestamp: base.Add(20 * time.Second)},
		{Timestamp: base.Add(5 * time.Minute)},
	}
	out := downsample(snaps, time.Minute)
	if len(out) != 2 {
		t.Fatalf("want 2 buckets, got %d", len(out))
	}
	for _, s := range out {
		if s.Timestamp.Before(base.Add(time.Minute)) {
			if s.ActiveTotal == nil || *s.ActiveTotal != 20 {
				t.Fatalf("want avg 20, got %v", s.ActiveTotal)
			}
		} else if s.ActiveTotal != nil {
			t.Fatalf("legacy-only bucket must stay nil, got %d", *s.ActiveTotal)
		}
	}
}

func TestGetActiveTotalSeriesExcludesLegacyAndHonoursWindow(t *testing.T) {
	now := time.Now().UTC()
	r := NewRecorder(t.TempDir())
	r.data.Raw = []LagSnapshot{
		{Timestamp: now.Add(-10 * time.Minute), ActiveTotal: i64(0)},
		{Timestamp: now.Add(-20 * time.Minute)},
		{Timestamp: now.Add(-5 * time.Minute), ActiveTotal: i64(7)},
	}
	r.data.Min1 = []LagSnapshot{
		{Timestamp: now.Add(-5 * time.Hour), ActiveTotal: i64(3)},
	}

	got := r.GetActiveTotalSeries("1h")
	if len(got) != 2 || got[0].Lag != 0 || got[1].Lag != 7 || !got[0].Timestamp.Before(got[1].Timestamp) {
		t.Fatalf("1h: unexpected series %+v", got)
	}
	if got := r.GetActiveTotalSeries("12h"); len(got) != 3 || got[0].Lag != 3 {
		t.Fatalf("12h: unexpected series %+v", got)
	}
	if got := NewRecorder(t.TempDir()).GetActiveTotalSeries("1h"); got == nil || len(got) != 0 {
		t.Fatalf("empty recorder must return non-nil empty slice, got %#v", got)
	}
}

func TestActiveTotalJSONRoundTrip(t *testing.T) {
	b, err := json.Marshal(LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(0)})
	if err != nil {
		t.Fatal(err)
	}
	var back LagSnapshot
	if err := json.Unmarshal(b, &back); err != nil {
		t.Fatal(err)
	}
	if back.ActiveTotal == nil || *back.ActiveTotal != 0 {
		t.Fatalf("zero must persist, got %v from %s", back.ActiveTotal, b)
	}

	legacy := `{"timestamp":"2026-01-01T00:00:00Z","groups":{"g":1},"topics":{}}`
	var old LagSnapshot
	if err := json.Unmarshal([]byte(legacy), &old); err != nil {
		t.Fatal(err)
	}
	if old.ActiveTotal != nil {
		t.Fatalf("legacy snapshot must load nil, got %d", *old.ActiveTotal)
	}
}

func TestRecordDropsMismatchedCluster(t *testing.T) {
	r := NewRecorder(t.TempDir())
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	snap := LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(1)}
	if r.Record("c2", snap) || r.Record("", snap) {
		t.Fatal("mismatched cluster must be dropped")
	}
	if !r.Record("c1", snap) {
		t.Fatal("matching cluster must be kept")
	}
	if got := r.GetActiveTotalSeries("1h"); len(got) != 1 {
		t.Fatalf("want 1 point, got %d", len(got))
	}
}

func TestLoadSameClusterKeepsUnsavedData(t *testing.T) {
	r := NewRecorder(t.TempDir())
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(5)})
	// Record compacts (and saves) on the first call; add one more that is unsaved
	r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(6)})
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	if got := r.GetActiveTotalSeries("1h"); len(got) != 2 {
		t.Fatalf("reload of same cluster lost data: %d points", len(got))
	}
}

func TestLoadOtherClusterFlushesCurrent(t *testing.T) {
	dir := t.TempDir()
	r := NewRecorder(dir)
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(5)})
	r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(6)})
	if err := r.Load("c2"); err != nil {
		t.Fatal(err)
	}
	if got := r.GetActiveTotalSeries("1h"); len(got) != 0 {
		t.Fatalf("c2 must start empty, got %d", len(got))
	}
	if _, err := os.Stat(filepath.Join(dir, "lag-timeseries-c1.json")); err != nil {
		t.Fatalf("c1 must be flushed: %v", err)
	}
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	if got := r.GetActiveTotalSeries("1h"); len(got) != 2 {
		t.Fatalf("c1 flushed data not restored: %d", len(got))
	}
}

func TestLoadFailureStopsRecordingAndRetries(t *testing.T) {
	dir := t.TempDir()
	r := NewRecorder(dir)
	if err := r.Load("c1"); err != nil {
		t.Fatal(err)
	}
	r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(1)})

	// A directory at the data path makes ReadFile fail with a non-NotExist error
	if err := os.Mkdir(filepath.Join(dir, "lag-timeseries-c2.json"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := r.Load("c2"); err == nil {
		t.Fatal("want load error")
	}
	if r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(9)}) ||
		r.Record("c2", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(9)}) {
		t.Fatal("must drop records after a failed load")
	}
	if got := r.GetActiveTotalSeries("1h"); len(got) != 0 {
		t.Fatalf("no cross-cluster bleed expected, got %+v", got)
	}

	if err := os.Remove(filepath.Join(dir, "lag-timeseries-c2.json")); err != nil {
		t.Fatal(err)
	}
	if err := r.Load("c2"); err != nil {
		t.Fatalf("next Load must retry: %v", err)
	}
	if !r.Record("c2", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(2)}) {
		t.Fatal("record must work after successful retry")
	}
}

func TestLoadCorruptFileResetsAndKeepsRecording(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "lag-timeseries-c1.json"), []byte("{nope"), 0o644); err != nil {
		t.Fatal(err)
	}
	r := NewRecorder(dir)
	if err := r.Load("c1"); err != nil {
		t.Fatalf("corrupt file must not fail Load: %v", err)
	}
	if !r.Record("c1", LagSnapshot{Timestamp: time.Now().UTC(), ActiveTotal: i64(1)}) {
		t.Fatal("recording must continue on a fresh dataset")
	}
}
