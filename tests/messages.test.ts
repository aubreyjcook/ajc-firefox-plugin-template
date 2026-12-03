import { describe, expect, it } from "vitest";
import { isExtensionMessage } from "../src/shared/messages";

describe("isExtensionMessage", () => {
  it("accepts a mark-page command", () => {
    expect(isExtensionMessage({ type: "mark-page" })).toBe(true);
  });

  it("accepts a page-marked notice with a title", () => {
    expect(isExtensionMessage({ type: "page-marked", title: "Example" })).toBe(
      true,
    );
  });

  it("rejects unknown or incomplete payloads", () => {
    expect(isExtensionMessage(null)).toBe(false);
    expect(isExtensionMessage("mark-page")).toBe(false);
    expect(isExtensionMessage({ type: "other" })).toBe(false);
    expect(isExtensionMessage({ type: "page-marked" })).toBe(false);
    expect(isExtensionMessage({ type: "page-marked", title: 12 })).toBe(false);
  });
});
