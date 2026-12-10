// 계정 AI 모델(관리자 화면)의 순수 함수. 메뉴를 보일지, 체크 목록, 저장할 순서를 정한다.

export const adminPageId = "accounts";

// 세션 확인이 admin: true를 돌려줄 때만 관리자로 본다. 확인에 실패하면(401, 404, 네트워크 오류) 관리자가 아니다.
export async function isAdminSession(check: () => Promise<unknown>) {
  try {
    const session = (await check()) as { admin?: unknown } | null;
    return session?.admin === true;
  } catch {
    return false;
  }
}

// 메뉴를 숨기는 것은 편의다. 권한은 관리자 API가 지킨다.
export function menuPages<Page extends { id: string }>(pages: readonly Page[], admin: boolean) {
  return pages.filter((page) => page.id !== adminPageId || admin);
}

// 계정에 이미 있는 이름 먼저, 이어서 남은 후보. 후보를 읽지 못했으면(null) 계정의 이름만이고,
// unlisted는 후보를 읽었는데 거기에 없는 이름이다.
export function checklist(names: string[], candidates: string[] | null) {
  return [...new Set([...names, ...(candidates ?? [])])]
    .map((name) => ({ name, unlisted: candidates !== null && !candidates.includes(name) }));
}

// 기본 모델. 고른 것이 체크에서 빠졌으면 체크한 첫 항목이고, 체크한 것이 없으면 빈 글이다.
export function defaultOf(checked: string[], preferred: string) {
  return checked.includes(preferred) ? preferred : checked[0] ?? "";
}

// 저장 본문의 models. 서버는 첫 항목을 기본 모델로 삼으므로 기본 모델을 앞으로 옮긴다.
export function orderedModels(checked: string[], preferred: string) {
  const first = defaultOf(checked, preferred);
  return first ? [first, ...checked.filter((name) => name !== first)] : [];
}
