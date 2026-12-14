import { ApiError } from "../errors";
import type { ContactMessageInput } from "../types";

export const contactService = {
  /** The backend has no contact endpoint yet, so say so instead of calling it. */
  send: (_input: ContactMessageInput): Promise<never> =>
    Promise.reject(
      new ApiError(501, "The contact form is not available yet. Please email or call us."),
    ),
};
