export type MarkPageMessage = {
  type: "mark-page";
};

export type PageMarkedMessage = {
  type: "page-marked";
  title: string;
};

export type ExtensionMessage = MarkPageMessage | PageMarkedMessage;

export const markPageMessage = {
  type: "mark-page",
} as const satisfies MarkPageMessage;

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (record.type === "mark-page") {
    return true;
  }

  return record.type === "page-marked" && typeof record.title === "string";
}
