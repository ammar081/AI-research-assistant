// A custom error type so we can attach an HTTP status code to any error we throw.
export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// Turns any thrown error into a safe message we can show the user.
export function toErrorMessage(error: unknown) {
  if (error instanceof AppError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  // Something weird got thrown that isn't even an Error - don't leak it.
  return "Something went wrong.";
}

// Picks the right HTTP status for the response. Defaults to 500 for anything unexpected.
export function toStatus(error: unknown) {
  return error instanceof AppError ? error.status : 500;
}
