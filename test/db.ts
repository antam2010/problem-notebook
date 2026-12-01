import { randomUUID } from "node:crypto";
import { getConnection } from "../db/postgres";

// @MX:ANCHOR: [AUTO] DB 테스트 파일들이 기대는 계약이다. DB 사용 여부 판단, 테스트마다 새 owner, 파일이 끝날 때 연결 풀 닫기를 맡는다.
// @MX:REASON: notes·study·assistant DB 테스트 3개가 불러온다. 바꾸면 파일 사이에 데이터가 섞이거나 연결이 남아 실행이 끝나지 않는다.
// @MX:SPEC: SPEC-INFRA-001
export const hasDatabase = Boolean(process.env.TEST_DATABASE_URL);

// 모든 키와 조회가 owner로 시작하므로 owner를 새로 만들면 TRUNCATE 없이 데이터가 나뉜다.
export function newOwner(label: string) {
  return `test-${label}-${randomUUID()}`;
}

// postgres.js는 열린 연결을 스스로 닫지 않으므로 파일마다 afterAll에서 부른다.
export async function closeDatabase() {
  if (hasDatabase) await getConnection().end();
}
