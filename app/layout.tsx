import type { Metadata } from "next";
import "./globals.css";
import "./study-assistant.css";
import StudyAssistant from "./study-assistant";
import { GlossaryProvider } from "./glossary";

export const metadata: Metadata = {
  title: "문제노트",
  description: "문제를 기록하고 답을 다시 보는 나만의 노트",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><GlossaryProvider>{children}</GlossaryProvider><StudyAssistant /></body></html>;
}
