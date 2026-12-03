import { describe, expect, it } from "vitest";
import { defaultSettings, resolveSettings } from "../src/shared/storage";

describe("resolveSettings", () => {
  it("fills defaults when storage is empty", () => {
    expect(resolveSettings(undefined)).toEqual(defaultSettings);
    expect(resolveSettings({})).toEqual(defaultSettings);
  });

  it("keeps valid stored values", () => {
    expect(resolveSettings({ label: "Pinned", color: "#112233" })).toEqual({
      label: "Pinned",
      color: "#112233",
    });
  });

  it("replaces blank labels and invalid colors", () => {
    expect(resolveSettings({ label: "   ", color: "red" })).toEqual(
      defaultSettings,
    );
  });

  it("trims the label", () => {
    expect(resolveSettings({ label: "  Noted  ", color: "#abcdef" })).toEqual({
      label: "Noted",
      color: "#abcdef",
    });
  });
});
