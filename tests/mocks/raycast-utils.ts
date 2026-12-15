// Stand-in for what the services use from "@raycast/utils", which, like "@raycast/api", only
// loads inside Raycast. As the real one does, it shows the error as a failure toast under the
// given title; the action to report or copy the error is left out.
import { showToast, Toast } from "./raycast-api";

export const showFailureToast = (error: unknown, options?: { title?: string; message?: string }) =>
  showToast({
    style: Toast.Style.Failure,
    title: options?.title ?? "Something went wrong",
    message: options?.message ?? (error instanceof Error ? error.message : String(error)),
  });
