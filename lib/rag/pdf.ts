import pdfParse from "pdf-parse";
import { AppError } from "./errors";
import type { PdfPage } from "./types";

type TextItem = {
  str?: string;
};

// Pulls plain text out of one PDF page and squashes extra whitespace.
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

// pdf-parse only gives us one big blob of text by default, so we hook into its
// per-page render callback to build a page-by-page array instead.
export async function extractPdfPages(buffer: Buffer): Promise<PdfPage[]> {
  const pageTexts: string[] = [];

  let data;
  try {
    data = await pdfParse(buffer, {
      pagerender: async (pageData) => {
        // pdf-parse swallows any error thrown here and moves on, so this must
        // always push exactly one entry per call or later pages desync from
        // their real page number.
        try {
          const text = await renderPageText(pageData);
          pageTexts.push(text);
          return text;
        } catch {
          pageTexts.push("");
          return "";
        }
      }
    });
  } catch {
    throw new AppError("Could not read this PDF. It may be corrupted or password-protected.", 422);
  }

  const pages = pageTexts
    .map((text, index) => ({
      pageNumber: index + 1,
      text
    }))
    .filter((page) => page.text.trim().length > 0);

  // Fallback: if per-page extraction came up empty but pdf-parse still found
  // some text overall, use that instead of failing outright.
  if (!pages.length && data.text.trim()) {
    pages.push({ pageNumber: 1, text: data.text.trim() });
  }

  if (!pages.length) {
    throw new AppError("No selectable text was found in this PDF.", 422);
  }

  return pages;
}
