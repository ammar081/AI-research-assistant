import type { ChatMessage, SearchResult } from "./types";

export function buildContext(matches: SearchResult[]) {
  return matches
    .map(
      (match) => `[${match.sourceNumber}] ${match.title} - page ${match.pageNumber}
${match.content}`
    )
    .join("\n\n");
}

export function buildHistory(messages: ChatMessage[] = []) {
  return messages
    .slice(-6)
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n");
}

export function buildAnswerPrompt({
  question,
  matches,
  messages
}: {
  question: string;
  matches: SearchResult[];
  messages?: ChatMessage[];
}) {
  const context = buildContext(matches);
  const history = buildHistory(messages);

  return `You are an AI research assistant. Answer the user's question using only the supplied source excerpts.

Rules:
- Cite every factual claim with bracketed source numbers like [1] or [2].
- If the excerpts do not contain enough evidence, say what is missing instead of guessing.
- Keep the answer concise, but include enough detail to be useful.
- Do not mention sources that are not listed below.

${history ? `Recent conversation:\n${history}\n\n` : ""}Source excerpts:
${context}

Question: ${question}`;
}
