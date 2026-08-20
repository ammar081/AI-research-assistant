import type { ApiDocument } from "./types";

// Quick prompts shown as buttons for an empty chat / above the input box.
export const SAMPLE_PROMPTS = [
  "Summarize this document",
  "List the key findings",
  "Explain the methodology",
  "What are the limitations?"
];

// Parses a fetch Response as JSON, throwing a readable error if the request failed.
export async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Request failed.";

    throw new Error(message);
  }

  return data as T;
}

// Formats a timestamp like "Aug 20, 3:40 PM" using the browser's locale.
export function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

// Shortens a chat title so it doesn't overflow the sidebar.
export function compactTitle(value: string, maxLength = 42) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}...`
    : normalized;
}

// Turns a 0-1 similarity score into a rounded percentage label.
export function similarityLabel(value: number) {
  return `${Math.max(0, Math.min(100, Math.round(value * 100)))}% match`;
}

// Shortens a citation excerpt so it doesn't take over the sources panel.
export function compactText(value: string, maxLength = 340) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}...`
    : normalized;
}

// Builds the "Doc A, Doc B + 2 more" summary shown under the chat title.
export function contextSummary(documents: ApiDocument[]) {
  if (!documents.length) {
    return "No documents selected";
  }

  if (documents.length === 1) {
    return documents[0].title;
  }

  const names = documents
    .slice(0, 2)
    .map((document) => document.title)
    .join(", ");

  return documents.length > 2
    ? `${names} + ${documents.length - 2} more`
    : names;
}

// Client-side id for a message before the server has assigned it a real one.
export function newId() {
  return crypto.randomUUID();
}
