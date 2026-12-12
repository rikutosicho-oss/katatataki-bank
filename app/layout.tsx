import "./globals.css";
import { Inter } from "next/font/google";

export const metadata = {
  title: "肩たたき銀行",
  description: "肩たたき券を発行・利用するアプリ",
};

const inter = Inter({ subsets: ["latin"], display: "swap" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ja"><body className={inter.className}>{children}</body></html>;
}
