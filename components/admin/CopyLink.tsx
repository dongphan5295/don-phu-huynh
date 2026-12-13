"use client";

import { useState } from "react";

export function CopyLink({ path, label }: { path: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Chép đường dẫn này:", url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button type="button" onClick={copy} className="btn btn-quiet min-h-9 py-1.5 text-sm">
      <span aria-live="polite">{copied ? "Đã chép đường dẫn" : `Chép link ${label}`}</span>
    </button>
  );
}
