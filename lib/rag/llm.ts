import { getChatConfig } from "./config";
import { buildAnswerPrompt } from "./prompts";
import { getGeminiClient, getOpenAIClient } from "./providers";
import type { ChatMessage, SearchResult } from "./types";

// Asks the configured chat model to answer a question using the retrieved chunks as context.
export async function generateAnswer({
  question,
  matches,
  messages
}: {
  question: string;
  matches: SearchResult[];
  messages?: ChatMessage[];
}) {
  const { provider, model } = getChatConfig();
  const prompt = buildAnswerPrompt({ question, matches, messages });

  if (provider === "gemini") {
    const client = getGeminiClient();
    const geminiModel = client.getGenerativeModel({ model });
    const response = await geminiModel.generateContent(prompt);
    const answer = response.response.text().trim();

    return answer || "I could not generate an answer from the available sources.";
  }

  const client = getOpenAIClient();
  const response = await client.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          "You answer research questions from supplied excerpts and cite source numbers exactly."
      },
      { role: "user", content: prompt }
    ]
  });

  return (
    response.choices[0]?.message?.content?.trim() ||
    "I could not generate an answer from the available sources."
  );
}
