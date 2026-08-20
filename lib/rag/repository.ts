import type { PoolClient } from "pg";
import { getEmbeddingConfig } from "./config";
import { AppError } from "./errors";
import { query, withTransaction } from "./db";
import { toVectorLiteral } from "./vector";
import type {
  ChatSession,
  Citation,
  DocumentRecord,
  EmbeddedChunk,
  SearchResult,
  StoredChatMessage
} from "./types";

// Raw shapes of the rows Postgres gives back (snake_case columns).
type DocumentRow = {
  id: string;
  title: string;
  filename: string;
  mime_type: string;
  page_count: number;
  chunk_count: number;
  embedding_provider: string;
  embedding_model: string;
  uploaded_at: Date;
};

type ChatSessionRow = {
  id: string;
  title: string;
  selected_document_ids: string[] | null;
  message_count: string | number;
  created_at: Date;
  updated_at: Date;
};

type ChatMessageRow = {
  id: string | number;
  role: "user" | "assistant";
  content: string;
  citations: Citation[] | null;
  created_at: Date;
};

// Below: little "row to API type" mappers - camelCase the fields, parse numbers/dates.

function mapDocument(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    title: row.title,
    filename: row.filename,
    mimeType: row.mime_type,
    pageCount: Number(row.page_count),
    chunkCount: Number(row.chunk_count),
    embeddingProvider: row.embedding_provider,
    embeddingModel: row.embedding_model,
    uploadedAt: row.uploaded_at.toISOString()
  };
}

function mapChatSession(row: ChatSessionRow): ChatSession {
  return {
    id: row.id,
    title: row.title,
    selectedDocumentIds: row.selected_document_ids || [],
    messageCount: Number(row.message_count),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

function mapChatMessage(row: ChatMessageRow): StoredChatMessage {
  return {
    id: Number(row.id),
    role: row.role,
    content: row.content,
    citations: row.citations || [],
    createdAt: row.created_at.toISOString()
  };
}

// --- Documents ---

export async function listDocuments() {
  const rows = await query<DocumentRow>(`
    SELECT id, title, filename, mime_type, page_count, chunk_count,
      embedding_provider, embedding_model, uploaded_at
    FROM documents
    ORDER BY uploaded_at DESC
  `);

  return rows.map(mapDocument);
}

// Deletes a document and un-selects it from any chats that had it picked.
export async function deleteDocument(id: string) {
  const rows = await withTransaction(async (client) => {
    const deleted = await client.query<{ id: string }>(
      "DELETE FROM documents WHERE id = $1 RETURNING id",
      [id]
    );

    await client.query(
      `UPDATE chat_sessions
      SET selected_document_ids = array_remove(selected_document_ids, $1::uuid),
        updated_at = now()
      WHERE $1::uuid = ANY(selected_document_ids)`,
      [id]
    );

    return deleted.rows;
  });

  if (!rows.length) {
    throw new AppError("Document not found.", 404);
  }
}

// Inserts one row per chunk, one at a time (chunk counts are small enough that
// batching isn't worth the extra complexity).
async function insertChunks(
  client: PoolClient,
  documentId: string,
  chunks: EmbeddedChunk[]
) {
  for (const chunk of chunks) {
    await client.query(
      `INSERT INTO document_chunks (
        document_id, page_number, chunk_index, content, token_count,
        embedding, embedding_provider, embedding_model, embedding_dimensions
      ) VALUES ($1, $2, $3, $4, $5, $6::vector, $7, $8, $9)`,
      [
        documentId,
        chunk.pageNumber,
        chunk.chunkIndex,
        chunk.content,
        chunk.tokenCount,
        toVectorLiteral(chunk.embedding),
        chunk.embeddingProvider,
        chunk.embeddingModel,
        chunk.embeddingDimensions
      ]
    );
  }
}

// Saves a newly uploaded document plus all its embedded chunks in one transaction.
export async function saveDocumentWithChunks({
  title,
  filename,
  mimeType,
  pageCount,
  chunks
}: {
  title: string;
  filename: string;
  mimeType: string;
  pageCount: number;
  chunks: EmbeddedChunk[];
}) {
  if (!chunks.length) {
    throw new AppError("No text chunks were produced from this document.", 422);
  }

  return withTransaction(async (client) => {
    const inserted = await client.query<DocumentRow>(
      `INSERT INTO documents (
        title, filename, mime_type, page_count, chunk_count,
        embedding_provider, embedding_model
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, title, filename, mime_type, page_count, chunk_count,
        embedding_provider, embedding_model, uploaded_at`,
      [
        title,
        filename,
        mimeType,
        pageCount,
        chunks.length,
        chunks[0].embeddingProvider,
        chunks[0].embeddingModel
      ]
    );

    await insertChunks(client, inserted.rows[0].id, chunks);

    return mapDocument(inserted.rows[0]);
  });
}

// Finds the most similar chunks to a query vector, using cosine distance.
// Only searches chunks embedded with the same provider/model/dimensions as the
// query, since vectors from different models aren't comparable.
export async function semanticSearch({
  vector,
  documentIds,
  limit
}: {
  vector: number[];
  documentIds?: string[];
  limit: number;
}): Promise<SearchResult[]> {
  const { provider, model } = getEmbeddingConfig();
  const vectorLiteral = toVectorLiteral(vector);
  const dimensions = vector.length;
  const params: unknown[] = [vectorLiteral, dimensions, provider, model, limit];
  const documentFilter =
    documentIds?.length
      ? "AND d.id = ANY($6::uuid[])"
      : "";

  if (documentIds?.length) {
    params.push(documentIds);
  }

  const rows = await query<{
    chunk_id: number;
    document_id: string;
    title: string;
    filename: string;
    page_number: number;
    chunk_index: number;
    content: string;
    similarity: number;
  }>(
    `SELECT
      c.id AS chunk_id,
      d.id AS document_id,
      d.title,
      d.filename,
      c.page_number,
      c.chunk_index,
      c.content,
      1 - (c.embedding <=> $1::vector) AS similarity
    FROM document_chunks c
    INNER JOIN documents d ON d.id = c.document_id
    WHERE c.embedding_dimensions = $2
      AND c.embedding_provider = $3
      AND c.embedding_model = $4
      ${documentFilter}
    ORDER BY c.embedding <=> $1::vector
    LIMIT $5`,
    params
  );

  // sourceNumber is just the rank in this result set - it's what the model cites as [1], [2], etc.
  return rows.map((row, index) => ({
    sourceNumber: index + 1,
    chunkId: Number(row.chunk_id),
    documentId: row.document_id,
    title: row.title,
    filename: row.filename,
    pageNumber: Number(row.page_number),
    chunkIndex: Number(row.chunk_index),
    content: row.content,
    similarity: Number(row.similarity)
  }));
}

// --- Chat sessions ---

export async function listChatSessions() {
  const rows = await query<ChatSessionRow>(`
    SELECT
      s.id,
      s.title,
      s.selected_document_ids,
      COUNT(m.id) AS message_count,
      s.created_at,
      s.updated_at
    FROM chat_sessions s
    LEFT JOIN chat_messages m ON m.session_id = s.id
    GROUP BY s.id
    ORDER BY s.updated_at DESC
  `);

  return rows.map(mapChatSession);
}

export async function createChatSession({
  title = "New research chat",
  documentIds = []
}: {
  title?: string;
  documentIds?: string[];
}) {
  const rows = await query<ChatSessionRow>(
    `INSERT INTO chat_sessions (title, selected_document_ids)
    VALUES ($1, $2::uuid[])
    RETURNING id, title, selected_document_ids, 0 AS message_count, created_at, updated_at`,
    [title, documentIds]
  );

  return mapChatSession(rows[0]);
}

// Fetches a chat session plus every message in it, oldest first.
export async function getChatSession(id: string) {
  const sessionRows = await query<ChatSessionRow>(
    `SELECT
      s.id,
      s.title,
      s.selected_document_ids,
      COUNT(m.id) AS message_count,
      s.created_at,
      s.updated_at
    FROM chat_sessions s
    LEFT JOIN chat_messages m ON m.session_id = s.id
    WHERE s.id = $1
    GROUP BY s.id`,
    [id]
  );

  if (!sessionRows.length) {
    throw new AppError("Chat session not found.", 404);
  }

  const messageRows = await query<ChatMessageRow>(
    `SELECT id, role, content, citations, created_at
    FROM chat_messages
    WHERE session_id = $1
    ORDER BY created_at ASC, id ASC`,
    [id]
  );

  return {
    session: mapChatSession(sessionRows[0]),
    messages: messageRows.map(mapChatMessage)
  };
}

// Renames a chat and/or changes which documents it's scoped to.
// Only touches the fields that were actually passed in (COALESCE keeps the rest as-is).
export async function updateChatSession({
  id,
  title,
  documentIds
}: {
  id: string;
  title?: string;
  documentIds?: string[];
}) {
  const rows = await query<ChatSessionRow>(
    `UPDATE chat_sessions
    SET
      title = COALESCE($2, title),
      selected_document_ids = COALESCE($3::uuid[], selected_document_ids),
      updated_at = now()
    WHERE id = $1
    RETURNING id, title, selected_document_ids, created_at, updated_at,
      (SELECT COUNT(*) FROM chat_messages WHERE session_id = chat_sessions.id) AS message_count`,
    [id, title ?? null, documentIds ?? null]
  );

  if (!rows.length) {
    throw new AppError("Chat session not found.", 404);
  }

  return mapChatSession(rows[0]);
}

export async function deleteChatSession(id: string) {
  const rows = await query<{ id: string }>(
    "DELETE FROM chat_sessions WHERE id = $1 RETURNING id",
    [id]
  );

  if (!rows.length) {
    throw new AppError("Chat session not found.", 404);
  }
}

// Wipes all messages in a session but keeps the session itself around.
export async function clearChatSessionMessages(id: string) {
  await withTransaction(async (client) => {
    const session = await client.query<{ id: string }>(
      "SELECT id FROM chat_sessions WHERE id = $1",
      [id]
    );

    if (!session.rows.length) {
      throw new AppError("Chat session not found.", 404);
    }

    await client.query("DELETE FROM chat_messages WHERE session_id = $1", [id]);
    await client.query(
      "UPDATE chat_sessions SET updated_at = now() WHERE id = $1",
      [id]
    );
  });
}

// Saves one question/answer round trip: updates the session, then stores both
// the user's question and the assistant's answer as messages.
export async function saveChatExchange({
  sessionId,
  title,
  documentIds,
  question,
  answer,
  citations
}: {
  sessionId: string;
  title?: string;
  documentIds: string[];
  question: string;
  answer: string;
  citations: Citation[];
}) {
  await withTransaction(async (client) => {
    const session = await client.query<{ id: string }>(
      "SELECT id FROM chat_sessions WHERE id = $1",
      [sessionId]
    );

    if (!session.rows.length) {
      throw new AppError("Chat session not found.", 404);
    }

    await client.query(
      `UPDATE chat_sessions
      SET title = COALESCE($2, title),
        selected_document_ids = $3::uuid[],
        updated_at = now()
      WHERE id = $1`,
      [sessionId, title ?? null, documentIds]
    );

    await client.query(
      `INSERT INTO chat_messages (session_id, role, content)
      VALUES ($1, 'user', $2)`,
      [sessionId, question]
    );

    await client.query(
      `INSERT INTO chat_messages (session_id, role, content, citations)
      VALUES ($1, 'assistant', $2, $3::jsonb)`,
      [sessionId, answer, JSON.stringify(citations)]
    );
  });
}
