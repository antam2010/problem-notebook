// 관리자 판정. 서버 설정 ADMIN_EMAILS(쉼표 구분)에 적힌 이메일만 관리자다.
// @MX:NOTE: [AUTO] 값이 없거나 비었거나 공백·쉼표뿐이면 아무도 관리자가 아니다(빈 항목을 버린다). 넘기는 이메일은 세션 쿠키로 DB에서 읽은 것이어야 한다.
// @MX:SPEC: SPEC-ASSIST-004
export function isAdminEmail(email: string, setting: string | undefined) {
  const admins = (setting ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}
