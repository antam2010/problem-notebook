import { respond } from "../http";

// 계정별 AI 모델 지정은 Node 런타임에만 있다. Sites는 AI가 늘 꺼져 있고 화면에도 메뉴가 나오지 않는다.
const unavailable = async () => respond({ error: "이 환경에서는 계정 AI 모델을 쓸 수 없어요." }, 404);

export { unavailable as GET, unavailable as PUT, unavailable as DELETE };
