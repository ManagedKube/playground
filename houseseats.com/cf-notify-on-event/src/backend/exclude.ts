import excludeList from "../../items_to_exclude.txt";

// One regular expression per line, matched against the lowercased show name.
// Blank lines are skipped, since an empty pattern would exclude everything.
const patterns = excludeList
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line !== "")
  .map((line) => new RegExp(line));

export function isExcluded(name: string): boolean {
  return patterns.some((pattern) => pattern.test(name));
}
