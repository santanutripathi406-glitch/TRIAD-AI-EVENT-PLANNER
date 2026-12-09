import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "TRIAD — The AI Event Command Center", description: "Three agents. One flawless event." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
