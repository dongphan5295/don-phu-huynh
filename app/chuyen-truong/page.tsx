import type { Metadata } from "next";
import { FormPage } from "@/components/FormPage";

export const metadata: Metadata = { title: "Đơn xin chuyển trường" };
export const dynamic = "force-dynamic";

export default function Page() {
  return <FormPage type="chuyen-truong" />;
}
