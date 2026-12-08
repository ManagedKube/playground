// The same files the Python script reads, so each list is edited in one place.
import christie from "../../../search_for_items/items_to_search_for_christie.txt";
import gar from "../../../search_for_items/items_to_search_for_gar.txt";
import geo from "../../../search_for_items/items_to_search_for_geo.txt";

export function parseItems(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export const ITEMS: string[] = [geo, gar, christie].flatMap(parseItems);
