package config

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"

	"github.com/google/uuid"
)

const configFileName = "config.json"

// ExportConfig exports the config as a JSON string.
// If includePasswords is false, password fields are stripped.
// If includePasswords is true, passwords are decrypted to plaintext for portability across machines.
func (s *ConfigService) ExportConfig(includePasswords bool) (string, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	exportCfg := s.config
	exportCfg.Clusters = make([]ClusterProfile, len(s.config.Clusters))
	copy(exportCfg.Clusters, s.config.Clusters)

	for i := range exportCfg.Clusters {
		if !includePasswords {
			exportCfg.Clusters[i].Password = ""
			exportCfg.Clusters[i].SchemaRegistryPassword = ""
		} else {
			// Decrypt passwords to plaintext so the exported JSON can be imported on other machines
			if exportCfg.Clusters[i].Password != "" && IsEncrypted(exportCfg.Clusters[i].Password) {
				decrypted, err := Decrypt(exportCfg.Clusters[i].Password, s.key)
				if err == nil {
					exportCfg.Clusters[i].Password = decrypted
				}
			}
			if exportCfg.Clusters[i].SchemaRegistryPassword != "" && IsEncrypted(exportCfg.Clusters[i].SchemaRegistryPassword) {
				decrypted, err := Decrypt(exportCfg.Clusters[i].SchemaRegistryPassword, s.key)
				if err == nil {
					exportCfg.Clusters[i].SchemaRegistryPassword = decrypted
				}
			}
		}
	}

	data, err := json.MarshalIndent(exportCfg, "", "  ")
	if err != nil {
		return "", fmt.Errorf("export config: %w", err)
	}

	return string(data), nil
}

// ImportConfig imports configuration from a JSON string.
func (s *ConfigService) ImportConfig(jsonData string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	var imported AppConfig
	if err := json.Unmarshal([]byte(jsonData), &imported); err != nil {
		return fmt.Errorf("import config: invalid JSON: %w", err)
	}

	// Preserve local settings if imported settings are empty
	if imported.Settings.Theme == "" {
		imported.Settings = s.config.Settings
	}
	if imported.Settings.MCPPort <= 0 {
		imported.Settings.MCPPort = 34120
	}

	naming, err := normalizeGroupNaming(imported.Settings.GroupNaming)
	if err != nil {
		return fmt.Errorf("import config: %w", err)
	}
	imported.Settings.GroupNaming = naming

	// Validate clusters and encrypt passwords
	keepAliveSeen := false
	for i := range imported.Clusters {
		if err := validateEnvironment(imported.Clusters[i].Environment); err != nil {
			return fmt.Errorf("import config: cluster %q: %w", imported.Clusters[i].Name, err)
		}
		if imported.Clusters[i].KeepAlive {
			imported.Clusters[i].KeepAlive = !keepAliveSeen
			keepAliveSeen = true
		}
		if imported.Clusters[i].ID == "" {
			imported.Clusters[i].ID = uuid.New().String()
		}
		if err := s.encryptProfilePasswords(&imported.Clusters[i]); err != nil {
			return fmt.Errorf("import config: encrypt: %w", err)
		}
	}

	// Validate active cluster ID
	hasActive := false
	for _, c := range imported.Clusters {
		if c.ID == imported.ActiveClusterID {
			hasActive = true
			break
		}
	}
	if !hasActive && len(imported.Clusters) > 0 {
		imported.ActiveClusterID = imported.Clusters[0].ID
	} else if !hasActive {
		imported.ActiveClusterID = ""
	}

	s.config = imported
	return s.saveConfig()
}

const (
	groupNamingFriendly = "friendly"
	groupNamingRaw      = "raw"
)

var validEnvironments = map[string]bool{"": true, "local": true, "dev": true, "non-prod": true, "perf": true, "prod": true}

func validateEnvironment(env string) error {
	if !validEnvironments[env] {
		return fmt.Errorf("invalid environment %q", env)
	}
	return nil
}

// normalizeGroupNaming maps empty to the default and rejects unknown values.
func normalizeGroupNaming(v string) (string, error) {
	switch v {
	case "":
		return groupNamingFriendly, nil
	case groupNamingFriendly, groupNamingRaw:
		return v, nil
	}
	return "", fmt.Errorf("invalid group naming %q", v)
}

// loadConfig reads the config JSON file from disk.
func (s *ConfigService) loadConfig() error {
	path := filepath.Join(s.configDir, configFileName)
	data, err := os.ReadFile(path)
	if err != nil {
		return fmt.Errorf("read config: %w", err)
	}

	if err := json.Unmarshal(data, &s.config); err != nil {
		return fmt.Errorf("parse config: %w", err)
	}

	// Stored values may be hand-edited; fall back to the default rather than fail to load.
	if n, err := normalizeGroupNaming(s.config.Settings.GroupNaming); err == nil {
		s.config.Settings.GroupNaming = n
	} else {
		s.config.Settings.GroupNaming = groupNamingFriendly
	}

	for i := range s.config.Clusters {
		if err := validateEnvironment(s.config.Clusters[i].Environment); err != nil {
			log.Printf("config: cluster %q: %v, resetting to none", s.config.Clusters[i].Name, err)
			s.config.Clusters[i].Environment = ""
		}
	}

	return nil
}

// saveConfig writes the config JSON file to disk.
func (s *ConfigService) saveConfig() error {
	data, err := json.MarshalIndent(s.config, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal config: %w", err)
	}

	path := filepath.Join(s.configDir, configFileName)
	if err := os.WriteFile(path, data, 0644); err != nil {
		return fmt.Errorf("write config: %w", err)
	}

	return nil
}

// defaultConfig returns sensible defaults for a fresh install.
func (s *ConfigService) defaultConfig() AppConfig {
	return AppConfig{
		Clusters: []ClusterProfile{},
		Settings: AppSettings{
			Theme:           "dark",
			Density:         "comfortable",
			CodeFont:        "JetBrains Mono",
			CodeFontSize:    14,
			LaunchOnStartup: false,
			MinimizeToTray:  false,
			MCPEnabled:      false,
			MCPPort:         34120,
			GroupNaming:     groupNamingFriendly,
		},
		ActiveClusterID: "",
	}
}

// encryptProfilePasswords encrypts password fields if they are not already encrypted.
func (s *ConfigService) encryptProfilePasswords(p *ClusterProfile) error {
	if p.Password != "" && !IsEncrypted(p.Password) {
		encrypted, err := Encrypt(p.Password, s.key)
		if err != nil {
			return err
		}
		p.Password = encrypted
	}

	if p.SchemaRegistryPassword != "" && !IsEncrypted(p.SchemaRegistryPassword) {
		encrypted, err := Encrypt(p.SchemaRegistryPassword, s.key)
		if err != nil {
			return err
		}
		p.SchemaRegistryPassword = encrypted
	}

	return nil
}
