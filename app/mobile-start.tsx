"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "./api-client";
import type { Course } from "./study-model";

type Recent = { id: string; title: string; existing: string | null };

export default function MobileStart() {
  const [recent, setRecent] = useState<Recent | null>(null);
  useEffect(() => {
    if (location.hash) return;
    const mobile = matchMedia("(max-width: 720px)").matches;
    let active = true;
    function leave() { active = false; setRecent(null); }
    window.addEventListener("hashchange", leave);
    async function start() {
      let { recent } = await apiRequest<{recent: Recent | null}>("lecture-drafts");
      if (!recent) {
        const { courses } = await apiRequest<{courses: Course[]}>("study");
        const last = localStorage.getItem("problem-notebook:last-lecture");
        const course = courses.find(item => item.id === last);
        if (course) recent = { id: course.id, existing: course.id, title: course.title };
      }
      if (!active || location.hash) return;
      if (recent) setRecent(recent);
      else if (mobile) location.replace("/lecture/new");
    }
    void start().catch(() => {});
    return () => { active = false; window.removeEventListener("hashchange", leave); };
  }, []);
  if (!recent) return null;
  return <section className="mobile-start"><h2>마지막 강의를 이어 쓸까요?</h2>
    <p>{recent.title || "제목 없는 메모"}</p>
    <Link className="primary" href={recent.existing ? `/lecture/${recent.id}#edit` : `/lecture/new?draft=${recent.id}`}>이어 쓰기</Link>
    <Link className="secondary" href="/lecture/new">새 메모</Link>
  </section>;
}
