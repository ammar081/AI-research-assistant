import type { ChatMessage, SearchResult } from "./types";

// Turns the retrieved chunks into a numbered list the model can cite, like "[1] ...".
export function buildContext(matches: SearchResult[]) {
  return matches
    .map(
      (match) => `[${match.sourceNumber}] ${match.title} - page ${match.pageNumber}
${match.content}`
    )
    .join("\n\n");
}

// Keeps only the last few turns so the prompt doesn't grow forever.
export function buildHistory(messages: ChatMessage[] = []) {
  return messages
    .slice(-6)
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n");
}

// Builds the full prompt sent to the chat model: instructions, recent history, sources, question.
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
