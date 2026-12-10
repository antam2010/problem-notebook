// image-exists.sh 시험용 가짜 레지스트리(design.md §3.8, acceptance.md AC-DEPLOY-003·017).
// 내장 모듈만 쓰고 127.0.0.1의 임의 포트(0)에 묶는다. 토큰 발급(GET /token)과 매니페스트 조회(HEAD /v2/...)만 흉내 낸다.
//
// 환경 변수
//   FAKE_USER, FAKE_TOKEN  토큰 발급에서 기대하는 Basic 자격
//   FAKE_BEARER            토큰 발급이 내주고 매니페스트 조회에서 기대하는 bearer 토큰
//   TOKEN_STATUS           토큰 발급 응답 코드(기본 200). 200이 아니면 자격과 관계없이 이 코드로 답한다
//   TOKEN_BODY             ok(기본) 또는 missing(200이지만 본문에 token이 없음)
//   MANIFEST_STATUS        매니페스트 응답 코드(기본 200). 3xx면 Location을 주고, 따라온 요청에는 200으로 답한다.
//                          drop이면 요청 줄을 적은 뒤 응답 없이 연결을 끊는다(매니페스트 요청의 전송 오류 흉내)
//
// 표준 출력: 첫 줄 port=<번호>, 그 뒤 요청마다 "<메서드> <경로> <코드|drop> auth=<ok|bad>" 한 줄(매니페스트 요청은 accept=<ok|bad>를 더한다).
// 자격·토큰 값은 어디에도 쓰지 않는다(AC-DEPLOY-017의 파일 검색에 걸리지 않아야 한다).

import http from 'node:http';

const env = process.env;
const expectedBasic = `Basic ${Buffer.from(`${env.FAKE_USER}:${env.FAKE_TOKEN}`).toString('base64')}`;
const expectedBearer = `Bearer ${env.FAKE_BEARER}`;
const tokenStatus = Number(env.TOKEN_STATUS || 200);
const manifestDrop = env.MANIFEST_STATUS === 'drop';
const manifestStatus = Number(env.MANIFEST_STATUS || 200);
const mediaTypes = [
  'application/vnd.oci.image.index.v1+json',
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.docker.distribution.manifest.list.v2+json',
  'application/vnd.docker.distribution.manifest.v2+json',
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const headers = {};
  let status = 404;
  let body = '';
  let note = '';

  if (req.method === 'GET' && url.pathname === '/token') {
    const authOk = req.headers.authorization === expectedBasic;
    note = ` auth=${authOk ? 'ok' : 'bad'}`;
    if (tokenStatus !== 200) status = tokenStatus;
    else status = authOk ? 200 : 401;
    if (status === 200) {
      headers['content-type'] = 'application/json';
      body = env.TOKEN_BODY === 'missing' ? '{}' : JSON.stringify({ token: env.FAKE_BEARER });
    }
  } else if (req.method === 'HEAD' && url.pathname.startsWith('/v2/')) {
    const authOk = req.headers.authorization === expectedBearer;
    const accept = req.headers.accept || '';
    const acceptOk = mediaTypes.every((type) => accept.includes(type));
    note = ` auth=${authOk ? 'ok' : 'bad'} accept=${acceptOk ? 'ok' : 'bad'}`;
    if (manifestDrop) {
      // 응답 없이 연결을 끊는다. 기록은 끊기 전에 쓴다.
      console.log(`${req.method} ${url.pathname}${url.search} drop${note}`);
      req.socket.destroy();
      return;
    }
    const redirected = url.searchParams.has('redirected');
    if (!authOk) status = 401;
    else if (redirected) status = 200;
    else status = manifestStatus;
    if (status >= 300 && status < 400) headers.location = `${url.pathname}?redirected=1`;
  }

  // 응답보다 기록을 먼저 쓴다. 시험이 응답을 받은 뒤 기록을 읽어도 줄이 빠지지 않는다.
  console.log(`${req.method} ${url.pathname}${url.search} ${status}${note}`);
  res.writeHead(status, headers);
  res.end(body);
});

server.listen(0, '127.0.0.1', () => {
  console.log(`port=${server.address().port}`);
});
