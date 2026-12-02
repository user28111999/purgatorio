"use client";
import { useEffect, useState } from "react";
export default function CatalogSearch({ query }: { query: string }) {
  const [rows, set] = useState<{ igdbId: string; title: string }[]>([]),
    [error, fail] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    set([]);
    fail("");
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) return;
      try {
        const r = await fetch("/api/catalog?q=" + encodeURIComponent(query), {
          signal: abort.signal,
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        set(data);
      } catch (e) {
        if (!abort.signal.aborted) fail((e as Error).message);
      }
    }, 400);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [query]);
  return rows.length || error ? (
    <aside className="catalog-results">
      <strong>IGDB</strong>
      {error ||
        rows.map((g) => (
          <a key={g.igdbId} href={"/game/" + g.igdbId}>
            {g.title}
          </a>
        ))}
    </aside>
  ) : null;
}
