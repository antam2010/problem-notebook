// getConnection()을 DATABASE_URL마다 새로 만들어 보는 도우미다. 모듈을 새로 불러오므로 연결 캐시가 테스트끼리 번지지 않는다.
import { vi } from "vitest";

const original = process.env.DATABASE_URL;

export async function connectWith(url: string) {
  vi.resetModules();
  process.env.DATABASE_URL = url;
  const { getConnection } = await import("../db/postgres");
  return getConnection();
}

// 테스트 파일마다 afterEach에서 불러, 그 파일이 바꾼 DATABASE_URL을 되돌린다.
export function restoreDatabaseUrl() {
  if (original === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = original;
}
