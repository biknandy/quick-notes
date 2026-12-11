import type { ReactNode } from "react";
import { useStore } from "../hooks/useStore";
import Recovery from "./recovery";

/** While the notes cannot be read, shows Recovery in place of a command's screen, so nothing is saved over them. */
export default function StoreGate({ children }: { children: ReactNode }) {
  const store = useStore();
  return store.status === "unreadable" ? <Recovery reason={store.reason} /> : <>{children}</>;
}
