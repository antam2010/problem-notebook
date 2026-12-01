// 세션 쿠키 이름과 수명. proxy(protection.ts)가 DB 모듈을 불러오지 않도록 따로 둔다.
export const sessionCookie = "nb_session";
export const sessionSeconds = 60 * 60 * 24 * 30;

export function cookieHeader(value: string, maxAge: number) {
  return `${sessionCookie}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
