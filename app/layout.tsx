import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Tinos } from "next/font/google";
import "./globals.css";

const sans = Be_Vietnam_Pro({
  weight: ["400", "500", "600", "700"],
  subsets: ["vietnamese", "latin"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const serif = Tinos({
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["vietnamese", "latin"],
  variable: "--font-tinos",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Đơn từ phụ huynh – Trường Tiểu học, THCS & THPT FPT",
    template: "%s – Trường Tiểu học, THCS & THPT FPT",
  },
  description: "Phụ huynh điền đơn xin rút hồ sơ hoặc đơn xin chuyển trường trực tuyến.",
};

export const viewport: Viewport = {
  themeColor: "#e4e9ef",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${sans.variable} ${serif.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
