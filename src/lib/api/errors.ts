/** Thrown when no Laravel API address is configured, so nothing was sent. */
export class ApiNotConfiguredError extends Error {
  constructor() {
    super("The StoreHub API is not connected yet. Nothing was sent or saved.");
    this.name = "ApiNotConfiguredError";
  }
}

/** Thrown when the request could not reach the API at all. */
export class ApiNetworkError extends Error {
  constructor() {
    super("We could not reach the StoreHub server. Check your connection and try again.");
    this.name = "ApiNetworkError";
  }
}

/** A non-2xx answer from the Laravel API. `fieldErrors` mirrors Laravel's 422 `errors` bag. */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** One plain sentence a person can read, for any failure of an API call. */
export function describeApiError(error: unknown): string {
  if (
    error instanceof ApiNotConfiguredError ||
    error instanceof ApiNetworkError ||
    error instanceof ApiError
  ) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
