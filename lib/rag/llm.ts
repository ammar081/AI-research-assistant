import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { getChatConfig } from "./config";
import { AppError } from "./errors";
import { buildAnswerPrompt } from "./prompts";
import type { ChatMessage, SearchResult } from "./types";

function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new AppError("OPENAI_API_KEY is missing. Add it to .env.local.", 500);
  }

  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    throw new AppError("GEMINI_API_KEY is missing. Add it to .env.local.", 500);
  }

  return new GoogleGenerativeAI(apiKey);
}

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
