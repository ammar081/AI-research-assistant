import type { AiProvider } from "./types";

function normalizeProvider(value: string | undefined, fallback: AiProvider): AiProvider {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "openai" || normalized === "gemini") {
    return normalized;
  }

  return fallback;
}

function readNumber(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name]);

  if (!Number.isFinite(raw)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, raw));
}

export function getEmbeddingConfig() {
  const provider = normalizeProvider(process.env.EMBEDDING_PROVIDER, "openai");
  const model =
    provider === "openai"
      ? process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small"
      : process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

  return { provider, model };
}

export function getChatConfig() {
  const provider = normalizeProvider(process.env.CHAT_PROVIDER, "openai");
  const model =
    provider === "openai"
      ? process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini"
      : process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";

  return { provider, model };
}

export function getChunkConfig() {
  const size = readNumber("CHUNK_SIZE", 1600, 600, 3200);
  const overlap = readNumber("CHUNK_OVERLAP", 220, 50, Math.floor(size / 2));

  return { size, overlap };
}

export function getUploadLimitBytes() {
  return readNumber("MAX_UPLOAD_MB", 12, 1, 50) * 1024 * 1024;
}

export function getTopK() {
  return readNumber("TOP_K", 6, 3, 12);
}
