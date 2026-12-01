import { respond } from "../http";

// Sites는 ChatGPT 로그인을 쓴다. 이메일·비밀번호 로그인은 Node 런타임에만 있다.
const unavailable = async () => respond({ error: "이 환경에서는 ChatGPT 로그인을 사용해요." }, 404);

export const GET = unavailable;
export const POST = unavailable;
export const DELETE = unavailable;
