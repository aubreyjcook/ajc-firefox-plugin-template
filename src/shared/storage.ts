export type ExtensionSettings = {
  label: string;
  color: string;
};

export const defaultSettings: ExtensionSettings = {
  label: "Marked",
  color: "#ffcc00",
};

const storageKey = "settings";
const colorPattern = /^#[0-9a-fA-F]{6}$/;

export function resolveSettings(stored: unknown): ExtensionSettings {
  const partial =
    typeof stored === "object" && stored !== null
      ? (stored as Partial<ExtensionSettings>)
      : {};

  const label = typeof partial.label === "string" ? partial.label.trim() : "";

  return {
    label: label === "" ? defaultSettings.label : label,
    color:
      typeof partial.color === "string" && colorPattern.test(partial.color)
        ? partial.color
        : defaultSettings.color,
  };
}

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await browser.storage.sync.get(storageKey);
  return resolveSettings(stored[storageKey]);
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  const resolved = resolveSettings(settings);
  await browser.storage.sync.set({ [storageKey]: resolved });
}
