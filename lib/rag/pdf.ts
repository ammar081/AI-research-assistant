import pdfParse from "pdf-parse";
import { AppError } from "./errors";
import type { PdfPage } from "./types";

type TextItem = {
  str?: string;
};

async function renderPageText(pageData: {
  getTextContent: () => Promise<{ items: TextItem[] }>;
}) {
  const textContent = await pageData.getTextContent();
  return textContent.items
    .map((item) => item.str || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function extractPdfPages(buffer: Buffer): Promise<PdfPage[]> {
  const pageTexts: string[] = [];

  const data = await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const text = await renderPageText(pageData);
      pageTexts.push(text);
      return text;
    }
  });

  const pages = pageTexts
    .map((text, index) => ({
      pageNumber: index + 1,
      text
    }))
    .filter((page) => page.text.trim().length > 0);

  if (!pages.length && data.text.trim()) {
    pages.push({ pageNumber: 1, text: data.text });
  }

  if (!pages.length) {
    throw new AppError("No selectable text was found in this PDF.", 422);
  }

  return pages;
}
