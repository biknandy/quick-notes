import type { ReactNode } from "react";
import { useStore } from "../hooks/useStore";
import Recovery from "./recovery";

/**
 * Wraps a command's screen: while the notes file cannot be read, a screen that helps to
 * get the notes back is shown in its place, so that nothing can be saved over them.
 */
export default function StoreGate({ children }: { children: ReactNode }) {
  const store = useStore();
  return store.status === "unreadable" ? <Recovery reason={store.reason} /> : <>{children}</>;
}
