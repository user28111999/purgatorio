"use client";
import { useEffect, useState } from "react";
export default function Startup({ children }: { children: React.ReactNode }) {
  const [logs, log] = useState(["Opening SQLite database…"]),
    [ready, done] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    async function post(data: object) {
      const r = await fetch("/api/startup", {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error("Library preparation failed");
      return r.json();
    }
    async function run() {
      const { empty } = await post({ action: "check" });
      if (!active) return;
      if (empty)
        log((lines) => [...lines, "Seeding the database with your game list…"]);
      else log((lines) => [...lines, "Checking saved artwork and thumbnails…"]);
      const queue: { id: string; title: string }[] = await post({
        action: empty ? "seed" : "list",
      });
      let index = 0,
        completed = 0;
      async function worker() {
        while (active && index < queue.length) {
          const game = queue[index++];
          const result = await post({ id: game.id });
          const progress = ++completed;
          if (active)
            log((lines) => [
              ...lines.slice(-15),
              progress +
                "/" +
                queue.length +
                " " +
                game.title +
                (result.failed ? " · some images unavailable" : " · checked"),
            ]);
        }
      }
      await Promise.all(Array.from({ length: 3 }, worker));
      if (active) done(true);
    }
    run().catch((e) => {
      if (active) fail(e.message);
    });
    return () => {
      active = false;
    };
  }, []);
  if (ready) return children;
  return (
    <main className="startup">
      <h1>Preparing your library</h1>
      <pre role="log">{logs.join("\n")}</pre>
      {error && (
        <p>
          {error} <button onClick={() => location.reload()}>Retry</button>
        </p>
      )}
    </main>
  );
}
