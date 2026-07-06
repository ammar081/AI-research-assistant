import type { ChunkInput, PdfPage } from "./types";

function normalizeWhitespace(value: string) {
  return value
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function estimateTokenCount(value: string) {
  return Math.max(1, Math.ceil(value.length / 4));
}

function findBreakPoint(text: string, target: number, lowerBound: number) {
  const punctuationBreak = Math.max(
    text.lastIndexOf(". ", target),
    text.lastIndexOf("? ", target),
    text.lastIndexOf("! ", target),
    text.lastIndexOf("\n", target)
  );

  if (punctuationBreak >= lowerBound) {
    return punctuationBreak + 1;
  }

  const spaceBreak = text.lastIndexOf(" ", target);
  return spaceBreak >= lowerBound ? spaceBreak : target;
}

export function chunkPages(
  pages: PdfPage[],
  chunkSize: number,
  overlap: number
): ChunkInput[] {
  const chunks: ChunkInput[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = normalizeWhitespace(page.text);

    if (!text) {
      continue;
    }

    if (text.length <= chunkSize) {
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
        content: text,
        tokenCount: estimateTokenCount(text)
      });
      continue;
    }

    let start = 0;

    while (start < text.length) {
      const targetEnd = Math.min(start + chunkSize, text.length);
      const lowerBound = start + Math.floor(chunkSize * 0.55);
      const end =
        targetEnd === text.length
          ? targetEnd
          : findBreakPoint(text, targetEnd, lowerBound);
      const content = normalizeWhitespace(text.slice(start, end));

      if (content) {
        chunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          content,
          tokenCount: estimateTokenCount(content)
        });
      }

      if (end >= text.length) {
        break;
      }

      start = Math.max(end - overlap, start + 1);
    }
  }

  return chunks;
}
