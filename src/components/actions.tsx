import { Action, ActionPanel, AI, Color, environment, Icon, Keyboard } from "@raycast/api";
import { sortTitles } from "../lib/listing";
import type { Sort } from "../lib/listing";
import { shortcuts } from "../lib/shortcuts";
import type { Note, Tag } from "../lib/types";
import {
  clearNoteSummary,
  copyNote,
  deleteAllNotes,
  deleteNote,
  openNoteExternally,
  summarizeNote,
  toggleNoteTag,
} from "../services/notes";
import { getTintColor } from "../utils/utils";
import CreateEditNoteForm from "./createEditNoteForm";
import CreateEditTagForm from "./createEditTagForm";

/** What the actions need from the list they are shown in. */
export interface ViewControls {
  tags: Tag[];
  sort: Sort;
  onSort: (sort: Sort) => void;
  onToggleInfo: () => void;
}

const sortIcons: Record<Sort, Icon> = {
  created: Icon.Clock,
  updated: Icon.Pencil,
  alphabetical: Icon.Text,
  tags: Icon.Tag,
};

const newNoteAction = (
  <Action.Push
    title="New Note"
    icon={{ source: Icon.PlusSquare, tintColor: getTintColor("green") }}
    target={<CreateEditNoteForm isDraft navigationTitle="Create Note" />}
    shortcut={Keyboard.Shortcut.Common.New}
  />
);

/** The actions of View Notes. Without a note (an empty list) only a new note can be made. */
const Actions = ({ note, tags, sort, onSort, onToggleInfo }: { note?: Note } & ViewControls) => {
  if (!note) {
    return <ActionPanel>{newNoteAction}</ActionPanel>;
  }

  return (
    <ActionPanel>
      <ActionPanel.Section>
        <Action.Push
          title="Edit Note"
          icon={{ source: Icon.Pencil, tintColor: getTintColor("sky") }}
          target={
            <CreateEditNoteForm
              note={note}
              isDraft={note.is_draft}
              navigationTitle={note.is_draft ? "Create Note" : "Edit Note"}
            />
          }
          shortcut={Keyboard.Shortcut.Common.Edit}
        />
        <Action
          title="Copy Note"
          icon={{ source: Icon.CopyClipboard, tintColor: getTintColor("turquoise") }}
          shortcut={Keyboard.Shortcut.Common.Copy}
          onAction={() => copyNote(note)}
        />
        <Action
          title="Open Note Externally"
          icon={{ source: Icon.Folder, tintColor: getTintColor("turquoise") }}
          shortcut={Keyboard.Shortcut.Common.Open}
          onAction={() => openNoteExternally(note)}
        />
        {newNoteAction}
        <Action
          title="Delete Note"
          icon={{ source: Icon.Trash, tintColor: getTintColor("red") }}
          shortcut={Keyboard.Shortcut.Common.Remove}
          onAction={() => deleteNote(note)}
        />
        <Action
          title="Delete All Notes"
          icon={{ source: Icon.Trash, tintColor: getTintColor("red") }}
          shortcut={Keyboard.Shortcut.Common.RemoveAll}
          onAction={deleteAllNotes}
        />
      </ActionPanel.Section>
      {environment.canAccess(AI) && (
        <ActionPanel.Section>
          <Action
            title="Summarize with AI"
            icon={{ source: Icon.SpeechBubbleActive, tintColor: getTintColor("sky") }}
            onAction={() => summarizeNote(note)}
            shortcut={shortcuts.summarize}
          />
          <Action
            title="Clear AI Summary"
            icon={{ source: Icon.MinusCircle, tintColor: getTintColor("sky") }}
            onAction={() => clearNoteSummary(note)}
            shortcut={shortcuts.clearSummary}
          />
        </ActionPanel.Section>
      )}
      <ActionPanel.Section>
        {tags.length > 0 ? (
          <ActionPanel.Submenu
            title="Apply / Remove Tag"
            icon={{ source: Icon.Tag, tintColor: getTintColor("turquoise") }}
            shortcut={shortcuts.toggleTag}
          >
            {tags.map((tag, index) => (
              <Action
                key={`${index}:${tag.name}`}
                icon={{ source: "dot.png", tintColor: getTintColor(tag.color) ?? "blue" }}
                title={tag.name}
                onAction={() => toggleNoteTag(note, tag.name)}
              />
            ))}
          </ActionPanel.Submenu>
        ) : undefined}
        <Action.Push
          title="New Tag"
          icon={{ source: Icon.PlusSquare, tintColor: getTintColor("turquoise") }}
          target={<CreateEditTagForm />}
          shortcut={shortcuts.newTag}
        />
      </ActionPanel.Section>
      <ActionPanel.Section>
        <Action
          title="Toggle Info Panel"
          icon={{ source: Icon.AppWindowSidebarRight, tintColor: getTintColor("indigo") }}
          onAction={onToggleInfo}
          shortcut={shortcuts.toggleInfo}
        />
        <ActionPanel.Submenu
          title="Sort"
          icon={{ source: Icon.Filter, tintColor: getTintColor("indigo") }}
          shortcut={Keyboard.Shortcut.Common.Save}
        >
          {(Object.keys(sortTitles) as Sort[]).map((key) => (
            <Action
              key={key}
              icon={{ source: sortIcons[key], tintColor: key === sort ? Color.Green : undefined }}
              title={sortTitles[key]}
              onAction={() => onSort(key)}
            />
          ))}
        </ActionPanel.Submenu>
      </ActionPanel.Section>
    </ActionPanel>
  );
};

export default Actions;
