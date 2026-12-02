"use client";
import { useState } from "react";
export default function ImageUpload({
  label,
  onUpload,
}: {
  label: string;
  onUpload: (url: string) => void | Promise<void>;
}) {
  const [message, setMessage] = useState("");
  return (
    <label className="image-upload">
      {label}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          setMessage("Uploading…");
          try {
            const data = new FormData();
            data.set("file", file);
            const r = await fetch("/api/images", {
              method: "POST",
              body: data,
            });
            const result = await r.json();
            if (!r.ok) throw Error(result.error);
            await onUpload(result.url);
            setMessage("Uploaded");
          } catch (err) {
            setMessage((err as Error).message);
          }
        }}
      />
      <small role="status">{message}</small>
    </label>
  );
}
