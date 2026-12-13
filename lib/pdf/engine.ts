import { PDFDocument, PDFFont, PDFPage, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb } from "pdf-lib";

// Toạ độ trong file này đo theo PDF do Word xuất từ 2 file .docx gốc:
// x tính từ mép trái, "top" là khoảng cách từ mép trên trang tới đường chân chữ (baseline).

export type FontName = "regular" | "bold" | "italic" | "boldItalic";
export type Fonts = Record<FontName, PDFFont>;

export interface Style {
  font: FontName;
  size: number;
  underline?: boolean;
}

export interface Ctx {
  doc: PDFDocument;
  page: PDFPage;
  fonts: Fonts;
  pageHeight: number;
  // Độ dời xuống tích luỹ khi một đoạn phải xuống thêm dòng.
  dy: number;
}

const BLACK = rgb(0, 0, 0);
// Chữ dài hơn ô: thu nhỏ tối đa còn 80% cỡ gốc, còn thiếu thì nén ngang. Không bao giờ đè sang ô khác.
const MIN_RATIO = 0.8;

export function width(ctx: Ctx, text: string, style: Style): number {
  return ctx.fonts[style.font].widthOfTextAtSize(text, style.size);
}

// Bỏ ký tự font không có (emoji...) để không in ra ô vuông.
const charsets = new WeakMap<PDFFont, Set<number>>();

export function printable(ctx: Ctx, text: string): string {
  const font = ctx.fonts.regular;
  let set = charsets.get(font);
  if (!set) {
    set = new Set(font.getCharacterSet());
    charsets.set(font, set);
  }
  let out = "";
  for (const ch of text.normalize("NFC")) {
    const cp = ch.codePointAt(0)!;
    if (cp === 10 || set.has(cp)) out += ch;
  }
  return out;
}

export function text(ctx: Ctx, str: string, x: number, top: number, style: Style, scaleX = 1): number {
  if (!str) return x;
  const y = ctx.pageHeight - (top + ctx.dy);
  const font = ctx.fonts[style.font];
  if (scaleX < 0.999) {
    ctx.page.pushOperators(pushGraphicsState(), concatTransformationMatrix(scaleX, 0, 0, 1, x, y));
    ctx.page.drawText(str, { x: 0, y: 0, size: style.size, font, color: BLACK });
    ctx.page.pushOperators(popGraphicsState());
  } else {
    ctx.page.drawText(str, { x, y, size: style.size, font, color: BLACK });
  }
  const w = font.widthOfTextAtSize(str, style.size) * Math.min(1, scaleX);
  if (style.underline) {
    // Word: gạch chân dày 0.48pt, cách chân chữ 1.2pt (ở cỡ 12).
    const k = style.size / 12;
    ctx.page.drawRectangle({ x, y: y - 1.68 * k, width: w, height: 0.48 * k, color: BLACK });
  }
  return x + w;
}

// Cỡ chữ và độ nén ngang để chuỗi vừa maxWidth.
export function fit(ctx: Ctx, str: string, style: Style, maxWidth: number): { style: Style; scaleX: number } {
  const min = style.size * MIN_RATIO;
  let size = style.size;
  while (size - 0.25 >= min && width(ctx, str, { ...style, size }) > maxWidth) size -= 0.25;
  const w = width(ctx, str, { ...style, size });
  return { style: { ...style, size }, scaleX: w > maxWidth ? maxWidth / w : 1 };
}

// Viết chuỗi vừa trong maxWidth, trả về x kết thúc.
export function fitted(ctx: Ctx, str: string, x: number, top: number, style: Style, maxWidth: number): number {
  const f = fit(ctx, str, style, maxWidth);
  return text(ctx, str, x, top, f.style, f.scaleX);
}

export function centered(ctx: Ctx, str: string, centerX: number, top: number, style: Style, maxWidth = Infinity): void {
  const f = fit(ctx, str, style, maxWidth);
  const w = width(ctx, str, f.style) * f.scaleX;
  text(ctx, str, centerX - w / 2, top, f.style, f.scaleX);
}

// Chỉ số trên (chú thích ², ³ trong mẫu Word): cỡ 8.4pt, nâng 4.56pt ở cỡ 13.
export function superscript(ctx: Ctx, str: string, x: number, top: number, baseSize: number, font: FontName = "regular"): number {
  const size = baseSize * 0.646;
  return text(ctx, str, x, top - baseSize * 0.351, { font, size });
}

// Chuỗi phụ huynh nhập: bỏ ký tự font không có, gộp khoảng trắng.
export function clean(ctx: Ctx, value: string | undefined): string {
  return printable(ctx, (value ?? "").replace(/\s+/g, " ").trim());
}

export interface Label {
  text: string;
  style: Style;
  sup?: boolean;
}

export function drawLabel(ctx: Ctx, parts: Label[], x: number, top: number): number {
  for (const p of parts) x = p.sup ? superscript(ctx, p.text, x, top, p.style.size, p.style.font) : text(ctx, p.text, x, top, p.style);
  return x;
}

function labelWidth(ctx: Ctx, parts: Label[]): number {
  return parts.reduce((sum, p) => sum + width(ctx, p.text, p.sup ? { ...p.style, size: p.style.size * 0.646 } : p.style), 0);
}

// Một ô trên dòng có nhiều ô (VD "Số căn cước công dân:……ĐTDĐ:……").
export interface RowField {
  x: number; // vị trí nhãn trong mẫu Word
  label: Label[];
  blank: string; // chuỗi chấm gốc ngay sau nhãn
  value?: string;
  style: Style; // kiểu chữ phần điền = kiểu của chuỗi chấm gốc
}

// Thu nhỏ giá trị tối đa 12% mà vẫn giữ nhãn đúng vị trí mẫu.
const SHRINK_KEEP = 0.88;

interface Placed {
  labelX: number;
  valueX: number;
  value: string;
}

// k: hệ số co phần giá trị (1 = cỡ gốc).
function placeRow(ctx: Ctx, fields: RowField[], packed: boolean, k: number): { placed: Placed[]; end: number } {
  const placed: Placed[] = [];
  let cursor = fields[0]?.x ?? 0;
  let prevFilled = false;
  fields.forEach((f, i) => {
    // Sau một giá trị: cách 2 dấu cách; sau chuỗi chấm: nhãn liền chấm như mẫu.
    const gap = prevFilled ? 2 * width(ctx, " ", f.style) : 0;
    const labelX = i === 0 ? f.x : packed ? cursor + gap : Math.max(f.x, cursor + gap);
    const labelEnd = labelX + labelWidth(ctx, f.label);
    const value = clean(ctx, f.value);
    if (value) {
      const lastLabel = f.label[f.label.length - 1]?.text ?? "";
      const pad = lastLabel.endsWith(" ") ? 0 : width(ctx, " ", f.style);
      placed.push({ labelX, valueX: labelEnd + pad, value });
      cursor = labelEnd + pad + width(ctx, value, f.style) * k;
    } else {
      placed.push({ labelX, valueX: labelEnd, value: "" });
      cursor = labelEnd + width(ctx, f.blank, f.style);
    }
    prevFilled = Boolean(value);
  });
  return { placed, end: cursor };
}

// Ô trống giữ nguyên chuỗi chấm gốc; ô đã điền chỉ in giá trị, không chấm phía sau.
// Giá trị dài: trước hết giữ nhãn đúng vị trí mẫu và thu nhỏ chữ chút ít (tối đa 12%);
// vẫn không vừa thì dồn các ô lại gần nhau, cuối cùng mới thu nhỏ thêm.
// Dòng có vừa khi giữ nguyên vị trí nhãn của mẫu (cho phép thu nhỏ giá trị tới minK) không.
export function rowFits(ctx: Ctx, fields: RowField[], rightX: number, minK = SHRINK_KEEP): boolean {
  return placeRow(ctx, fields, false, minK).end <= rightX + 0.01;
}

export function fieldRow(ctx: Ctx, top: number, fields: RowField[], rightX: number): void {
  const fitsAt = (packed: boolean, k: number) => placeRow(ctx, fields, packed, k).end <= rightX + 0.01;
  const largest = (packed: boolean, min: number) => {
    let lo = min;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fitsAt(packed, mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  let packed = false;
  let k = 1;
  if (!fitsAt(false, 1)) {
    if (fitsAt(false, SHRINK_KEEP)) k = largest(false, SHRINK_KEEP);
    else if (fitsAt(true, 1)) packed = true;
    else {
      packed = true;
      k = largest(true, 0.4);
    }
  }
  const layout = placeRow(ctx, fields, packed, k);
  fields.forEach((f, i) => {
    const p = layout.placed[i];
    drawLabel(ctx, f.label, p.labelX, top);
    if (!p.value) {
      text(ctx, f.blank, p.valueX, top, f.style);
      return;
    }
    const ratio = Math.max(k, MIN_RATIO);
    text(ctx, p.value, p.valueX, top, { ...f.style, size: f.style.size * ratio }, k / ratio);
  });
}

export interface Run {
  text: string;
  style: Style;
  sup?: boolean;
  // Chữ cố định của mẫu: in nguyên văn, không lọc ký tự.
  raw?: boolean;
}

interface Seg {
  text: string;
  style: Style;
  sup?: boolean;
}

// Một từ (có thể gồm nhiều đoạn kiểu chữ dính liền, VD "trường" + chỉ số "2") hoặc một khoảng trắng.
interface Piece {
  segs: Seg[];
  space: boolean;
  w: number;
}

function segWidth(ctx: Ctx, s: Seg): number {
  const size = s.sup ? s.style.size * 0.646 : s.style.size;
  return ctx.fonts[s.style.font].widthOfTextAtSize(s.text, size);
}

function tokenize(ctx: Ctx, runs: Run[]): (Piece | "br")[] {
  const out: (Piece | "br")[] = [];
  let glue = false; // đoạn kế tiếp dính vào từ trước (không có khoảng trắng xen giữa)
  for (const run of runs) {
    const clean = run.raw ? run.text : printable(ctx, run.text);
    for (const part of clean.split(/(\n| +)/)) {
      if (!part) continue;
      if (part === "\n") {
        out.push("br");
        glue = false;
        continue;
      }
      if (/^ +$/.test(part)) {
        const seg = { text: " ", style: run.style, sup: run.sup };
        out.push({ segs: [seg], space: true, w: segWidth(ctx, seg) });
        glue = false;
        continue;
      }
      const seg = { text: part, style: run.style, sup: run.sup };
      const last = out[out.length - 1];
      if (glue && last && last !== "br" && !last.space) {
        last.segs.push(seg);
        last.w += segWidth(ctx, seg);
      } else {
        out.push({ segs: [seg], space: false, w: segWidth(ctx, seg) });
      }
      glue = true;
    }
  }
  return out;
}

export interface FlowOptions {
  firstX: number; // dòng đầu bắt đầu từ đây (thụt đầu dòng)
  leftX: number; // các dòng sau bắt đầu từ đây
  rightX: number; // lề phải để ngắt dòng
  top: number; // baseline dòng đầu
  pitch: number; // khoảng cách giữa các dòng
  justify?: boolean;
}

interface Line {
  pieces: Piece[];
  startX: number;
  forced: boolean; // kết thúc bằng xuống dòng/hết đoạn
}

// Từ dài hơn cả dòng (VD email): cắt theo ký tự.
function splitLong(ctx: Ctx, p: Piece, room: number): Piece[] {
  const out: Piece[] = [];
  let cur: Seg[] = [];
  let curW = 0;
  for (const seg of p.segs) {
    let chunk = "";
    for (const ch of seg.text) {
      const w = segWidth(ctx, { ...seg, text: chunk + ch });
      if (curW + w > room && (chunk || cur.length)) {
        if (chunk) cur.push({ ...seg, text: chunk });
        out.push({ segs: cur, space: false, w: cur.reduce((s, x) => s + segWidth(ctx, x), 0) });
        cur = [];
        curW = 0;
        chunk = ch;
      } else chunk += ch;
    }
    if (chunk) {
      cur.push({ ...seg, text: chunk });
      curW += segWidth(ctx, { ...seg, text: chunk });
    }
  }
  if (cur.length) out.push({ segs: cur, space: false, w: curW });
  return out;
}

function layout(ctx: Ctx, pieces: (Piece | "br")[], o: FlowOptions): Line[] {
  const lines: Line[] = [];
  let cur: Piece[] = [];
  let startX = o.firstX;
  const minSpace = o.justify ? 0.8 : 1; // Word cho phép co khoảng trắng khi căn đều
  const fits = (extra: number) => {
    let words = 0;
    let spaces = 0;
    for (const p of cur) {
      if (p.space) spaces += p.w;
      else words += p.w;
    }
    return startX + words + spaces * minSpace + extra <= o.rightX + 0.01;
  };
  const push = (forced: boolean) => {
    while (cur.length && cur[cur.length - 1].space) cur.pop();
    lines.push({ pieces: cur, startX, forced });
    cur = [];
    startX = o.leftX;
  };
  const queue = [...pieces];
  while (queue.length) {
    const p = queue.shift()!;
    if (p === "br") {
      push(true);
      continue;
    }
    if (p.space) {
      if (cur.length) cur.push(p);
      continue;
    }
    if (fits(p.w)) {
      cur.push(p);
      continue;
    }
    if (cur.length) {
      push(false);
      queue.unshift(p);
      continue;
    }
    // Dòng trống mà từ vẫn không vừa: cắt từ.
    const [head, ...rest] = splitLong(ctx, p, o.rightX - startX);
    cur.push(head);
    if (rest.length) {
      push(false);
      queue.unshift(...rest);
    }
  }
  push(true);
  return lines;
}

// In một đoạn có xuống dòng tự động. Trả về số dòng đã dùng.
export function flow(ctx: Ctx, runs: Run[], o: FlowOptions): number {
  const lines = layout(ctx, tokenize(ctx, runs), o);
  let top = o.top;
  for (const line of lines) {
    let x = line.startX;
    const words = line.pieces.filter((p) => !p.space).reduce((s, p) => s + p.w, 0);
    const spaceCount = line.pieces.filter((p) => p.space).length;
    const natural = line.pieces.reduce((s, p) => s + p.w, 0);
    let spaceW: number | null = null;
    if (o.justify && !line.forced && spaceCount > 0) spaceW = (o.rightX - line.startX - words) / spaceCount;
    else if (natural > o.rightX - line.startX && spaceCount > 0) spaceW = (o.rightX - line.startX - words) / spaceCount;
    for (const p of line.pieces) {
      if (p.space) {
        x += spaceW ?? p.w;
        continue;
      }
      for (const s of p.segs) x = s.sup ? superscript(ctx, s.text, x, top, s.style.size, s.style.font) : text(ctx, s.text, x, top, s.style);
    }
    top += o.pitch;
  }
  return lines.length;
}

// Đếm số dòng một đoạn sẽ chiếm (không vẽ).
export function measureLines(ctx: Ctx, runs: Run[], o: FlowOptions): number {
  return layout(ctx, tokenize(ctx, runs), o).length;
}
