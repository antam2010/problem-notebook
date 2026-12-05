"use client";

import { ArrowLeft, Check, ChevronRight, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { apiRequest, RequestError } from "./api-client";
import { moduleIds, modules, promptLimit, type ModuleId, type PromptOverrides } from "./assistant-modules";

// use는 언제 쓰는지 알려 주는 첫 문장이라 860px 이하 목록 줄에도 보이고, warn은 그 뒤에 붙는 주의다.
const guides: Record<ModuleId, { title: string; use: string; warn?: string }> = {
  lecture: { title: "강의", use: "강의 메모를 정리할 때 써요.", warn: "title, description, body 설명을 지우면 제목·소개·내용이 비거나 정리가 실패할 수 있어요." },
  problem: { title: "문제", use: "원문을 문제와 답으로 나눌 때 써요.", warn: "answer, blankAnswers, () 설명을 지우면 문제 나누기가 실패할 수 있어요." },
  exam: { title: "시험", use: "시험 이름과 날짜를 정할 때 써요.", warn: "calendar, dates 설명을 지우면 ‘다음 주 월요일’ 같은 날짜가 틀릴 수 있어요." },
  term: { title: "용어", use: "용어와 뜻을 뽑을 때 써요." },
};

// 고를 수 있는 모델과 지금 쓰일 모델. 읽기와 저장 응답에 있고 되돌리기(DELETE) 응답에는 없다.
type Models = { choices: string[]; selected: string | null };
type Settings = { prompts: PromptOverrides; models?: Models };
type Notice = { text: string; failed?: boolean };
// 지시문 저장과 모델 저장에 함께 쓰는 안내다.
const savedNotice = "저장했어요. 다음 AI 요청부터 써요.";

// 860px 이하에서 연 상세는 주소(#prompts)는 그대로 두고 방문 기록에 { promptDetail: id }로만 남긴다.
// 뒤로·앞으로 가기와 새로고침 뒤에 그 값을 읽고, 모르는 값이면 목록으로 본다.
function historyDetail(): ModuleId | null {
  const id: unknown = window.history.state?.promptDetail;
  return moduleIds.find((moduleId) => moduleId === id) ?? null;
}

// 860px 이하에서 목록과 상세를 오간 뒤 포커스를 옮기고 맨 위로 스크롤한다. 861px 이상에서는 아무것도 하지 않는다.
// 옮길 곳(연 카드의 제목, 방금 닫은 항목의 줄)은 바뀐 화면이 그려진 뒤에야 보여서 다음 프레임에 옮긴다.
// 뒤로·앞으로 가기에서는 브라우저가 popstate 뒤에 스크롤 위치를 되살리므로 맨 위로 올리는 것도 그때 한다.
// 그 사이 화면을 떠나 옮길 곳이 없으면 아무것도 하지 않는다. 입력칸으로는 옮기지 않는다(휴대폰 자판이 올라온다).
function showView(target: string) {
  if (!window.matchMedia("(max-width: 860px)").matches) return;
  requestAnimationFrame(() => {
    const element = document.getElementById(target);
    if (!element) return;
    element.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });
}

export default function PromptSettings() {
  // saved는 서버에 저장한 값, edits는 아직 저장하지 않은 입력이다.
  const [saved, setSaved] = useState<PromptOverrides | null>(null);
  const [edits, setEdits] = useState<PromptOverrides>({});
  // models는 서버에서 받은 값이고, picked는 모델을 저장하는 동안 보이는 마지막으로 고른 값이다.
  const [models, setModels] = useState<Models | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: ModuleId; text: string; failed?: boolean } | null>(null);
  const [modelResult, setModelResult] = useState<Notice | null>(null);
  // 모델 저장은 한 번에 하나만 보낸다. latestPick은 마지막으로 고른 것(고를 때마다 새 객체)이고, savingModel은 저장을 보내는 중인지다.
  const latestPick = useRef({ model: "" });
  const savingModel = useRef(false);
  // 860px 이하에서 상세로 연 지시문. null이면 목록이다. 861px 이상에서는 CSS가 이 값을 쓰지 않아 지금처럼 네 카드가 모두 보인다.
  // 처음 값은 방문 기록에서 읽어, 다른 화면에서 뒤로 오거나 새로고침해도 보던 상세가 그대로 열린다.
  const [openId, setOpenId] = useState<ModuleId | null>(() => typeof window === "undefined" ? null : historyDetail());
  const resultLine = useRef<HTMLParagraphElement>(null);

  async function load() {
    try {
      const settings = await apiRequest<Settings>("prompts");
      setSaved(settings.prompts);
      setModels(settings.models ?? null);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "지시문을 불러오지 못했어요.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 뒤 브라우저에서만 불러온다(상대 경로 fetch). setState는 await 뒤에만 있다
    void load();
  }, []);

  // 뒤로·앞으로 가기(휴대폰의 뒤로 가기 몸짓 포함)로 상세와 목록을 오간다.
  // 바뀌었을 때만 860px 이하에서 연 카드의 제목이나 방금 닫은 항목의 줄로 포커스를 옮긴다.
  useEffect(() => {
    function syncDetail() {
      const next = historyDetail();
      if (next === openId) return;
      setOpenId(next);
      if (next) showView("prompt-" + next);
      else if (openId) showView("prompt-row-" + openId);
    }
    window.addEventListener("popstate", syncDetail);
    return () => window.removeEventListener("popstate", syncDetail);
  }, [openId]);

  // 860px 이하에서 저장·되돌리기가 끝나면 결과 문구가 보이게 스크롤한다. 문구는 아래 버튼 줄보다 밑이라 화면 밖일 수 있다.
  // 포커스는 옮기지 않는다. 861px 이상에서는 스크롤하지 않는다.
  useEffect(() => {
    if (result && window.matchMedia("(max-width: 860px)").matches) resultLine.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  const forget = (id: ModuleId) => setEdits((previous) => ({ ...previous, [id]: undefined }));

  async function send(id: ModuleId, method: "PATCH" | "DELETE", prompt?: string) {
    setBusy(true);
    setResult(null);
    try {
      // 지시문 요청의 응답에서는 지시문만 반영한다. models는 모델 저장만 바꿔, 늦게 온 지시문 응답이 새로 고른 모델을 덮지 않는다.
      const { prompts } = await apiRequest<Settings>("prompts", method, { moduleId: id, prompt });
      setSaved(prompts);
      forget(id);
      setResult({ id, text: method === "PATCH" ? savedNotice : "기본값으로 되돌렸어요." });
    } catch (error) {
      setResult({ id, text: error instanceof Error ? error.message : "저장하지 못했어요.", failed: true });
    } finally {
      setBusy(false);
    }
  }

  // 모델 저장 한 번. models를 서버 값으로 맞추고 결과 안내를 돌려준다. 던지지 않는다.
  async function saveModel(model: string): Promise<Notice> {
    try {
      const settings = await apiRequest<Settings>("prompts", "PATCH", { model });
      if (settings.models) setModels(settings.models);
      return { text: savedNotice };
    } catch (error) {
      // 400이면 관리자가 허용 목록을 바꿨을 수 있어 설정을 다시 읽는다. 다시 읽지 못하면 앞서 받은 값을 둔다.
      if (error instanceof RequestError && error.status === 400) {
        const reread = await apiRequest<Settings>("prompts").catch(() => null);
        if (reread?.models) setModels(reread.models);
      }
      return { text: error instanceof Error ? error.message : "저장하지 못했어요.", failed: true };
    }
  }

  // @MX:NOTE: [AUTO] "AI 모델" 고르기는 고를 수 있는 모델이 2개 이상일 때만 보이고, 고르면 바로 저장한다. 서버가 저장할 때와 작업마다 다시 확인하므로 화면의 값은 믿지 않는다.
  // @MX:SPEC: SPEC-ASSIST-003
  // 지시문 저장과 따로 보내 지시문 카드를 잠그지 않고, 고르기도 disabled로 잠그지 않는다(초점이 body로 빠진다).
  // 앞선 모델 저장 중에 다시 고르면(처음 값으로 돌아온 경우도) 그 저장 뒤에 마지막 것을 보낸다. 결과 안내는 마지막 저장의 것만 보이고,
  // 끝나면 선택은 서버에서 받은 지금 쓰일 모델이다(실패하면 고르기 전의 모델, 400이면 다시 읽은 값).
  async function pickModel(model: string) {
    setPicked(model);
    setModelResult(null);
    latestPick.current = { model };
    if (savingModel.current) return;
    savingModel.current = true;
    let sent: { model: string };
    let notice: Notice;
    do {
      sent = latestPick.current;
      notice = await saveModel(sent.model);
    } while (latestPick.current !== sent);
    savingModel.current = false;
    setPicked(null);
    setModelResult(notice);
  }

  function reset(id: ModuleId) {
    // 저장한 값이 없으면 입력만 비우면 기본값이 다시 보인다.
    if (!saved?.[id]) {
      forget(id);
      setResult(null);
    } else if (window.confirm(`내가 고친 ${guides[id].title} 지시문을 지우고 기본값으로 되돌릴까요?`)) void send(id, "DELETE");
  }

  // 860px 이하 목록의 줄. 그 지시문 하나만 보이는 상세를 열고, 같은 주소로 방문 기록을 하나 남겨 뒤로 가기로 목록에 돌아오게 한다.
  function open(id: ModuleId) {
    setOpenId(id);
    window.history.pushState({ promptDetail: id }, "");
    showView("prompt-" + id);
  }

  // 상세의 [목록]. 연 기록이 있으면 뒤로 가서 popstate가 목록으로 돌린다. 열고 닫기를 되풀이해도 기록이 쌓이지 않는다.
  // 기록이 없으면 바로 목록으로 바꾼다.
  function close() {
    if (window.history.state?.promptDetail) {
      window.history.back();
      return;
    }
    setOpenId(null);
    if (openId) showView("prompt-row-" + openId);
  }

  if (!saved) {
    return loadError
      ? <div className="empty prompt-loading"><p role="alert">{loadError}</p><button className="secondary" type="button" onClick={() => void load()}>다시 불러오기</button></div>
      : <div className="empty prompt-loading" role="status">지시문을 불러오는 중입니다.</div>;
  }

  // 지금 입력과 저장하지 않은 고침이 있는지. 목록 줄의 '저장 전'과 카드의 [저장]이 같은 기준을 쓴다.
  const inputOf = (id: ModuleId) => {
    const current = saved[id] ?? modules[id].prompt;
    const value = edits[id] ?? current;
    return { value, changed: !!value.trim() && value.trim() !== current };
  };
  // 저장한 값이 있는지 알리는 표시. 카드 제목 옆과 목록 줄에 같은 표시를 쓴다.
  const badge = (id: ModuleId) => <span className={saved[id] ? "subject" : "note-status"}>{saved[id] ? "내가 고친 값" : "기본값"}</span>;

  // 목록(ul)과 [목록] 버튼은 860px 이하에서만 보인다. 카드는 늘 네 개 모두 그려 두고 CSS가 data-view·data-open으로 숨긴다.
  return <div className="prompt-settings" data-view={openId ? "detail" : "list"}>
    <p className="prompt-note">지시문을 바꾸면 AI 결과가 달라질 수 있어요. 결과가 이상하면 ‘기본값으로 되돌리기’를 눌러 주세요. 바꾼 지시문은 내 계정에만 적용돼요.</p>
    {/* 고르기는 2개 이상일 때만 보인다. 다시 읽은 뒤 하나만 남아도 방금 받은 안내 줄은 남긴다. */}
    {models && (models.choices.length >= 2 || modelResult) && <div className="prompt-model">
      {models.choices.length >= 2 && <label>AI 모델
        <select value={picked ?? models.selected ?? ""} onChange={(event) => void pickModel(event.target.value)}>
          {models.choices.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>}
      {modelResult && <p className={modelResult.failed ? "form-error" : "study-message"} role={modelResult.failed ? "alert" : "status"}>{modelResult.text}</p>}
    </div>}
    <ul className="prompt-list">
      {moduleIds.map((id) => <li key={id}>
        <button type="button" className="prompt-row" id={"prompt-row-" + id} onClick={() => open(id)}>
          <span className="prompt-row-text"><span className="prompt-row-title">{guides[id].title}</span><span className="prompt-row-use">{guides[id].use}</span></span>
          <span className="prompt-row-state">{inputOf(id).changed && <span className="prompt-unsaved">저장 전</span>}{badge(id)}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </li>)}
    </ul>
    <button type="button" className="prompt-back" onClick={close}><ArrowLeft size={17} aria-hidden="true" />목록</button>
    {moduleIds.map((id) => {
      const { value, changed } = inputOf(id);
      const { use, warn } = guides[id];
      return <section className="editor" key={id} aria-labelledby={"prompt-" + id} data-open={openId === id ? "true" : undefined}>
        <div className="section-heading">
          <h2 id={"prompt-" + id} tabIndex={-1}>{guides[id].title}</h2>
          {badge(id)}
        </div>
        <p className="prompt-hint">{warn ? use + " " + warn : use}</p>
        <form onSubmit={(event) => { event.preventDefault(); void send(id, "PATCH", value); }}><fieldset disabled={busy}>
          <textarea aria-label={guides[id].title + " 지시문"} spellCheck={false} rows={7} maxLength={promptLimit} value={value}
            onChange={(event) => { setEdits({ ...edits, [id]: event.target.value }); setResult(null); }} />
          <div className="form-actions">
            <button className="secondary" type="button" disabled={!saved[id] && edits[id] === undefined} onClick={() => reset(id)}><RotateCcw size={16} />기본값으로 되돌리기</button>
            <button className="primary" type="submit" disabled={!changed}><Check size={18} />저장</button>
          </div>
        </fieldset></form>
        {result?.id === id && <p ref={resultLine} className={result.failed ? "form-error" : "study-message"} role={result.failed ? "alert" : "status"}>{result.text}</p>}
      </section>;
    })}
  </div>;
}
