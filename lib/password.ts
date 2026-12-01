// 비밀번호 해시. 앱(Next)과 계정 생성 스크립트(scripts/create-user.mjs)가 함께 쓴다.
// Node가 타입을 지우고 바로 실행하므로, 지울 수 있는 타입 문법만 쓴다. node:crypto의 argon2는 Node 24.7부터 있다.
import { argon2, randomBytes, timingSafeEqual } from "node:crypto";

// OWASP 권장 최소값(m=19MiB, t=2, p=1). 값을 해시 문자열에 함께 적어 두어 나중에 바꿔도 옛 해시를 확인할 수 있다.
const memory = 19456;
const passes = 2;
const parallelism = 1;
const tagLength = 32;

type Cost = { memory: number; passes: number; parallelism: number; tagLength: number };

// 비동기 argon2는 libuv 스레드 풀에서 돌아, 요청이 몰려도 동시에 계산하는 수(=메모리 사용량)가 제한된다.
function derive(password: string, nonce: Buffer, cost: Cost) {
  return new Promise<Buffer>((resolve, reject) => {
    argon2("argon2id", { message: password.normalize("NFKC"), nonce, ...cost }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

const encode = (value: Buffer) => value.toString("base64").replace(/=+$/, "");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { memory, passes, parallelism, tagLength });
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${encode(salt)}$${encode(key)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(stored);
  if (!match) return false;
  const [, m, t, p, salt, hash] = match;
  const expected = Buffer.from(hash, "base64");
  const key = await derive(password, Buffer.from(salt, "base64"), {
    memory: Number(m), passes: Number(t), parallelism: Number(p), tagLength: expected.length,
  });
  return timingSafeEqual(key, expected);
}
