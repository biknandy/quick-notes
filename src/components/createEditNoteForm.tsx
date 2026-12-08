import { Action, ActionPanel, Form, Icon, Keyboard, useNavigation } from "@raycast/api";
import { useForm } from "@raycast/utils";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useStore } from "../hooks/useStore";
import { DEFAULT_ICON, MAX_TITLE_LENGTH, valuesOf } from "../lib/edits";
import type { NoteValues } from "../lib/edits";
import type { Note } from "../lib/types";
import { openNoteForm } from "../services/notes";
import { getTintColor } from "../utils/utils";
import CreateEditTagForm from "./createEditTagForm";

type NoteForm = { title: string; icon: string; note: string; tags: string[] };

const toValues = (form: NoteForm): NoteValues => ({
  title: form.title ?? "",
  icon: form.icon ?? DEFAULT_ICON,
  body: form.note ?? "",
  tags: form.tags ?? [],
});

// There are hundreds of icons; the list is built once, not on every keystroke
let iconItems: ReactNode[] | undefined;
const getIconItems = (): ReactNode[] =>
  (iconItems ??= Object.keys(Icon).map((name) => (
    <Form.Dropdown.Item key={name} value={name} title={name} icon={Icon[name as keyof typeof Icon]} />
  )));

export default function CreateEditNoteForm({
  note,
  title,
  body,
  isDraft = false,
  navigationTitle,
}: {
  /** The note to edit. Left out for a new note. */
  note?: Note;
  /** What a new note starts with. */
  title?: string;
  body?: string;
  /** Whether a new note that is closed without being saved is kept as a draft. */
  isDraft?: boolean;
  /** Set when the form is pushed on top of another view; a command's own form has the command's name. */
  navigationTitle?: string;
}) {
  const { notes, tags } = useStore();
  const { pop } = useNavigation();

  // What the form started with. It must not follow the note while the form is open.
  const initial = useMemo<NoteValues>(
    () => (note ? valuesOf(note) : { title: title ?? "", icon: DEFAULT_ICON, body: body ?? "", tags: [] }),
    [],
  );
  // Saving and closing: what closing has to keep depends on what was saved before
  const [form] = useState(() => openNoteForm(note, initial));
  // What the form holds, for when it is saved and for when it is closed
  const held = useRef({ values: initial, isDraft });
  // Save Note closes the form once. Pressed twice, it must not close the screen below as well.
  const closed = useRef(false);

  const { handleSubmit, itemProps, values, setValidationError } = useForm<NoteForm>({
    async onSubmit(submitted) {
      const outcome = await form.save(toValues(submitted), {
        shown: held.current.values,
        // The form goes as soon as the note is saved, not once the folder has followed:
        // nothing typed or pressed while waiting can then land on a form that is on its way out
        onSaved: () => {
          if (!closed.current) {
            closed.current = true;
            pop();
          }
        },
      });
      if (outcome === "title-taken") {
        setValidationError("title", "Title must be unique");
      }
    },
    initialValues: { title: initial.title, icon: initial.icon, note: initial.body, tags: initial.tags },
    validation: {
      title: (value) => {
        if (!value) {
          return "Title is required";
        } else if (value.length > MAX_TITLE_LENGTH) {
          return "Title < 100 chars";
        } else if (notes.some((other) => other.title === value && other.id !== form.note?.id)) {
          return "Title must be unique";
        }
      },
    },
  });

  // Closing the form without saving keeps what was typed: a new note as a draft, an
  // existing one with its changes. The latest values are kept in a ref for that moment.
  //
  // Both are layout effects, which run as part of the change on screen and not some time
  // after it. When the whole command is closed (Esc on Create Note, or Raycast unloading a
  // command whose window was hidden), Raycast ends the extension as soon as the screen is
  // taken down, and anything that runs later never does. And what is held must be what is
  // on screen at the moment Save Note is pressed, not what was there one change before.
  useLayoutEffect(() => {
    held.current = { values: toValues(values), isDraft };
  }, [values, isDraft]);
  useLayoutEffect(() => {
    return () => form.close(held.current.values, held.current.isDraft);
  }, []);

  // A value the pickers have no item for would be dropped by them, and saved that way
  const hasKnownIcon = initial.icon in Icon;
  const knownTags = new Set(tags.map((tag) => tag.name));
  const otherTags = [...new Set([...initial.tags, ...(values.tags ?? [])])].filter((name) => !knownTags.has(name));

  return (
    <Form
      navigationTitle={navigationTitle}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save Note"
            icon={{ source: Icon.SaveDocument, tintColor: getTintColor("green") }}
            onSubmit={handleSubmit}
          />
          <Action.Push
            title="Create Tag"
            icon={{ source: Icon.Tag, tintColor: getTintColor("turquoise") }}
            target={<CreateEditTagForm />}
            shortcut={Keyboard.Shortcut.Common.New}
          />
        </ActionPanel>
      }
    >
      <Form.TextField title="Title" placeholder="Note Title" {...itemProps.title} />
      <Form.Dropdown title="Icon" info="Icon shown next to the note" {...itemProps.icon}>
        {getIconItems()}
        {!hasKnownIcon && <Form.Dropdown.Item key={initial.icon} value={initial.icon} title={initial.icon} />}
      </Form.Dropdown>
      <Form.TextArea title="Note" placeholder="Enter Markdown" enableMarkdown {...itemProps.note} />
      <Form.TagPicker title="Tags" {...itemProps.tags}>
        {tags.map((tag, index) => (
          <Form.TagPicker.Item
            key={`${index}:${tag.name}`}
            value={tag.name}
            title={tag.name}
            icon={{ source: "dot.png", tintColor: getTintColor(tag.color) }}
          />
        ))}
        {otherTags.map((name) => (
          <Form.TagPicker.Item key={`other:${name}`} value={name} title={name} />
        ))}
      </Form.TagPicker>
    </Form>
  );
}
