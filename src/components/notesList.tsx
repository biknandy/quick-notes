import { Icon, List } from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { format } from "date-fns";
import { useMemo, useState } from "react";
import { useStore } from "../hooks/useStore";
import { filterNotes, groupNotes, sortNotes, sortTitles } from "../lib/listing";
import type { Sort } from "../lib/listing";
import type { Note } from "../lib/types";
import { countWords } from "../lib/words";
import { getIcon, getTintColor, isMacOS } from "../utils/utils";
import Actions from "./actions";
import type { ViewControls } from "./actions";

const DATE_FORMAT = "MMMM d, yyyy '@' HH:mm";

// Counting words means rendering the note's Markdown, so it is done once per version of a note
const wordCounts = new WeakMap<Note, number>();
const wordCount = (note: Note): number => {
  let count = wordCounts.get(note);
  if (count === undefined) {
    try {
      count = countWords(note.body);
    } catch {
      count = 0;
    }
    wordCounts.set(note, count);
  }
  return count;
};

const detailMarkdown = (note: Note): string =>
  note.summary
    ? `
### AI Summary

${note.summary}

---

${note.body}
`
    : note.body;

const NoteItem = ({
  id,
  note,
  tagColors,
  showInfo,
  controls,
}: {
  id: string;
  note: Note;
  tagColors: Map<string, string>;
  showInfo: boolean;
  controls: ViewControls;
}) => (
  <List.Item
    id={id}
    title={note.title}
    icon={getIcon(note.icon)}
    detail={
      <List.Item.Detail
        markdown={detailMarkdown(note)}
        metadata={
          showInfo ? (
            <List.Item.Detail.Metadata>
              {note.tags.length > 0 && (
                <List.Item.Detail.Metadata.TagList title="Tags">
                  {note.tags.map((tag, index) => (
                    <List.Item.Detail.Metadata.TagList.Item
                      key={`${index}:${tag}`}
                      text={tag}
                      color={getTintColor(tagColors.get(tag))}
                    />
                  ))}
                </List.Item.Detail.Metadata.TagList>
              )}
              <List.Item.Detail.Metadata.Label title="Word Count" text={`${wordCount(note)}`} />
              <List.Item.Detail.Metadata.Label
                title="Created At"
                text={format(new Date(note.createdAt), DATE_FORMAT)}
              />
              <List.Item.Detail.Metadata.Label
                title="Updated At"
                text={format(new Date(note.updatedAt), DATE_FORMAT)}
              />
            </List.Item.Detail.Metadata>
          ) : undefined
        }
      />
    }
    actions={<Actions note={note} {...controls} />}
    accessories={[
      {
        date: new Date(note.updatedAt),
        tooltip: `Last updated ${format(new Date(note.updatedAt), DATE_FORMAT)}`,
      },
    ]}
  />
);

export default function NotesList({ sText, sTag }: { sText?: string; sTag?: string }) {
  const { notes, tags } = useStore();
  const [menu, setMenu] = useCachedState("menu", false);
  const [storedSort, setSort] = useCachedState<Sort>("sort", "updated");
  const sort: Sort = storedSort in sortTitles ? storedSort : "updated";

  const [searchText, setSearchText] = useState(sText ?? "");
  const [searchTag, setSearchTag] = useState(sTag ?? "");

  // What is listed follows from the notes, the search, the tag and the sort order
  const sections = useMemo(() => {
    const listed = new Set<string>();
    return groupNotes(sortNotes(filterNotes(notes, searchText, searchTag), sort), tags, sort).map((section) => ({
      ...section,
      // A note is listed once per tag when sorting by tags; every row still needs an id of its own
      rows: section.notes.map((note) => {
        const id = listed.has(note.id) ? `${section.key}:${note.id}` : note.id;
        listed.add(note.id);
        return { id, note };
      }),
    }));
  }, [notes, tags, searchText, searchTag, sort]);

  const tagColors = useMemo(() => new Map(tags.map((tag) => [tag.name, tag.color])), [tags]);

  const controls: ViewControls = {
    tags,
    sort,
    onSort: setSort,
    onToggleInfo: () => setMenu((shown) => !shown),
  };

  return (
    <List
      searchBarPlaceholder="Search for a Note"
      filtering={false}
      isShowingDetail={notes.length > 0}
      onSearchTextChange={setSearchText}
      searchText={searchText}
      searchBarAccessory={
        tags.length > 0 ? (
          <List.Dropdown onChange={setSearchTag} storeValue={false} value={searchTag} placeholder="Tags" tooltip="Tags">
            <List.Dropdown.Item title="All Notes" value="" icon={Icon.BulletPoints} />
            {tags.map((tag, index) => (
              <List.Dropdown.Item
                key={`${index}:${tag.name}`}
                title={tag.name}
                value={tag.name}
                icon={{ source: "dot.png", tintColor: getTintColor(tag.color) }}
              />
            ))}
          </List.Dropdown>
        ) : undefined
      }
    >
      {sections.length === 0 ? (
        notes.length === 0 ? (
          <List.EmptyView
            title={`${isMacOS ? "⌘ + N" : "Ctrl + N"} to create a new note`}
            actions={<Actions {...controls} />}
          />
        ) : (
          <List.EmptyView
            title="No Matching Notes"
            description="Try another search or another tag"
            actions={<Actions {...controls} />}
          />
        )
      ) : (
        sections.map((section) => (
          <List.Section key={section.key} title={section.title} subtitle={section.subtitle}>
            {section.rows.map(({ id, note }) => (
              <NoteItem key={id} id={id} note={note} tagColors={tagColors} showInfo={menu} controls={controls} />
            ))}
          </List.Section>
        ))
      )}
    </List>
  );
}
