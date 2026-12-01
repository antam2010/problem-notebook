import { respond } from "../http";

// Sites 판은 AI가 늘 꺼져 있어 지시문 설정이 없다. 화면에도 메뉴가 나오지 않는다.
const unavailable = async () => respond({ error: "이 환경에서는 AI 지시문을 쓸 수 없어요." }, 404);

export { unavailable as GET, unavailable as PATCH, unavailable as DELETE };
