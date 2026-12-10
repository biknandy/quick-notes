// What the Quick Notes widget shows: the first lines of a note, which notes, and each card.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { format } from "date-fns";
import { DATE_FORMAT, sortNotes } from "../src/lib/listing";
import type { Note, Tag } from "../src/lib/types";
import { firstLines, LAYOUTS, SHOWS, WIDGET_NOTES, widgetCard, widgetNotes } from "../src/lib/widget";

const note = (title: string, extra: Partial<Note> = {}): Note => ({
  id: `id-${title}`,
  title,
  body: "",
  tags: [],
  is_draft: false,
  createdAt: "2026-05-07T17:00:00.000Z",
  updatedAt: "2026-05-08T01:02:03.000Z",
  ...extra,
});

// Notes updated on consecutive days, the last one most recently
const dated = (titles: string[], extra: (index: number) => Partial<Note> = () => ({})): Note[] =>
  titles.map((title, index) =>
    note(title, { updatedAt: `2026-06-${String(index + 1).padStart(2, "0")}T12:00:00.000Z`, ...extra(index) }),
  );

const titles = (notes: Note[]): string[] => notes.map((item) => item.title);

describe("the first lines of a note", () => {
  test("lines are set apart with a dot, as one line of text", () => {
    assert.equal(firstLines("Milk\nEggs\nBread"), "Milk · Eggs · Bread");
    assert.equal(firstLines("Milk\n\n\nEggs\n\nBread\n"), "Milk · Eggs · Bread");
    assert.equal(firstLines("Milk\r\nEggs\rBread"), "Milk · Eggs · Bread");
    assert.equal(firstLines("  One   line \t with   gaps  "), "One line with gaps");
  });

  test("a line that ends in punctuation already stands apart", () => {
    assert.equal(firstLines("Decisions:\nShip v2\nHire a PM."), "Decisions: Ship v2 · Hire a PM.");
    assert.equal(firstLines("Done!\nReally?\nYes, and\nmore…\nend"), "Done! Really? Yes, and · more… end");
    assert.equal(firstLines("買い物。\n牛乳\n卵"), "買い物。 牛乳 · 卵");
  });

  test("a note without text has none", () => {
    assert.equal(firstLines(""), "");
    assert.equal(firstLines("  \n\n \t \n"), "");
    assert.equal(firstLines("---\n\n***\n"), "");
  });

  test("Markdown syntax is left out, and the text reads as it does once rendered", () => {
    assert.equal(
      firstLines("## Plan for *today*\n\nSome **bold**, _italic_ and ~~struck~~ text"),
      "Plan for today · Some bold, italic and struck text",
    );
    assert.equal(
      firstLines("Run `npm test` before a [pull request](https://example.com/pr)"),
      "Run npm test before a pull request",
    );
    assert.equal(firstLines("![A red bicycle](bike.png)\nBought in May"), "A red bicycle · Bought in May");
    assert.equal(
      firstLines("<https://example.com>\n[](https://example.com/empty)"),
      "https://example.com · https://example.com/empty",
    );
    assert.equal(firstLines("> Quoted **words**\n> on two lines"), "Quoted words · on two lines");
    assert.equal(
      firstLines("snake_case_name stays, and so does 2 * 3 and \\*this\\*"),
      "snake_case_name stays, and so does 2 * 3 and *this*",
    );
    assert.equal(firstLines("Above\n\n---\n\nBelow"), "Above · Below");
    assert.equal(firstLines("See [the docs][docs]\n\n[docs]: https://example.com/docs"), "See the docs");
  });

  test("character references read as the characters they stand for", () => {
    assert.equal(
      firstLines("Tom &amp; Jerry &lt;3 &quot;cheese&quot; &#39;now&#39; &#x2713;&nbsp;done"),
      "Tom & Jerry <3 \"cheese\" 'now' ✓ done",
    );
    assert.equal(firstLines("AT&T, R&D; and &unknown; stay"), "AT&T, R&D; and &unknown; stay");
    assert.equal(firstLines("`&amp;` in code stays"), "&amp; in code stays");
  });

  // The same with every version of the Markdown parser: newer ones read numbered
  // references themselves, older ones leave them to this code
  test("a numbered reference that is no character reads as the replacement character", () => {
    assert.equal(firstLines("Not characters: &#0; &#xD800; &#x110000;"), "Not characters: \uFFFD \uFFFD \uFFFD");
    assert.equal(firstLines("Too long to be one: &#12345678;"), "Too long to be one: &#12345678;");
    assert.equal(firstLines("AT&T &#38; R&D &#38;lt; &#x26;amp;"), "AT&T & R&D &lt; &amp;");
  });

  test("a bullet says nothing, a number says which step, a checkbox says whether it is done", () => {
    assert.equal(firstLines("- Milk\n- Eggs\n* Bread\n+ Jam"), "Milk · Eggs · Bread · Jam");
    assert.equal(firstLines("1. Preheat the oven\n2. Mix\n3. Bake"), "1. Preheat the oven · 2. Mix · 3. Bake");
    assert.equal(firstLines("7. Seventh\n8. Eighth"), "7. Seventh · 8. Eighth");
    assert.equal(
      firstLines("- [ ] Call the bank\n- [x] Pay rent\n- [X] Water plants"),
      "☐ Call the bank · ☑ Pay rent · ☑ Water plants",
    );
    assert.equal(firstLines("Today:\n- [ ] One\n- plain"), "Today: ☐ One · plain");
  });

  test("items inside items follow the item they belong to", () => {
    assert.equal(firstLines("- Fruit\n  - Apples\n  - Pears\n- Bread"), "Fruit · Apples · Pears · Bread");
    assert.equal(firstLines("1. Shop\n   - [ ] Milk\n2. Cook"), "1. Shop · ☐ Milk · 2. Cook");
    assert.equal(
      firstLines("- First\n\n  Second paragraph of the item\n\n- Next"),
      "First · Second paragraph of the item · Next",
    );
  });

  test("code is shown without its fence, and a table row by row", () => {
    assert.equal(firstLines("```js\nconst a = 1;\nreturn a;\n```\nafter"), "const a = 1; return a; after");
    assert.equal(firstLines("    indented code\n"), "indented code");
    assert.equal(
      firstLines("| Name | Qty |\n| --- | --- |\n| Milk | 2 |\n| Eggs |  |"),
      "Name | Qty · Milk | 2 · Eggs",
    );
  });

  test("HTML is read without its tags, and a comment not at all", () => {
    assert.equal(
      firstLines("<!-- a reminder to myself -->\n<div>Shown</div>\n\nLine<br>break and <b>bold</b>"),
      "Shown · Line · break and bold",
    );
    assert.equal(firstLines("<details><summary>More</summary>\nHidden</details>"), "More · Hidden");
  });

  test("a first line that only repeats the title is left out", () => {
    assert.equal(firstLines("# Groceries\n\n- Milk\n- Eggs", "Groceries"), "Milk · Eggs");
    assert.equal(firstLines("##  groceries  \nMilk", " Groceries "), "Milk");
    assert.equal(firstLines("Groceries\nMilk", "Groceries"), "Milk");
    assert.equal(firstLines("# Groceries", "Groceries"), "");
  });

  test("only the first line is compared with the title, and only when there is a title", () => {
    assert.equal(firstLines("Milk\nGroceries\nEggs", "Groceries"), "Milk · Groceries · Eggs");
    assert.equal(firstLines("# Groceries for the week\nMilk", "Groceries"), "Groceries for the week · Milk");
    assert.equal(firstLines("1. Groceries\n2. Laundry", "Groceries"), "1. Groceries · 2. Laundry");
    assert.equal(firstLines("\n\nMilk", ""), "Milk");
  });

  test("a few lines are enough, however long the note", () => {
    const many = Array.from({ length: 40 }, (_, index) => `L${index + 1}`).join("\n");
    assert.equal(firstLines(many), "L1 · L2 · L3 · L4 · L5 · L6 · L7 · L8");
    const list = Array.from({ length: 40 }, (_, index) => `- item ${index + 1}`).join("\n");
    assert.equal(firstLines(list, "", 1000), "item 1 · item 2 · item 3 · item 4 · item 5 · item 6 · item 7 · item 8");
  });

  test("long text is cut at a word and says so", () => {
    const text =
      "The quick brown fox jumps over the lazy dog and keeps running through the forest until the evening comes";
    assert.equal(firstLines(text, "", 40), "The quick brown fox jumps over the lazy…");
    assert.equal(firstLines(text, "", 43), "The quick brown fox jumps over the lazy dog…");
    assert.equal(firstLines("Milk, eggs, bread. And more of everything", "", 20), "Milk, eggs, bread…");
    assert.equal(firstLines("short", "", 40), "short");
    // By default there is room for a sentence or two
    const cut = firstLines(`${text}. ${text}. ${text}.`);
    assert.ok(cut.length <= 161, `${cut.length}`);
    assert.ok(cut.endsWith("…"));
  });

  test("a word with no space in it is cut where the room ends, never through an emoji", () => {
    assert.equal(firstLines("a".repeat(50), "", 10), `${"a".repeat(10)}…`);
    const cut = firstLines("😀".repeat(30), "", 11);
    assert.equal(cut, `${"😀".repeat(5)}…`);
  });

  test("a very long note is read from its start only", () => {
    const body = `First line\nSecond line\n${"filler text that goes on and on\n".repeat(50_000)}`;
    assert.equal(firstLines(body, "", 30), "First line · Second line…");
    // Without a line break to stop at, the start is still enough
    assert.equal(firstLines("word ".repeat(100_000), "", 14), "word word word…");
  });
});

describe("which notes the widget shows", () => {
  const all = dated(["Oldest", "Pinned old", "Middle", "Pinned new", "Draft", "Newest"], (index) => ({
    pinned: index === 1 || index === 3 ? true : undefined,
    is_draft: index === 4,
  }));

  test("pinned notes come first, then the others, each the most recently updated first", () => {
    assert.deepEqual(titles(widgetNotes(all, "pinned-then-recent")), [
      "Pinned new",
      "Pinned old",
      "Newest",
      "Draft",
      "Middle",
      "Oldest",
    ]);
  });

  test("pinned notes only", () => {
    assert.deepEqual(titles(widgetNotes(all, "pinned")), ["Pinned new", "Pinned old"]);
    assert.deepEqual(widgetNotes(dated(["A", "B"]), "pinned"), []);
  });

  test("the most recent notes, pinned or not, in the order View Notes sorts by Updated At", () => {
    assert.deepEqual(titles(widgetNotes(all, "recent")), [
      "Newest",
      "Draft",
      "Pinned new",
      "Middle",
      "Pinned old",
      "Oldest",
    ]);
    assert.deepEqual(widgetNotes(all, "recent"), sortNotes(all, "updated"));
  });

  test("notes updated at the same moment keep the order they are stored in", () => {
    const same = [note("B"), note("A"), note("C")];
    assert.deepEqual(titles(widgetNotes(same, "recent")), ["B", "A", "C"]);
  });

  test("no more than a card can show, and the given notes are left as they were", () => {
    const many = dated(Array.from({ length: 30 }, (_, index) => `Note ${index + 1}`));
    const before = titles(many);
    assert.equal(WIDGET_NOTES, 12);
    for (const show of SHOWS) {
      assert.equal(widgetNotes(many, show).length, show === "pinned" ? 0 : 12, show);
    }
    assert.deepEqual(titles(widgetNotes(many, "recent")).slice(0, 3), ["Note 30", "Note 29", "Note 28"]);
    assert.deepEqual(titles(widgetNotes(many, "recent", 2)), ["Note 30", "Note 29"]);
    assert.deepEqual(titles(many), before);

    const allPinned = many.map((item) => ({ ...item, pinned: true }));
    assert.equal(widgetNotes(allPinned, "pinned").length, 12);
    assert.equal(widgetNotes(allPinned, "pinned-then-recent").length, 12);
  });
});

describe("the card of the widget", () => {
  const tags: Tag[] = [
    { name: "home", color: "green" },
    { name: "work", color: "blue" },
  ];
  const groceries = note("Groceries", {
    body: "# Groceries\n\n- Milk\n- [ ] Eggs",
    tags: ["home"],
    icon: "Cart",
    pinned: true,
    updatedAt: "2026-06-03T12:00:00.000Z",
  });
  const standup = note("Standup", {
    body: "Talked about the **release**",
    tags: ["imported", "work", "home"],
    updatedAt: "2026-06-02T12:00:00.000Z",
  });
  const empty = note("Ideas", { is_draft: true, updatedAt: "2026-06-01T12:00:00.000Z" });
  const store = { status: "ok" as const, notes: [empty, standup, groceries], tags };
  const updated = (item: Note) => `Last updated ${format(new Date(item.updatedAt), DATE_FORMAT)}`;

  test("as cards, the first lines stand out below the note's title; without text the title does", () => {
    const card = widgetCard(store);
    assert.equal(card.layout, "cards");
    assert.deepEqual(
      card.items.map(({ id, title, subtitle }) => ({ id, title, subtitle })),
      [
        { id: "id-Groceries", title: "Milk · ☐ Eggs", subtitle: "Groceries" },
        { id: "id-Standup", title: "Talked about the release", subtitle: "Standup" },
        { id: "id-Ideas", title: "Ideas", subtitle: undefined },
      ],
    );
  });

  test("as a list, the title stands out and the first lines follow it", () => {
    const card = widgetCard(store, { layout: "list" });
    assert.equal(card.layout, "list");
    assert.deepEqual(
      card.items.map(({ id, title, subtitle }) => ({ id, title, subtitle })),
      [
        { id: "id-Groceries", title: "Groceries", subtitle: "Milk · ☐ Eggs" },
        { id: "id-Standup", title: "Standup", subtitle: "Talked about the release" },
        { id: "id-Ideas", title: "Ideas", subtitle: undefined },
      ],
    );
  });

  test("a note has its own icon, in the color of its first tag that is in the tag list", () => {
    const card = widgetCard(store);
    assert.deepEqual(
      card.items.map(({ icon, color }) => ({ icon, color })),
      [
        { icon: "Cart", color: "green" },
        // "imported" is on the note but not in the tag list, so the next tag counts
        { icon: "Document", color: "blue" },
        { icon: "Document", color: undefined },
      ],
    );
    assert.equal(widgetCard({ ...store, notes: [note("Blank icon", { icon: "" })] }).items[0].icon, "Document");
  });

  test("hovering the icon tells the tags and when the note was last updated", () => {
    const card = widgetCard(store);
    assert.deepEqual(
      card.items.map((item) => item.tooltip),
      [`home · ${updated(groceries)}`, `imported, work, home · ${updated(standup)}`, updated(empty)],
    );
    assert.equal(updated(groceries), "Last updated June 3, 2026 @ 05:00");
    // A date that cannot be read is left out rather than shown wrong
    const undated = note("Undated", { updatedAt: "not a date", tags: ["home"] });
    assert.equal(widgetCard({ ...store, notes: [undated] }).items[0].tooltip, "home");
    assert.equal(widgetCard({ ...store, notes: [{ ...undated, tags: [] }] }).items[0].tooltip, "Undated");
  });

  test("a pinned note and a draft are marked, a pinned one first", () => {
    assert.deepEqual(
      widgetCard(store).items.map((item) => item.marker),
      ["pinned", undefined, "draft"],
    );
    const pinnedDraft = note("Both", { pinned: true, is_draft: true });
    assert.equal(widgetCard({ ...store, notes: [pinnedDraft] }).items[0].marker, "pinned");
  });

  test("where only pinned notes are shown, none is marked as pinned", () => {
    const pinnedDraft = note("Both", { pinned: true, is_draft: true, updatedAt: "2026-06-04T12:00:00.000Z" });
    const card = widgetCard({ ...store, notes: [...store.notes, pinnedDraft] }, { show: "pinned" });
    assert.deepEqual(
      card.items.map(({ id, marker }) => ({ id, marker })),
      [
        { id: "id-Both", marker: "draft" },
        { id: "id-Groceries", marker: undefined },
      ],
    );
  });

  test("each note's whole text is there for copying, Markdown and all", () => {
    assert.deepEqual(
      widgetCard(store).items.map((item) => item.body),
      [groceries.body, standup.body, ""],
    );
  });

  test("every note is on the card once, under its own id", () => {
    const many = dated(Array.from({ length: 30 }, (_, index) => `Note ${index + 1}`));
    for (const show of SHOWS) {
      for (const layout of LAYOUTS) {
        const ids = widgetCard({ ...store, notes: many }, { show, layout }).items.map((item) => item.id);
        assert.equal(new Set(ids).size, ids.length, `${show} ${layout}`);
        assert.ok(ids.length <= WIDGET_NOTES, `${show} ${layout}`);
        assert.ok(ids.every((id) => many.some((item) => item.id === id)));
      }
    }
  });

  test("a note without a title still has a line to show", () => {
    const untitled = note("", { body: "Some text" });
    assert.deepEqual(
      [
        widgetCard({ ...store, notes: [untitled] }),
        widgetCard({ ...store, notes: [untitled] }, { layout: "list" }),
      ].map((card) => ({ title: card.items[0].title, subtitle: card.items[0].subtitle })),
      [
        { title: "Some text", subtitle: "Untitled note" },
        { title: "Untitled note", subtitle: "Some text" },
      ],
    );
    assert.equal(widgetCard({ ...store, notes: [note("  ")] }).items[0].title, "Untitled note");
  });

  test("a setting that is missing or unknown counts as the first choice", () => {
    const first = widgetCard(store);
    for (const settings of [
      {},
      { show: undefined, layout: undefined },
      { show: "", layout: "" },
      { show: "everything", layout: 3 },
    ]) {
      assert.deepEqual(widgetCard(store, settings), first);
    }
    assert.deepEqual(SHOWS[0], "pinned-then-recent");
    assert.deepEqual(LAYOUTS[0], "cards");
    assert.deepEqual(
      widgetCard(store, { show: "recent" }).items.map((item) => item.id),
      ["id-Groceries", "id-Standup", "id-Ideas"],
    );
  });

  test("with notes to show, Enter on the card opens View Notes; creating a note comes second", () => {
    assert.deepEqual(widgetCard(store).actions, ["view", "create"]);
  });

  test("without any notes the card says so, and Enter creates the first one", () => {
    for (const show of SHOWS) {
      const card = widgetCard({ status: "ok", notes: [], tags }, { show });
      assert.deepEqual(card.items, []);
      assert.deepEqual(card.empty, { title: "No notes yet", subtitle: "Create your first note" });
      assert.deepEqual(card.actions, ["create", "view"]);
    }
  });

  test("with notes but none pinned, a card for pinned notes says how to get one there", () => {
    const card = widgetCard({ ...store, notes: [standup, empty] }, { show: "pinned" });
    assert.deepEqual(card.items, []);
    assert.deepEqual(card.empty, { title: "No pinned notes", subtitle: "Pin one in View Notes" });
    assert.deepEqual(card.actions, ["view", "create"]);
  });

  test("while the notes file cannot be read, the card shows no notes and only leads to View Notes", () => {
    for (const settings of [{}, { show: "pinned", layout: "list" }]) {
      const card = widgetCard({ status: "unreadable", notes: [], tags }, settings);
      assert.deepEqual(card.items, []);
      assert.deepEqual(card.empty, { title: "Notes can't be read", subtitle: "Open View Notes to fix it" });
      assert.deepEqual(card.actions, ["view"]);
    }
  });

  // About as much as one line of the narrowest card holds, going by Raycast's own cards
  test("what a card without notes says fits on the narrowest card", () => {
    const cards = [
      widgetCard({ status: "ok", notes: [], tags }),
      widgetCard({ ...store, notes: [standup, empty] }, { show: "pinned" }),
      widgetCard({ status: "unreadable", notes: [], tags }),
    ];
    for (const card of cards) {
      for (const line of [card.empty.title, card.empty.subtitle]) {
        assert.ok(line.length > 0 && line.length <= 26, line);
      }
    }
  });

  test("working out a card changes nothing about the notes or the tags", () => {
    const before = JSON.stringify(store);
    widgetCard(store);
    widgetCard(store, { show: "pinned", layout: "list" });
    assert.equal(JSON.stringify(store), before);
  });
});

describe("the widget in the manifest", () => {
  const root = process.cwd();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const widgets: {
    name: string;
    title: string;
    description: string;
    preferences?: { name: string; type: string; default?: string; data?: { title: string; value: string }[] }[];
  }[] = manifest.widgets;
  const source = fs.readFileSync(path.join(root, "src", "widgets", "notes.tsx"), "utf8");

  test("every widget has its file, and every file in src/widgets is a widget", () => {
    assert.deepEqual(
      fs.readdirSync(path.join(root, "src", "widgets")).sort(),
      widgets.map((widget) => `${widget.name}.tsx`).sort(),
    );
    assert.deepEqual(
      widgets.map((widget) => widget.name),
      ["notes"],
    );
    for (const widget of widgets) {
      assert.ok(widget.title && widget.description, widget.name);
    }
  });

  // What Raycast's manifest schema asks of a widget, so an entry it would turn down fails
  // here as well, where its own lint cannot be run
  test("its entry follows the rules Raycast has for a widget", () => {
    const known = ["name", "title", "description", "icon", "interval", "preferences"];
    for (const widget of manifest.widgets as Record<string, string>[]) {
      assert.deepEqual(
        Object.keys(widget).filter((key) => !known.includes(key)),
        [],
      );
      assert.match(widget.name, /^[a-z0-9-~][a-zA-Z0-9-._~]*$/);
      assert.ok(widget.name.length >= 2 && widget.name.length <= 255, "name");
      assert.match(widget.title, /^[^\s]+(?: [^\s]+)*$/);
      assert.ok(widget.title.length >= 2 && widget.title.length <= 255, "title");
      assert.match(widget.description, /^[^\s]+(\s+[^\s]+)*$/);
      assert.ok(widget.description.length >= 12 && widget.description.length <= 2048, "description");
      if (widget.interval !== undefined) {
        assert.match(widget.interval, /^(\d+)(s|m|h|d)$/);
      }
    }
    assert.equal(new Set(widgets.map((widget) => widget.name)).size, widgets.length);
  });

  test("the choices of its settings are the ones the code knows, the first being the default", () => {
    const [widget] = widgets;
    const setting = (name: string) => widget.preferences?.find((preference) => preference.name === name);
    for (const [name, known] of [
      ["show", SHOWS],
      ["layout", LAYOUTS],
    ] as const) {
      const preference = setting(name);
      assert.equal(preference?.type, "dropdown", name);
      assert.deepEqual(
        preference?.data?.map((choice) => choice.value),
        [...known],
        name,
      );
      assert.equal(preference?.default, known[0], name);
      assert.ok(source.includes(`${name}?: string`), `the widget reads the "${name}" setting`);
    }
    assert.deepEqual(
      widget.preferences?.map((preference) => preference.name),
      ["show", "layout"],
    );
  });

  test("its settings do not take the place of a setting of the extension", () => {
    const shared = new Set(manifest.preferences.map((preference: { name: string }) => preference.name));
    for (const widget of widgets) {
      for (const preference of widget.preferences ?? []) {
        assert.ok(!shared.has(preference.name), preference.name);
      }
    }
  });

  test("the commands it opens are commands of the extension", () => {
    const commands = new Set(manifest.commands.map((command: { name: string }) => command.name));
    const launched = [...source.matchAll(/launchCommand\(\{\s*name:\s*"([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual([...new Set(launched)].sort(), ["create", "index"]);
    for (const name of launched) {
      assert.ok(commands.has(name), name);
    }
  });

  test("it only reads: nothing in it saves, deletes or shows a message on its own", () => {
    for (const forbidden of [
      "change(",
      "syncNow",
      "catchUp",
      "showToast",
      "showHUD",
      "confirmAlert",
      "Action.Push",
      "SubmitForm",
    ]) {
      assert.ok(!source.includes(forbidden), forbidden);
    }
  });
});
