"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { GlossaryProvider } from "./glossary";
import StudyAssistant from "./study-assistant";

// 로그인 화면에는 용어사전과 도우미를 붙이지 않는다. 둘 다 시작할 때 로그인이 필요한 API를 부른다.
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login") return children;
  return <><GlossaryProvider>{children}</GlossaryProvider><StudyAssistant /></>;
}
