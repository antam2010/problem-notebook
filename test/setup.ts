// @MX:WARN: [AUTO] 테스트 프로세스의 전역 DATABASE_URL을 TEST_DATABASE_URL 값(없으면 빈 값)으로 덮어쓴다.
// @MX:REASON: 이 처리를 지우거나 테스트 모듈을 불러온 뒤로 늦추면 테스트가 셸에서 물려받은 개발 DB 주소로 연결된다.
// @MX:SPEC: SPEC-INFRA-001
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";

// LITELLM_* 변수를 지워 도우미가 외부 모델을 부르지 않고 규칙 모드(previewProposal)로 동작하게 한다.
for (const name of Object.keys(process.env)) {
  if (name.startsWith("LITELLM_")) delete process.env[name];
}
