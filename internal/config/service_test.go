package config

import (
	"os"
	"path/filepath"
	"testing"
)

func newTestService(t *testing.T) *ConfigService {
	t.Helper()
	dir := t.TempDir()
	svc, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	return svc
}

func TestNewConfigServiceCreatesDefault(t *testing.T) {
	svc := newTestService(t)

	clusters := svc.GetClusters()
	if len(clusters) != 0 {
		t.Fatalf("expected 0 clusters, got %d", len(clusters))
	}

	settings := svc.GetSettings()
	if settings.Theme != "dark" {
		t.Fatalf("expected dark theme, got %s", settings.Theme)
	}
	if settings.CodeFont != "JetBrains Mono" {
		t.Fatalf("expected JetBrains Mono, got %s", settings.CodeFont)
	}
}

func TestSaveAndGetCluster(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:             "Test Cluster",
		BootstrapServers: "localhost:9092",
		Color:            "purple",
		SecurityProtocol: "NONE",
		Password:         "secret123",
	}

	if err := svc.SaveCluster(profile); err != nil {
		t.Fatal(err)
	}

	clusters := svc.GetClusters()
	if len(clusters) != 1 {
		t.Fatalf("expected 1 cluster, got %d", len(clusters))
	}

	// ID should be auto-generated
	if clusters[0].ID == "" {
		t.Fatal("expected auto-generated ID")
	}

	// Password should be encrypted
	if !IsEncrypted(clusters[0].Password) {
		t.Fatal("expected encrypted password")
	}

	// Get by ID
	got, err := svc.GetCluster(clusters[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "Test Cluster" {
		t.Fatalf("expected 'Test Cluster', got %s", got.Name)
	}
}

func TestUpdateCluster(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:             "Original",
		BootstrapServers: "localhost:9092",
		SecurityProtocol: "NONE",
	}
	svc.SaveCluster(profile)

	clusters := svc.GetClusters()
	updated := clusters[0]
	updated.Name = "Updated"
	svc.SaveCluster(updated)

	clusters = svc.GetClusters()
	if len(clusters) != 1 {
		t.Fatalf("expected 1 cluster, got %d", len(clusters))
	}
	if clusters[0].Name != "Updated" {
		t.Fatalf("expected 'Updated', got %s", clusters[0].Name)
	}
}

func TestDeleteCluster(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:             "ToDelete",
		BootstrapServers: "localhost:9092",
		SecurityProtocol: "NONE",
	}
	svc.SaveCluster(profile)
	clusters := svc.GetClusters()
	id := clusters[0].ID

	svc.SetActiveCluster(id)
	if svc.GetActiveClusterID() != id {
		t.Fatal("expected active cluster to be set")
	}

	if err := svc.DeleteCluster(id); err != nil {
		t.Fatal(err)
	}

	clusters = svc.GetClusters()
	if len(clusters) != 0 {
		t.Fatalf("expected 0 clusters, got %d", len(clusters))
	}

	// Active cluster should be cleared
	if svc.GetActiveClusterID() != "" {
		t.Fatal("expected active cluster to be cleared on delete")
	}
}

func TestDeleteClusterNotFound(t *testing.T) {
	svc := newTestService(t)

	err := svc.DeleteCluster("nonexistent")
	if err == nil {
		t.Fatal("expected error for nonexistent cluster")
	}
}

func TestDuplicateCluster(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:             "Original",
		BootstrapServers: "localhost:9092",
		Color:            "green",
		SecurityProtocol: "NONE",
		Password:         "secret",
	}
	svc.SaveCluster(profile)
	clusters := svc.GetClusters()

	dup, err := svc.DuplicateCluster(clusters[0].ID)
	if err != nil {
		t.Fatal(err)
	}

	if dup.Name != "Original (copy)" {
		t.Fatalf("expected 'Original (copy)', got %s", dup.Name)
	}
	if dup.ID == clusters[0].ID {
		t.Fatal("expected different ID for duplicate")
	}
	if dup.Color != "green" {
		t.Fatalf("expected same color, got %s", dup.Color)
	}

	all := svc.GetClusters()
	if len(all) != 2 {
		t.Fatalf("expected 2 clusters, got %d", len(all))
	}
}

func TestSaveAndGetSettings(t *testing.T) {
	svc := newTestService(t)

	settings := AppSettings{
		Theme:           "light",
		Density:         "compact",
		CodeFont:        "Fira Code",
		CodeFontSize:    12,
		LaunchOnStartup: true,
		MinimizeToTray:  true,
	}

	if err := svc.SaveSettings(settings); err != nil {
		t.Fatal(err)
	}

	got := svc.GetSettings()
	if got.Theme != "light" {
		t.Fatalf("expected 'light', got %s", got.Theme)
	}
	if got.CodeFontSize != 12 {
		t.Fatalf("expected 12, got %d", got.CodeFontSize)
	}
}

func TestGetDecryptedPassword(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:             "WithPW",
		BootstrapServers: "localhost:9092",
		SecurityProtocol: "SASL_PLAIN",
		Password:         "my-secret",
	}
	svc.SaveCluster(profile)
	clusters := svc.GetClusters()

	decrypted, err := svc.GetDecryptedPassword(clusters[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if decrypted != "my-secret" {
		t.Fatalf("expected 'my-secret', got %q", decrypted)
	}
}

func TestGetDecryptedSchemaRegistryPassword(t *testing.T) {
	svc := newTestService(t)

	profile := ClusterProfile{
		Name:                   "WithSRPW",
		BootstrapServers:       "localhost:9092",
		SecurityProtocol:       "NONE",
		SchemaRegistryPassword: "sr-secret",
	}
	svc.SaveCluster(profile)
	clusters := svc.GetClusters()

	decrypted, err := svc.GetDecryptedSchemaRegistryPassword(clusters[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if decrypted != "sr-secret" {
		t.Fatalf("expected 'sr-secret', got %q", decrypted)
	}
}

func TestKeepAliveSingleCluster(t *testing.T) {
	svc := newTestService(t)
	for _, n := range []string{"a", "b"} {
		if err := svc.SaveCluster(ClusterProfile{Name: n, BootstrapServers: "x:9092", SecurityProtocol: "NONE", KeepAlive: n == "a"}); err != nil {
			t.Fatal(err)
		}
	}
	cl := svc.GetClusters()
	a, b := cl[0].ID, cl[1].ID
	if got := svc.GetKeepAliveClusterID(); got != a {
		t.Fatalf("want %s pinned, got %s", a, got)
	}

	b2 := cl[1]
	b2.KeepAlive = true
	if err := svc.SaveCluster(b2); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetKeepAliveClusterID(); got != b {
		t.Fatalf("save should move pin to %s, got %s", b, got)
	}

	if err := svc.SetKeepAliveCluster(a); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetKeepAliveClusterID(); got != a {
		t.Fatalf("want %s pinned, got %s", a, got)
	}
	if err := svc.SetKeepAliveCluster("missing"); err == nil {
		t.Fatal("expected error for unknown id")
	}
	if got := svc.GetKeepAliveClusterID(); got != a {
		t.Fatalf("failed pin must not change state, got %s", got)
	}

	dup, err := svc.DuplicateCluster(a)
	if err != nil {
		t.Fatal(err)
	}
	if dup.KeepAlive || svc.GetKeepAliveClusterID() != a {
		t.Fatal("duplicate must not take the pin")
	}

	if err := svc.SetKeepAliveCluster(""); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetKeepAliveClusterID(); got != "" {
		t.Fatalf("want none pinned, got %s", got)
	}
}

func TestImportConfigKeepsFirstKeepAlive(t *testing.T) {
	svc := newTestService(t)
	data := `{"clusters":[{"id":"1","name":"a","keepAlive":true,"securityProtocol":"NONE"},{"id":"2","name":"b","keepAlive":true,"securityProtocol":"NONE"}],"activeClusterId":"1","settings":{"theme":"dark"}}`
	if err := svc.ImportConfig(data); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetKeepAliveClusterID(); got != "1" {
		t.Fatalf("want first pin kept, got %q", got)
	}
	n := 0
	for _, c := range svc.GetClusters() {
		if c.KeepAlive {
			n++
		}
	}
	if n != 1 {
		t.Fatalf("want exactly 1 pinned, got %d", n)
	}
}

func TestOldConfigLoadsWithDefaults(t *testing.T) {
	dir := t.TempDir()
	old := `{"clusters":[{"id":"a","name":"A","bootstrapServers":"h:9092","color":"","readOnly":false,"securityProtocol":"PLAINTEXT"}],"settings":{"theme":"dark","density":"comfortable","codeFont":"x","codeFontSize":14,"launchOnStartup":false,"minimizeToTray":false,"mcpEnabled":false,"mcpPort":34120},"activeClusterId":"a"}`
	if err := os.WriteFile(filepath.Join(dir, configFileName), []byte(old), 0600); err != nil {
		t.Fatal(err)
	}
	svc, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := svc.GetClusters()[0].Environment; got != "" {
		t.Fatalf("environment = %q, want empty", got)
	}
	if got := svc.GetSettings().GroupNaming; got != "friendly" {
		t.Fatalf("groupNaming = %q, want friendly", got)
	}
}

func TestEnvironmentValidationAndPersistence(t *testing.T) {
	dir := t.TempDir()
	svc, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if err := svc.SaveCluster(ClusterProfile{ID: "x", Name: "X", Environment: "staging"}); err == nil {
		t.Fatal("expected error for invalid environment")
	}
	if len(svc.GetClusters()) != 0 {
		t.Fatal("invalid cluster must not be stored")
	}
	for _, env := range []string{"", "local", "dev", "non-prod", "perf", "prod"} {
		if err := svc.SaveCluster(ClusterProfile{ID: "x", Name: "X", Environment: env}); err != nil {
			t.Fatalf("env %q: %v", env, err)
		}
	}
	reloaded, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := reloaded.GetClusters()[0].Environment; got != "prod" {
		t.Fatalf("environment = %q, want prod", got)
	}
}

func TestGroupNamingValidationAndPersistence(t *testing.T) {
	dir := t.TempDir()
	svc, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	s := svc.GetSettings()
	if s.GroupNaming != "friendly" {
		t.Fatalf("default = %q", s.GroupNaming)
	}
	s.GroupNaming = "weird"
	if err := svc.SaveSettings(s); err == nil {
		t.Fatal("expected error for invalid naming")
	}
	s.GroupNaming = ""
	if err := svc.SaveSettings(s); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetSettings().GroupNaming; got != "friendly" {
		t.Fatalf("empty normalised to %q", got)
	}
	s.GroupNaming = "raw"
	if err := svc.SaveSettings(s); err != nil {
		t.Fatal(err)
	}
	reloaded, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := reloaded.GetSettings().GroupNaming; got != "raw" {
		t.Fatalf("persisted = %q, want raw", got)
	}
}

func TestImportRejectsBadEnvironmentAndNaming(t *testing.T) {
	svc := newTestService(t)
	bad := `{"clusters":[{"id":"a","name":"A","environment":"staging"}],"settings":{"theme":"dark","mcpPort":1}}`
	if err := svc.ImportConfig(bad); err == nil {
		t.Fatal("expected error for bad environment")
	}
	bad = `{"clusters":[],"settings":{"theme":"dark","mcpPort":1,"groupNaming":"nope"}}`
	if err := svc.ImportConfig(bad); err == nil {
		t.Fatal("expected error for bad naming")
	}
	ok := `{"clusters":[{"id":"a","name":"A","environment":"perf"}],"settings":{"theme":"dark","mcpPort":1}}`
	if err := svc.ImportConfig(ok); err != nil {
		t.Fatal(err)
	}
	if got := svc.GetSettings().GroupNaming; got != "friendly" {
		t.Fatalf("imported empty naming = %q", got)
	}
}

func TestLoadNormalisesUnknownEnvironment(t *testing.T) {
	dir := t.TempDir()
	raw := `{"clusters":[{"id":"a","name":"A","bootstrapServers":"h:9092","environment":"staging","securityProtocol":"PLAINTEXT"}],"settings":{"theme":"dark","mcpPort":34120},"activeClusterId":"a"}`
	if err := os.WriteFile(filepath.Join(dir, configFileName), []byte(raw), 0600); err != nil {
		t.Fatal(err)
	}
	svc, err := NewConfigServiceWithDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	c := svc.GetClusters()[0]
	if c.Environment != "" {
		t.Fatalf("environment = %q, want empty", c.Environment)
	}
	if err := svc.SaveCluster(c); err != nil {
		t.Fatalf("SaveCluster must succeed after normalisation: %v", err)
	}
}
