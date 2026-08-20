import { getEmbeddingConfig } from "./config";
import { AppError } from "./errors";
import { getGeminiClient, getOpenAIClient } from "./providers";

type EmbeddingBatch = {
  provider: string;
  model: string;
  vectors: number[][];
};

// OpenAI can embed a whole batch of strings in one request.
async function createOpenAIEmbeddings(model: string, inputs: string[]) {
  const client = getOpenAIClient();
  const response = await client.embeddings.create({
    model,
    input: inputs
  });

  // The API doesn't guarantee order, so sort by index to match our input order.
  return response.data
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

// Gemini's SDK only embeds one string at a time, so we loop.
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

// Embeds a batch of text using whichever provider is configured.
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
