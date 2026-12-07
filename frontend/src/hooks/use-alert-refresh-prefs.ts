import { useSyncExternalStore } from "react";

interface AlertRefreshPrefs {
  /** Whether auto-refresh is active. */
  enabled: boolean;
  /** Auto-refresh interval in milliseconds. */
  intervalMs: number;
}

const STORAGE_KEY = "alert-refresh-prefs";

const DEFAULTS: AlertRefreshPrefs = {
  enabled: true,
  intervalMs: 10_000,
};

/** Available interval options for the dropdown picker. */
export const REFRESH_INTERVALS = [
  { label: "5s", value: 5_000 },
  { label: "10s", value: 10_000 },
  { label: "30s", value: 30_000 },
  { label: "1m", value: 60_000 },
  { label: "2m", value: 120_000 },
  { label: "5m", value: 300_000 },
] as const;

function readPrefs(): AlertRefreshPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return DEFAULTS;
}

// Module-level store so the header and the Monitoring page always see the same prefs.
let current: AlertRefreshPrefs = readPrefs();
const listeners = new Set<() => void>();

function setPrefs(updater: (p: AlertRefreshPrefs) => AlertRefreshPrefs) {
  current = updater(current);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch { /* storage unavailable: keep in-memory value */ }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const getSnapshot = () => current;
const toggle = () => setPrefs((p) => ({ ...p, enabled: !p.enabled }));
const setIntervalMs = (intervalMs: number) => setPrefs((p) => ({ ...p, intervalMs, enabled: true }));

/** Persisted auto-refresh preferences, shared across all consumers. */
export function useAlertRefreshPrefs() {
  const prefs = useSyncExternalStore(subscribe, getSnapshot);
  return { ...prefs, toggle, setIntervalMs };
}
