// Hanya pengaturan tampilan non-sensitif yang disimpan di localStorage.
export interface Settings { quality: "low" | "high"; guide: boolean }
const KEY = "qais.settings.v1";
export const defaultSettings: Settings = { quality: "high", guide: true };
export function loadSettings(): Settings {
  try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return defaultSettings; }
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* abaikan */ } }
