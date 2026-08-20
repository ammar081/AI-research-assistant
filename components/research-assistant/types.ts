// Shared shapes for the frontend. These mirror the API responses from lib/rag/types.ts,
// just kept separate since the frontend only needs a subset of the fields.

export type ApiDocument = {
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

// A message in the chat UI. id is a string for optimistic (not-yet-saved)
// messages and a number once it comes back from the database.
export type Message = {
  id: string | number;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

export type ChatSession = {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

// A little banner message shown at the top of the page (error/success/info).
export type Notice = {
  tone: "error" | "success" | "info";
  text: string;
};
