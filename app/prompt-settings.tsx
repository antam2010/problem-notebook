"use client";

import { Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest } from "./api-client";
import { moduleIds, modules, promptLimit, type ModuleId, type PromptOverrides } from "./assistant-modules";

const guides: Record<ModuleId, { title: string; hint: string }> = {
  lecture: { title: "강의", hint: "강의 메모를 정리할 때 써요. title, description, body 설명을 지우면 제목·소개·내용이 비거나 정리가 실패할 수 있어요." },
  problem: { title: "문제", hint: "원문을 문제와 답으로 나눌 때 써요. answer, blankAnswers, () 설명을 지우면 문제 나누기가 실패할 수 있어요." },
  exam: { title: "시험", hint: "시험 이름과 날짜를 정할 때 써요. calendar, dates 설명을 지우면 ‘다음 주 월요일’ 같은 날짜가 틀릴 수 있어요." },
  term: { title: "용어", hint: "용어와 뜻을 뽑을 때 써요." },
};

export default function PromptSettings() {
  // saved는 서버에 저장한 값, edits는 아직 저장하지 않은 입력이다.
  const [saved, setSaved] = useState<PromptOverrides | null>(null);
  const [edits, setEdits] = useState<PromptOverrides>({});
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: ModuleId; text: string; failed?: boolean } | null>(null);

  async function load() {
    try {
      const { prompts } = await apiRequest<{ prompts: PromptOverrides }>("prompts");
      setSaved(prompts);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "지시문을 불러오지 못했어요.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 뒤 브라우저에서만 불러온다(상대 경로 fetch). setState는 await 뒤에만 있다
    void load();
  }, []);

  const forget = (id: ModuleId) => setEdits((previous) => ({ ...previous, [id]: undefined }));

  async function send(id: ModuleId, method: "PATCH" | "DELETE", prompt?: string) {
    setBusy(true);
    setResult(null);
    try {
      const { prompts } = await apiRequest<{ prompts: PromptOverrides }>("prompts", method, { moduleId: id, prompt });
      setSaved(prompts);
      forget(id);
      setResult({ id, text: method === "PATCH" ? "저장했어요. 다음 AI 요청부터 써요." : "기본값으로 되돌렸어요." });
    } catch (error) {
      setResult({ id, text: error instanceof Error ? error.message : "저장하지 못했어요.", failed: true });
    } finally {
      setBusy(false);
    }
  }

  function reset(id: ModuleId) {
    // 저장한 값이 없으면 입력만 비우면 기본값이 다시 보인다.
    if (!saved?.[id]) {
      forget(id);
      setResult(null);
    } else if (window.confirm(`내가 고친 ${guides[id].title} 지시문을 지우고 기본값으로 되돌릴까요?`)) void send(id, "DELETE");
  }

  if (!saved) {
    return loadError
      ? <div className="empty prompt-loading"><p role="alert">{loadError}</p><button className="secondary" type="button" onClick={() => void load()}>다시 불러오기</button></div>
      : <div className="empty prompt-loading" role="status">지시문을 불러오는 중입니다.</div>;
  }

  return <div className="prompt-settings">
    <p className="prompt-note">지시문을 바꾸면 AI 결과가 달라질 수 있어요. 결과가 이상하면 ‘기본값으로 되돌리기’를 눌러 주세요. 바꾼 지시문은 내 계정에만 적용돼요.</p>
    {moduleIds.map((id) => {
      const current = saved[id] ?? modules[id].prompt;
      const value = edits[id] ?? current;
      const changed = !!value.trim() && value.trim() !== current;
      return <section className="editor" key={id} aria-labelledby={"prompt-" + id}>
        <div className="section-heading">
          <h2 id={"prompt-" + id}>{guides[id].title}</h2>
          <span className={saved[id] ? "subject" : "note-status"}>{saved[id] ? "내가 고친 값" : "기본값"}</span>
        </div>
        <p className="prompt-hint">{guides[id].hint}</p>
        <form onSubmit={(event) => { event.preventDefault(); void send(id, "PATCH", value); }}><fieldset disabled={busy}>
          <textarea aria-label={guides[id].title + " 지시문"} spellCheck={false} rows={7} maxLength={promptLimit} value={value}
            onChange={(event) => { setEdits({ ...edits, [id]: event.target.value }); setResult(null); }} />
          <div className="form-actions">
            <button className="secondary" type="button" disabled={!saved[id] && edits[id] === undefined} onClick={() => reset(id)}><RotateCcw size={16} />기본값으로 되돌리기</button>
            <button className="primary" type="submit" disabled={!changed}><Check size={18} />저장</button>
          </div>
        </fieldset></form>
        {result?.id === id && <p className={result.failed ? "form-error" : "study-message"} role={result.failed ? "alert" : "status"}>{result.text}</p>}
      </section>;
    })}
  </div>;
}
