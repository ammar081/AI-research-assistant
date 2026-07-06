# AI Research Assistant with RAG

A document research workspace for uploading PDFs, asking questions, and receiving source-grounded answers with page-level citations.

## Preview

![AI Research Assistant interface](docs/app_screenshot.png)

## Overview

The application implements a retrieval-augmented generation workflow for PDF documents. It extracts text from uploaded PDFs, splits it into page-aware chunks, stores embeddings in PostgreSQL with pgvector, retrieves relevant passages for a user question, and generates answers that cite the retrieved sources.

## Features

- PDF upload with selectable-text extraction
- Page-aware chunking with overlap
- OpenAI or Gemini embedding and chat providers
- PostgreSQL + pgvector semantic search
- Saved chat sessions with per-chat document context
- Source-grounded answers with collapsible citations
- Markdown-style answer rendering
- Document selection, deletion, and re-ingestion
- Responsive Next.js interface

## Tech Stack

- Next.js App Router + TypeScript
- PostgreSQL with pgvector
- OpenAI SDK and Gemini SDK provider wrappers
- Tailwind CSS + lucide-react
- Docker Compose for local database setup

## Architecture

```mermaid
flowchart LR
  A["PDF Upload"] --> B["Extract Text by Page"]
  B --> C["Chunk with Overlap"]
  C --> D["Create Embeddings"]
  D --> E["Store Chunks in PostgreSQL/pgvector"]
  F["User Question"] --> G["Question Embedding"]
  G --> H["Vector Similarity Search"]
  H --> I["Top Source Chunks"]
  I --> J["LLM Answer with Citations"]
  J --> K["Persist Chat Session + Messages"]
```

## Quick Start

1. Install dependencies:

```bash
pnpm install
```

2. Create your environment file:

```bash
cp .env.example .env.local
```

3. Add an API key in `.env.local`.

4. Start PostgreSQL with pgvector:

```bash
docker compose up -d
```

5. Create the database schema:

```bash
pnpm run db:setup
```

6. Start the app:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ai_research_assistant
EMBEDDING_PROVIDER=openai
CHAT_PROVIDER=openai
OPENAI_API_KEY=replace-with-your-openai-key
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OPENAI_CHAT_MODEL=gpt-4o-mini
```

Gemini is also supported. If you switch embedding providers or models, re-ingest the documents so stored vectors match the active model.

```env
EMBEDDING_PROVIDER=gemini
CHAT_PROVIDER=gemini
GEMINI_API_KEY=replace-with-your-gemini-key
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_CHAT_MODEL=gemini-2.5-flash
```

## API Routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/documents` | `GET` | List indexed PDFs |
| `/api/documents?id=...` | `DELETE` | Delete a PDF and its chunks |
| `/api/chats` | `GET` | List saved chat sessions |
| `/api/chats` | `POST` | Create a chat session with selected documents |
| `/api/chats/:id` | `GET` | Load one chat and its messages |
| `/api/chats/:id` | `PATCH` | Update selected documents or clear messages |
| `/api/chats/:id` | `DELETE` | Delete a chat session |
| `/api/upload` | `POST` | Upload, extract, chunk, embed, and store a PDF |
| `/api/chat` | `POST` | Retrieve relevant chunks, generate a cited answer, and save the exchange |

## Retrieval Flow

1. The upload route validates the PDF and extracts text page by page.
2. Text is split into overlapping chunks so retrieval has enough local context.
3. Each chunk is embedded and stored with document, page, and model metadata.
4. The chat route embeds the user question with the same provider/model.
5. pgvector ranks chunks by cosine distance.
6. The model receives only the retrieved excerpts and must cite source numbers.
7. The app stores the user turn, assistant answer, citations, and active document context in the current chat session.

## Notes

- Chat sessions keep their own selected document context.
- Citation page numbers come from the PDF extraction step.
- Provider and model metadata are stored with chunks to avoid vector-dimension mismatches.
- The schema includes a flexible vector column for OpenAI and Gemini embeddings.

## Useful Commands

```bash
pnpm run typecheck
pnpm run lint
pnpm run build
```
