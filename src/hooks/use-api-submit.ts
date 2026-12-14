import { useCallback, useState } from "react";

import type { SubmitState } from "@/components/site/FormNotice";
import { ApiError, ApiNotConfiguredError, describeApiError } from "@/lib/api";

/**
 * Runs a form's API call and reports what truly happened.
 * Success is set only after the backend answered; with no backend connected
 * the person is told nothing was sent.
 */
export function useApiSubmit() {
  const [state, setState] = useState<SubmitState>({ status: "idle" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const submit = useCallback(async <T,>(call: () => Promise<T>, successMessage: string) => {
    setState({ status: "submitting" });
    setFieldErrors({});
    try {
      const result = await call();
      setState({ status: "success", message: successMessage });
      return result;
    } catch (error) {
      if (error instanceof ApiNotConfiguredError) {
        setState({
          status: "not-connected",
          message:
            "This is a design preview: the StoreHub server is not connected yet, so nothing was sent or saved.",
        });
      } else {
        if (error instanceof ApiError) setFieldErrors(error.fieldErrors);
        setState({ status: "error", message: describeApiError(error) });
      }
      return null;
    }
  }, []);

  return { state, fieldErrors, submit, isSubmitting: state.status === "submitting" };
}
