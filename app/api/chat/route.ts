import { NextResponse } from "next/server";
import { getTopK } from "@/lib/rag/config";
import { createEmbeddings } from "@/lib/rag/embeddings";
import { AppError, toErrorMessage, toStatus } from "@/lib/rag/errors";
import { generateAnswer } from "@/lib/rag/llm";
import { saveChatExchange, semanticSearch } from "@/lib/rag/repository";
import type { ChatMessage, Citation } from "@/lib/rag/types";
import { isUuid, validDocumentIds } from "@/lib/rag/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

function validMessages(messages: unknown): ChatMessage[] {
  if (!Array.isArray(messages)) {
    return [];
  }

  return messages
    .filter((message): message is ChatMessage => {
      return (
        typeof message === "object" &&
        message !== null &&
        ((message as ChatMessage).role === "user" ||
          (message as ChatMessage).role === "assistant") &&
        typeof (message as ChatMessage).content === "string"
      );
    })
    .slice(-8);
}

function compactTitle(value: string) {
  return value.length > 48 ? `${value.slice(0, 48).trim()}...` : value;
}

function citedSourceNumbers(answer: string) {
  const matches = answer.matchAll(/\[(\d+)\]/g);
  return new Set(Array.from(matches, (match) => Number(match[1])));
}

function toCitations(matches: Awaited<ReturnType<typeof semanticSearch>>, answer: string) {
  const cited = citedSourceNumbers(answer);
  const filteredMatches = cited.size
    ? matches.filter((match) => cited.has(match.sourceNumber))
    : matches.slice(0, 3);

  return filteredMatches.map((match) => ({
    sourceNumber: match.sourceNumber,
    documentId: match.documentId,
    title: match.title,
    filename: match.filename,
    pageNumber: match.pageNumber,
    chunkIndex: match.chunkIndex,
    content: match.content,
    similarity: match.similarity
  }));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = String(body.question || "").trim();

    if (!question) {
      throw new AppError("Question is required.", 400);
    }

    if (question.length > 2000) {
      throw new AppError("Question is too long.", 400);
    }

    const documentIds = validDocumentIds(body.documentIds);
    const sessionId = isUuid(body.sessionId) ? body.sessionId : undefined;

    const embeddingBatch = await createEmbeddings([question]);
    const matches = await semanticSearch({
      vector: embeddingBatch.vectors[0],
      documentIds: documentIds.length ? documentIds : undefined,
      limit: getTopK()
    });

    if (!matches.length) {
      const answer =
        "I could not find relevant passages in the selected documents. Try another question or upload a document with selectable text.";

      if (sessionId) {
        await saveChatExchange({
          sessionId,
          title: compactTitle(question),
          documentIds,
          question,
          answer,
          citations: []
        });
      }

      return NextResponse.json({
        answer,
        citations: []
      });
    }

    const answer = await generateAnswer({
      question,
      matches,
      messages: validMessages(body.messages)
    });

    const citations: Citation[] = toCitations(matches, answer);

    if (sessionId) {
      await saveChatExchange({
        sessionId,
        title: compactTitle(question),
        documentIds,
        question,
        answer,
        citations
      });
    }

    return NextResponse.json({ answer, citations });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
