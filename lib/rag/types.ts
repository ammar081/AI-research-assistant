export type AiProvider = "openai" | "gemini";

export type DocumentRecord = {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  pageCount: number;
  chunkCount: number;
  embeddingProvider: string;
  embeddingModel: string;
  uploadedAt: string;
};

export type PdfPage = {
  pageNumber: number;
  text: string;
};

export type ChunkInput = {
  pageNumber: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
};

export type EmbeddedChunk = ChunkInput & {
  embedding: number[];
  embeddingProvider: string;
  embeddingModel: string;
  embeddingDimensions: number;
};

export type SearchResult = {
  sourceNumber: number;
  chunkId: number;
  documentId: string;
  title: string;
  filename: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  similarity: number;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type StoredChatMessage = ChatMessage & {
  id: number;
  citations: Citation[];
  createdAt: string;
};

export type ChatSession = {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Citation = {
  sourceNumber: number;
  documentId: string;
  title: string;
  filename: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  similarity: number;
};
