import { AppError } from "./errors";

// pgvector stores vectors as a text literal like "[0.1,0.2,0.3]".
// This turns a plain number array into that format for SQL queries.
export function toVectorLiteral(vector: number[]) {
  if (!vector.length) {
    throw new AppError("Embedding provider returned an empty vector.", 500);
  }

  const values = vector.map((value) => {
    if (!Number.isFinite(value)) {
      throw new AppError("Embedding provider returned an invalid vector.", 500);
    }

    return Number(value).toFixed(8);
  });

  return `[${values.join(",")}]`;
}
