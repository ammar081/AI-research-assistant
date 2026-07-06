import { AppError } from "./errors";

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
