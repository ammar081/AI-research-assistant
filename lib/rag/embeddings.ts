import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { getEmbeddingConfig } from "./config";
import { AppError } from "./errors";

type EmbeddingBatch = {
  provider: string;
  model: string;
  vectors: number[][];
};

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

async function createOpenAIEmbeddings(model: string, inputs: string[]) {
  const client = getOpenAIClient();
  const response = await client.embeddings.create({
    model,
    input: inputs
  });

  return response.data
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

async function createGeminiEmbeddings(modelName: string, inputs: string[]) {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({ model: modelName });
  const vectors: number[][] = [];

  for (const input of inputs) {
    const result = await model.embedContent(input);
    vectors.push(result.embedding.values);
  }

  return vectors;
}

export async function createEmbeddings(inputs: string[]): Promise<EmbeddingBatch> {
  const { provider, model } = getEmbeddingConfig();

  if (!inputs.length) {
    return { provider, model, vectors: [] };
  }

  const vectors =
    provider === "openai"
      ? await createOpenAIEmbeddings(model, inputs)
      : await createGeminiEmbeddings(model, inputs);

  if (vectors.length !== inputs.length) {
    throw new AppError("Embedding provider returned an unexpected result count.", 500);
  }

  return { provider, model, vectors };
}
