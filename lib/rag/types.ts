// Which AI provider we're using for embeddings/chat.
export type AiProvider = "openai" | "gemini";

// A PDF that's been uploaded and indexed.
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

// One page of text pulled out of a PDF.
export type PdfPage = {
  pageNumber: number;
  text: string;
};

// A chunk of page text before it's been embedded.
export type ChunkInput = {
  pageNumber: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
};

// Same chunk, but now with its embedding vector attached.
export type EmbeddedChunk = ChunkInput & {
  embedding: number[];
  embeddingProvider: string;
  embeddingModel: string;
  embeddingDimensions: number;
};

// One match returned from a semantic search, ready to show as a source.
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

// A single message in a chat, as sent from the frontend.
export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

// A chat message the way it's stored in the database (has an id, timestamp, citations).
export type StoredChatMessage = ChatMessage & {
  id: number;
  citations: Citation[];
  createdAt: string;
};

// A chat session (a conversation thread tied to some selected documents).
export type ChatSession = {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

// A source excerpt attached to an assistant answer.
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
