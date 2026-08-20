-- pgvector for embedding storage/search, pgcrypto for gen_random_uuid().
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- One row per uploaded PDF.
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  filename text NOT NULL,
  mime_type text NOT NULL DEFAULT 'application/pdf',
  page_count integer NOT NULL DEFAULT 0,
  chunk_count integer NOT NULL DEFAULT 0,
  embedding_provider text NOT NULL,
  embedding_model text NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

-- One row per text chunk, with its embedding vector.
-- embedding has no fixed size because we support providers with different
-- vector dimensions (OpenAI vs Gemini) in the same table.
CREATE TABLE IF NOT EXISTS document_chunks (
  id bigserial PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  chunk_index integer NOT NULL,
  content text NOT NULL,
  token_count integer NOT NULL,
  embedding vector NOT NULL,
  embedding_provider text NOT NULL,
  embedding_model text NOT NULL,
  embedding_dimensions integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS document_chunks_document_id_idx
  ON document_chunks (document_id);

-- Lets semantic search quickly filter to chunks from a matching provider/model/size.
CREATE INDEX IF NOT EXISTS document_chunks_embedding_config_idx
  ON document_chunks (embedding_provider, embedding_model, embedding_dimensions);

CREATE INDEX IF NOT EXISTS documents_uploaded_at_idx
  ON documents (uploaded_at DESC);

-- One row per conversation thread.
CREATE TABLE IF NOT EXISTS chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'New research chat',
  selected_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row per message (user question or assistant answer) in a session.
CREATE TABLE IF NOT EXISTS chat_messages (
  id bigserial PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_sessions_updated_at_idx
  ON chat_sessions (updated_at DESC);

CREATE INDEX IF NOT EXISTS chat_messages_session_id_created_at_idx
  ON chat_messages (session_id, created_at ASC);

-- The flexible vector column supports OpenAI and Gemini embedding dimensions.
-- For an OpenAI-only deployment, add a fixed-dimension HNSW index:
-- CREATE INDEX document_chunks_openai_hnsw_idx
--   ON document_chunks
--   USING hnsw ((embedding::vector(1536)) vector_cosine_ops)
--   WHERE embedding_provider = 'openai' AND embedding_dimensions = 1536;
