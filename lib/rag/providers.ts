import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { AppError } from "./errors";

// Shared client builders so embeddings.ts and llm.ts don't each roll their own.

export function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new AppError("OPENAI_API_KEY is missing. Add it to .env.local.", 500);
  }

  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    throw new AppError("GEMINI_API_KEY is missing. Add it to .env.local.", 500);
  }

  return new GoogleGenerativeAI(apiKey);
}
