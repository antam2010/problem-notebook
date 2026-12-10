"use client";

import { BookOpen } from "lucide-react";
import { useState, useSyncExternalStore, type FormEvent } from "react";

// 서버가 내려 준 HTML은 화면 스크립트가 연결되기 전에도 제출할 수 있는 모양이다.
// 이때 브라우저 기본 동작(GET)이 쓰이면 이메일과 비밀번호가 주소창과 방문 기록에 남는다.
// 그래서 폼은 method="post"로 두고, 연결되기 전에는 버튼을 막는다(입력칸에서 Enter를 눌러도 제출되지 않는다).
// 서버 HTML에서는 false, 브라우저에서 연결된 뒤에는 true가 된다.
const subscribe = () => () => undefined;
const useConnected = () => useSyncExternalStore(subscribe, () => true, () => false);

export default function LoginPage() {
  const connected = useConnected();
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
      // @MX:NOTE: [AUTO] router.replace로 되돌리지 않는다. 클라이언트 이동은 같은 문서가 남아 앞 계정 화면의 상태(응답을 기다리는 모델 저장과 그 결과)가 새 계정 화면에 보인다. 그래서 문서를 새로 읽어 첫 화면을 연다. 새로 읽기만으로는 앞 계정의 대기 모델 선택이 새 세션으로 나가는 것을 막지 못한다(새 문서가 열리기 전까지 앞 문서가 돈다). 그 선택은 app/prompt-settings.tsx가 /login에서 보내지 않는다.
      // @MX:SPEC: SPEC-ASSIST-003
      window.location.replace("/");
      return;
    }
    const result = await response?.json().catch(() => null) as { error?: string } | null | undefined;
    setError(result?.error || "연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
    setBusy(false);
  }

  return (
    <main className="login">
      <form className="login-card" method="post" onSubmit={submit}>
        <h1><BookOpen size={22} aria-hidden="true" /> 문제노트</h1>
        <label>이메일<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
        <label>비밀번호<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy || !connected}>로그인</button>
      </form>
    </main>
  );
}
