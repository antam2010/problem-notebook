// 확인 코드 시험용 로컬 서버(acceptance.md AC-DEPLOY-023, design.md §3.5).
// 내장 모듈만 쓰고 127.0.0.1의 임의 포트(0)에 묶는다. 경로의 마지막 조각 앞부분으로 응답을 고른다(예: /r3/missing-0 → missing).
//
//   ok           200, 본문 "ok"
//   mismatch     200, 본문이 "ok"가 아니다
//   unavailable  503, 본문 "unavailable ..."
//   missing      404
//   slow         요청을 받고 30초 동안 답하지 않는다(그 뒤 연결이 살아 있으면 200 "ok")
//   GET /__counts  경로별로 받은 요청 수(JSON). 이 경로 자체는 세지 않는다
//
// 실패 응답(mismatch·unavailable·missing)의 본문과 모든 응답의 x-smoke-marker 헤더에 표지(환경 변수 MARKER)를 넣는다.
// 시험은 이 표지가 확인 코드의 출력에 없는지 보아, 응답 본문과 헤더를 출력하지 않는지 확인한다.
// 표준 출력: 첫 줄 port=<번호>. 그 뒤로는 쓰지 않는다.

import http from 'node:http';

const marker = process.env.MARKER || 'smokemarker';
const counts = {};

const server = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path === '/__counts') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(counts));
    return;
  }
  counts[path] = (counts[path] || 0) + 1;
  const kind = path.split('/').pop().replace(/-[0-9]+$/, '');
  const headers = { 'x-smoke-marker': `${marker}-header` };

  if (kind === 'slow') {
    const timer = setTimeout(() => {
      if (!res.writableEnded && !req.socket.destroyed) {
        res.writeHead(200, headers);
        res.end('ok');
      }
    }, 30000);
    timer.unref();
    return;
  }
  const replies = {
    ok: [200, 'ok'],
    mismatch: [200, `not-ok ${marker}-body`],
    unavailable: [503, `unavailable ${marker}-body`],
    missing: [404, `${marker}-body`],
  };
  const [status, body] = replies[kind] || [500, `unknown ${marker}-body`];
  res.writeHead(status, headers);
  res.end(body);
});

server.listen(0, '127.0.0.1', () => {
  console.log(`port=${server.address().port}`);
});
