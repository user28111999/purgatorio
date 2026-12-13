import type { Game } from "./game";

function cell(value: unknown): string {
  let text = String(value ?? "");
  // Prevent imported titles and notes from running as spreadsheet formulas.
  if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function libraryCsv(games: readonly Game[]): string {
  const rows = [
    ["Game Title", "Platform", "Category", "Status", "Input Method", "Modded",
     "Additional Notes", "Release Date", "Hours Played", "Rating", "Review Notes",
     "Mod Notes", "Steam App ID", "IGDB ID", "HLTB ID", "Main Story Hours",
     "Main + Extras Hours", "Completionist Hours", "Game ID", "Created", "Updated"],
    ...games.map(g => [
      g.title, g.platform, g.category, g.status, g.inputMethod,
      g.isModded == null ? "" : g.isModded ? "Yes" : "No",
      g.additionalNotes, g.releaseDate, g.timePlayedHours, g.rating, g.reviewNotes,
      g.modNotes, g.steamAppId, g.igdbId, g.hltbId, g.hltbMainStoryHours,
      g.hltbMainExtraHours, g.hltbCompletionistHours, g.id, g.createdAt, g.updatedAt,
    ]),
  ];
  return "\uFEFF" + rows.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function downloadLibrary(games: readonly Game[]) {
  const file = new Blob([libraryCsv(games)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "purgatorio-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
