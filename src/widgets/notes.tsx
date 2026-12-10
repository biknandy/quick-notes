// The Quick Notes widget: pinned and recent notes in Root Search, each with its first lines.
// A widget only reads. What it shows is worked out in `lib/widget.ts`; everything that
// changes a note happens in the commands it opens.
import { Action, ActionPanel, getPreferenceValues, Icon, launchCommand, LaunchType, Widget } from "@raycast/api";
import type { ReactNode } from "react";
import { useStore } from "../hooks/useStore";
import type { NoteLaunchContext } from "../lib/links";
import { widgetCard } from "../lib/widget";
import type { CardAction, WidgetItem } from "../lib/widget";
import { getIcon, getTintColor } from "../utils/utils";

// What Enter or a click on the card itself runs, and what follows it in the card's actions
const cardActions: Record<CardAction, ReactNode> = {
  view: (
    <Action
      key="view"
      title="View All Notes"
      icon={{ source: Icon.BulletPoints, tintColor: getTintColor("indigo") }}
      onAction={() => launchCommand({ name: "index", type: LaunchType.UserInitiated })}
    />
  ),
  create: (
    <Action
      key="create"
      title="Create Note"
      icon={{ source: Icon.PlusSquare, tintColor: getTintColor("green") }}
      onAction={() => launchCommand({ name: "create", type: LaunchType.UserInitiated })}
    />
  ),
};

const markers: Record<NonNullable<WidgetItem["marker"]>, Widget.Accessory> = {
  pinned: { icon: { source: Icon.Pin, tintColor: getTintColor("amber") }, tooltip: "Pinned" },
  draft: { text: "Draft", tooltip: "Kept when its form was closed without saving" },
};

export default function Notes() {
  const store = useStore();
  const card = widgetCard(store, getPreferenceValues<{ show?: string; layout?: string }>());

  return (
    <Widget.List
      // The notes are read from disk as the widget starts, so there is nothing to wait for
      isLoading={false}
      layout={card.layout === "list" ? Widget.List.Layout.Rows : Widget.List.Layout.Tiles}
      actions={<ActionPanel>{card.actions.map((action) => cardActions[action])}</ActionPanel>}
    >
      <Widget.EmptyState title={card.empty.title} subtitle={card.empty.subtitle} />
      {card.items.map((item) => (
        <Widget.List.Item
          key={item.id}
          id={item.id}
          title={item.title}
          subtitle={item.subtitle}
          icon={{
            value: { source: getIcon(item.icon) ?? Icon.Document, tintColor: getTintColor(item.color) },
            tooltip: item.tooltip,
          }}
          accessories={item.marker ? [markers[item.marker]] : undefined}
          actions={
            <ActionPanel>
              <Action
                title="Open Note"
                icon={{ source: Icon.Eye, tintColor: getTintColor("turquoise") }}
                // `View Notes` with the note selected, which is also where a quicklink to a note leads
                onAction={() =>
                  launchCommand({
                    name: "index",
                    type: LaunchType.UserInitiated,
                    context: { noteId: item.id } satisfies NoteLaunchContext,
                  })
                }
              />
              <Action.CopyToClipboard
                title="Copy Note"
                icon={{ source: Icon.CopyClipboard, tintColor: getTintColor("turquoise") }}
                content={item.body}
              />
            </ActionPanel>
          }
        />
      ))}
    </Widget.List>
  );
}
