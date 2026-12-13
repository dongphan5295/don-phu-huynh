"use client";

export function PdfActions({ src, downloadHref }: { src: string; downloadHref: string }) {
  function print() {
    const frame = document.getElementById("pdf-frame") as HTMLIFrameElement | null;
    try {
      if (!frame?.contentWindow) throw new Error("no frame");
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      window.open(src, "_blank", "noopener");
    }
  }
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={print} className="btn btn-primary">
        In đơn
      </button>
      <a href={downloadHref} className="btn btn-quiet">
        Tải PDF
      </a>
      <a href={src} target="_blank" rel="noopener" className="btn btn-quiet">
        Mở PDF ở tab mới
      </a>
    </div>
  );
}
