import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument } from "pdf-lib";
import { FORM_TITLES, type ChuyenTruongData, type FormType, type RutHoSoData } from "../forms.ts";
import { vnDateParts } from "../dates.ts";
import type { Ctx, Fonts } from "./engine.ts";
import { CHUYEN_PAGE, drawChuyenTruong } from "./chuyen-truong.ts";
import { RUT_PAGE, drawRutHoSo, type SignDate } from "./rut-ho-so.ts";

const ASSETS = path.join(process.cwd(), "assets");

let assetCache: Promise<{ fonts: Record<keyof Fonts, Uint8Array>; logo: Uint8Array }> | null = null;

function loadAssets() {
  assetCache ??= (async () => {
    const [regular, bold, italic, boldItalic, logo] = await Promise.all(
      ["fonts/Tinos-Regular.ttf", "fonts/Tinos-Bold.ttf", "fonts/Tinos-Italic.ttf", "fonts/Tinos-BoldItalic.ttf", "images/logo-fpt.jpg"].map(
        (f) => readFile(path.join(ASSETS, f)),
      ),
    );
    return { fonts: { regular, bold, italic, boldItalic }, logo };
  })();
  assetCache.catch(() => {
    assetCache = null;
  });
  return assetCache;
}

// Ngày làm đơn theo giờ Việt Nam.
export function signDate(date: Date): SignDate {
  return vnDateParts(date);
}

export async function buildPdf(
  type: FormType,
  data: Partial<RutHoSoData> | Partial<ChuyenTruongData>,
  createdAt: Date | null,
): Promise<Uint8Array> {
  const assets = await loadAssets();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fonts: Fonts = {
    regular: await doc.embedFont(assets.fonts.regular, { subset: true }),
    bold: await doc.embedFont(assets.fonts.bold, { subset: true }),
    italic: await doc.embedFont(assets.fonts.italic, { subset: true }),
    boldItalic: await doc.embedFont(assets.fonts.boldItalic, { subset: true }),
  };
  const size = type === "rut-ho-so" ? RUT_PAGE : CHUYEN_PAGE;
  const page = doc.addPage([size.width, size.height]);
  const ctx: Ctx = { doc, page, fonts, pageHeight: size.height, dy: 0 };
  const signed = createdAt ? signDate(createdAt) : null;

  if (type === "rut-ho-so") {
    const logo = await doc.embedJpg(assets.logo);
    drawRutHoSo(ctx, data as Partial<RutHoSoData>, signed, {
      draw: (x, top, w, h) => page.drawImage(logo, { x, y: size.height - top - h, width: w, height: h }),
    });
  } else {
    drawChuyenTruong(ctx, data as Partial<ChuyenTruongData>, signed);
  }

  const student = "hoTenHocSinh" in data && data.hoTenHocSinh ? ` - ${data.hoTenHocSinh}` : "";
  doc.setTitle(`${FORM_TITLES[type]}${student}`);
  doc.setLanguage("vi-VN");
  doc.setProducer("don-phu-huynh");
  doc.setCreator("don-phu-huynh");
  if (createdAt) doc.setCreationDate(createdAt);
  return doc.save();
}
