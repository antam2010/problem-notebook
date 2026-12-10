"use client";

import { Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { checklist, defaultOf, orderedModels } from "./admin-models-model";
import { apiRequest } from "./api-client";

type Account = { id: string; email: string; configured: boolean; allowed: string[]; selected: string | null; model: string | null };
type Listing = { accounts: Account[]; candidates: string[] | null };
type Result = { text: string; failed?: boolean; warnings?: string[] };

// 계정 하나의 설정. 체크와 기본 모델은 저장하기 전까지 화면에만 있다.
function AccountCard({ account, candidates, onChange }: {
  account: Account; candidates: string[] | null; onChange: (account: Account) => void;
}) {
  const [checked, setChecked] = useState(account.allowed);
  const [preferred, setPreferred] = useState(account.allowed[0] ?? "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const rows = checklist(account.allowed, candidates);
  const chosen = defaultOf(checked, preferred);

  async function send(method: "PUT" | "DELETE", data: object, done: string) {
    setBusy(true);
    setResult(null);
    try {
      const { account: next, warnings } = await apiRequest<{ account: Account; warnings?: string[] }>("admin/models", method, data);
      onChange(next);
      setChecked(next.allowed);
      setPreferred(next.allowed[0] ?? "");
      setResult({ text: done, warnings });
    } catch (error) {
      setResult({ text: error instanceof Error ? error.message : "저장하지 못했어요.", failed: true });
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    if (!window.confirm(`${account.email} 계정의 모델 설정을 지우고 기본 모델로 되돌릴까요?`)) return;
    void send("DELETE", { userId: account.id }, "기본 모델로 되돌렸어요.");
  }

  function toggle(name: string, on: boolean) {
    // 저장 순서가 화면에 보이는 순서가 되도록 목록 순서로 다시 모은다.
    setChecked(rows.map((row) => row.name).filter((item) => item === name ? on : checked.includes(item)));
    setResult(null);
  }

  return <section className="admin-account" aria-labelledby={"admin-account-" + account.id}>
    <div className="section-heading">
      <h2 id={"admin-account-" + account.id}>{account.email}</h2>
      <span className={account.configured ? "subject" : "note-status"}>{account.configured ? "지정함" : "기본 모델 사용"}</span>
    </div>
    <p className="admin-account-now">지금 쓰일 모델: <strong>{account.model ?? "없음"}</strong>{account.selected && <> · 고른 모델: <strong>{account.selected}</strong></>}</p>
    <form onSubmit={(event) => {
      event.preventDefault();
      void send("PUT", { userId: account.id, models: orderedModels(checked, preferred) }, "저장했어요. 다음 AI 요청부터 써요.");
    }}><fieldset disabled={busy}>
      {rows.length ? <ul className="admin-models-list">
        {rows.map(({ name, unlisted }) => <li key={name}>
          <label className="admin-models-name">
            <input type="checkbox" checked={checked.includes(name)} onChange={(event) => toggle(name, event.target.checked)} />
            <span>{name}{unlisted && <small>LiteLLM 목록에 없음</small>}</span>
          </label>
          <label className="admin-models-default">
            <input type="radio" name={"default-" + account.id} aria-label={name + " 기본 모델"} disabled={!checked.includes(name)}
              checked={chosen === name} onChange={() => { setPreferred(name); setResult(null); }} />
            기본
          </label>
        </li>)}
      </ul> : <p className="admin-account-now">고를 수 있는 모델이 없어요.</p>}
      <div className="form-actions">
        {account.configured && <button className="secondary" type="button" onClick={reset}><RotateCcw size={16} />기본 모델로 되돌리기</button>}
        <button className="primary" type="submit" disabled={!checked.length}><Check size={18} />저장</button>
      </div>
    </fieldset></form>
    {result && <p className={result.failed ? "form-error" : "study-message"} role={result.failed ? "alert" : "status"}>{result.text}</p>}
    {result?.warnings?.map((warning) => <p className="form-error" role="alert" key={warning}>{warning}</p>)}
  </section>;
}

// 관리자에게만 보이는 "계정 AI 모델" 화면. 권한은 /api/admin/models가 요청마다 확인한다.
export default function AdminModels() {
  const [listing, setListing] = useState<Listing | null>(null);
  const [loadError, setLoadError] = useState("");

  async function load() {
    try {
      setListing(await apiRequest<Listing>("admin/models"));
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "계정 목록을 불러오지 못했어요.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 뒤 브라우저에서만 불러온다(상대 경로 fetch). setState는 await 뒤에만 있다
    void load();
  }, []);

  function replace(next: Account) {
    setListing((previous) => previous && { ...previous, accounts: previous.accounts.map((item) => item.id === next.id ? next : item) });
  }

  if (!listing) {
    return loadError
      ? <div className="empty prompt-loading"><p role="alert">{loadError}</p><button className="secondary" type="button" onClick={() => void load()}>다시 불러오기</button></div>
      : <div className="empty prompt-loading" role="status">계정 목록을 불러오는 중입니다.</div>;
  }

  return <div className="admin-models">
    {listing.candidates === null && <p className="admin-models-notice">LiteLLM 모델 목록을 불러오지 못했어요. 지금 정해 둔 모델만 고를 수 있어요.</p>}
    {listing.accounts.map((account) => <AccountCard key={account.id} account={account} candidates={listing.candidates} onChange={replace} />)}
  </div>;
}
