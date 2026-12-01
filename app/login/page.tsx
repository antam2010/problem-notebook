"use client";

import { BookOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    }).catch(() => null);
    if (response?.ok) {
      router.replace("/");
      return;
    }
    const result = await response?.json().catch(() => null) as { error?: string } | null | undefined;
    setError(result?.error || "연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
    setBusy(false);
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <h1><BookOpen size={22} aria-hidden="true" /> 문제노트</h1>
        <label>이메일<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
        <label>비밀번호<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>로그인</button>
      </form>
    </main>
  );
}
