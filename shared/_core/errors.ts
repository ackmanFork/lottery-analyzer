/**
 * Base HTTP error class with a status code for route-level error handling.
 */
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const ForbiddenError = (message: string) => new HttpError(403, message);
