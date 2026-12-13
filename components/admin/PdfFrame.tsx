"use client";

import { useEffect, useRef, useState } from "react";

// Khung xem PDF: trong lúc server tạo PDF thì hiện chữ chờ thay vì khung trắng.
export function PdfFrame({ src, title, className }: Readonly<{ src: string; title: string; className: string }>) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);

  // PDF có thể tải xong trước khi React kịp gắn onLoad.
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (doc?.readyState === "complete" && doc.URL !== "about:blank") setLoaded(true);
  }, []);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!loaded && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-ink-soft">
          <span aria-hidden="true" className="size-7 animate-spin rounded-full border-2 border-rule border-t-pen motion-reduce:animate-none" />
          <span className="font-medium text-ink">Đang tạo bản PDF…</span>
          <span className="text-sm">Lâu không mở thì lần đầu có thể mất vài giây.</span>
        </div>
      )}
      {/* Nền trong suốt: chữ chờ phía sau lộ ra cho tới khi trình xem PDF vẽ đè lên. */}
      <iframe ref={frame} id="pdf-frame" src={src} title={title} onLoad={() => setLoaded(true)} className="relative block size-full bg-transparent" />
    </div>
  );
}
