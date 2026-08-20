import { NextResponse } from "next/server";
import { chunkPages } from "@/lib/rag/chunk";
import { getChunkConfig, getUploadLimitBytes } from "@/lib/rag/config";
import { createEmbeddings } from "@/lib/rag/embeddings";
import { AppError, toErrorMessage, toStatus } from "@/lib/rag/errors";
import { extractPdfPages } from "@/lib/rag/pdf";
import { saveDocumentWithChunks } from "@/lib/rag/repository";

export const runtime = "nodejs";
export const maxDuration = 60;

// Turns "my-report_v2.pdf" into a nicer display title like "my report v2".
function titleFromFilename(filename: string) {
  return filename.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim() || filename;
}

// Rejects anything that isn't a PDF or is over the configured size limit.
function assertPdf(file: File) {
  const looksLikePdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (!looksLikePdf) {
    throw new AppError("Please upload a PDF file.", 415);
  }

  if (file.size > getUploadLimitBytes()) {
    throw new AppError("This PDF is larger than the configured upload limit.", 413);
  }
}

// Handles a PDF upload: validate it, extract text, chunk it, embed the chunks,
// then save the document and its chunks to the database.
export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError("A PDF file is required.", 400);
    }

    assertPdf(file);

    const buffer = Buffer.from(await file.arrayBuffer());
    const pages = await extractPdfPages(buffer);
    const { size, overlap } = getChunkConfig();
    const chunks = chunkPages(pages, size, overlap);

    if (!chunks.length) {
      throw new AppError("No usable text chunks were found in this PDF.", 422);
    }

    const embeddingBatch = await createEmbeddings(chunks.map((chunk) => chunk.content));
    const embeddedChunks = chunks.map((chunk, index) => ({
      ...chunk,
      embedding: embeddingBatch.vectors[index],
      embeddingProvider: embeddingBatch.provider,
      embeddingModel: embeddingBatch.model,
      embeddingDimensions: embeddingBatch.vectors[index].length
    }));

    const document = await saveDocumentWithChunks({
      title: titleFromFilename(file.name),
      filename: file.name,
      mimeType: file.type || "application/pdf",
      pageCount: pages.length,
      chunks: embeddedChunks
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: toErrorMessage(error) },
      { status: toStatus(error) }
    );
  }
}
