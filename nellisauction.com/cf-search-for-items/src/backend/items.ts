// The same files the Python script reads, so each list is edited in one place.
import christie from "../../../search_for_items/items_to_search_for_christie.txt";
import gar from "../../../search_for_items/items_to_search_for_gar.txt";
import geo from "../../../search_for_items/items_to_search_for_geo.txt";
import type { Env } from "./env";

export function parseItems(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export const LISTS = [
  { owner: "geo", channel: "SLACK_CHANNEL_GEO", items: parseItems(geo) },
  { owner: "gar", channel: "SLACK_CHANNEL_GAR", items: parseItems(gar) },
  { owner: "christie", channel: "SLACK_CHANNEL_CHRISTIE", items: parseItems(christie) },
] as const satisfies readonly { owner: string; channel: keyof Env; items: string[] }[];

export function channelFor(env: Env, owner: string): string {
  const list = LISTS.find((entry) => entry.owner === owner);
  if (!list) throw new Error(`No list for ${owner}`);
  return env[list.channel];
}
