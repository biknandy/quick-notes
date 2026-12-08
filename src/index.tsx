import NotesList from "./components/notesList";
import StoreGate from "./components/storeGate";

export default function Command() {
  return (
    <StoreGate>
      <NotesList />
    </StoreGate>
  );
}
