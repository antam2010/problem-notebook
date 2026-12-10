#!/usr/bin/env bash
# image-exists.sh 시험(acceptance.md AC-DEPLOY-003·017, §5.1 분기).
#
# 사례마다 mktemp -d로 작업 폴더를 만들고, 가짜 레지스트리(fake-registry.mjs)를 127.0.0.1의 임의 포트로 띄운 뒤
# 격리 환경(빈 HOME·TMPDIR, 빈 GITHUB_OUTPUT·GITHUB_ENV, PATH 맨 앞의 curl 대역)에서 스크립트를 부른다.
# curl 대역은 불릴 때마다 표지 줄(#call)과 받은 인자를 작업 폴더의 파일에 적고 진짜 curl을 부른다.
# curl에 닿는 사례는 대역 호출 횟수를 맞춰 보므로, 대역을 거치지 않은 curl 호출도 걸린다.
# 가짜 토큰과 bearer 문자열은 셸 변수와 환경으로만 넘기고 어떤 파일에도 쓰지 않는다.
# 사례마다 PASS 또는 FAIL 한 줄, 끝에 요약 한 줄을 내고, 실패가 하나라도 있으면 0이 아닌 코드로 끝난다.
#
# 실행: bash deploy/ci/test/image-exists-test.sh
set -euo pipefail

TEST_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SCRIPT="$TEST_DIR/../image-exists.sh"
HELPER="$TEST_DIR/fake-registry.mjs"
REAL_CURL=$(command -v curl)
IMAGE=antam2010/problem-notebook
TAG="sha-$(printf 'image-exists-test' | sha1sum | cut -c1-40)"
FAKE_USER=fake-actor
FAKE_TOKEN="faketoken${RANDOM}${RANDOM}${RANDOM}"
FAKE_BEARER="fakebearer${RANDOM}${RANDOM}${RANDOM}"

# 사례 하나 안에서만 쓰는 값. 사례는 저마다 하위 셸에서 돌아 서로 섞이지 않는다.
WORK=
REG_PID=
REG_PORT=

# 사례가 끝날 때(성공·실패 모두) 가짜 레지스트리를 멈추고 작업 폴더를 지운다. 정리는 앞 단계가 실패해도 끝까지 한다.
cleanup() {
  set +e
  stop_registry
  if [[ -n $WORK ]]; then rm -rf "$WORK"; fi
}

# 가짜 레지스트리를 띄우고 포트를 REG_PORT에 둔다. 인자: 토큰 응답 코드, 토큰 본문(ok|missing), 매니페스트 응답 코드
start_registry() {
  FAKE_USER=$FAKE_USER FAKE_TOKEN=$FAKE_TOKEN FAKE_BEARER=$FAKE_BEARER \
    TOKEN_STATUS=$1 TOKEN_BODY=$2 MANIFEST_STATUS=$3 \
    timeout 60 node "$HELPER" > "$WORK/registry.log" 2>&1 < /dev/null &
  REG_PID=$!
  local _
  for _ in $(seq 1 100); do
    REG_PORT=$(sed -n 's/^port=\([0-9][0-9]*\)$/\1/p' "$WORK/registry.log")
    if [[ -n $REG_PORT ]]; then return 0; fi
    sleep 0.05
  done
  return 1
}

stop_registry() {
  if [[ -n $REG_PID ]]; then
    kill "$REG_PID" 2> /dev/null
    wait "$REG_PID" 2> /dev/null
    REG_PID=
  fi
}

# 격리 환경을 만든다. 실행마다 지우지 않고 같은 사례 안에서는 이어 쓴다.
make_isolation() {
  mkdir -p "$WORK/home" "$WORK/tmp" "$WORK/bin"
  # 대역 본문의 $@ 등은 대역이 돌 때 풀려야 하므로 작은따옴표로 그대로 적는다.
  # shellcheck disable=SC2016
  printf '%s\n' \
    '#!/usr/bin/env bash' \
    'printf "%s\n" "#call" "$@" >> "$CURL_ARGS_LOG"' \
    'exec "$REAL_CURL" "$@"' > "$WORK/bin/curl"
  chmod +x "$WORK/bin/curl"
}

# 격리 환경에서 image-exists.sh를 부르고 종료 코드를 돌려준다. 인자: REGISTRY 값, REGISTRY_TOKEN 값,
# (선택) bash에 줄 옵션 하나(예: -x, 비우면 없음), (선택) GITHUB_OUTPUT 경로(기본 $WORK/gh-output)
# 토큰은 명령 인자가 아니라 환경으로만 넘긴다. 실행마다 출력 파일과 GITHUB_OUTPUT·GITHUB_ENV를 비운다.
run_script() {
  local bash_opts=() gh_output=${4:-$WORK/gh-output}
  if [[ -n ${3:-} ]]; then bash_opts=("$3"); fi
  : > "$WORK/gh-output"
  : > "$WORK/gh-env"
  rm -f "$WORK/curl-args.log"
  HOME="$WORK/home" TMPDIR="$WORK/tmp" GITHUB_OUTPUT="$gh_output" GITHUB_ENV="$WORK/gh-env" \
    PATH="$WORK/bin:$PATH" CURL_ARGS_LOG="$WORK/curl-args.log" REAL_CURL="$REAL_CURL" \
    REGISTRY_TOKEN="$2" REGISTRY_USER="$FAKE_USER" IMAGE="$IMAGE" TAG="$TAG" REGISTRY="$1" \
    timeout 20 bash "${bash_opts[@]}" "$SCRIPT" > "$WORK/stdout" 2> "$WORK/stderr"
}

# 누출 검사(AC-DEPLOY-017): 출력·GITHUB_OUTPUT·GITHUB_ENV·curl 인자 기록에 가짜 문자열이 없고,
# GITHUB_ENV가 비어 있고, 임시 HOME·TMPDIR에 새 파일이 없다.
check_no_leak() {
  local f
  for f in stdout stderr gh-output gh-env curl-args.log; do
    if [[ -e $WORK/$f ]] && grep -q -e "$FAKE_TOKEN" -e "$FAKE_BEARER" "$WORK/$f"; then
      echo "가짜 문자열이 $f에 있다"
      return 1
    fi
  done
  if [[ -s $WORK/gh-env ]]; then echo "GITHUB_ENV가 비어 있지 않다"; return 1; fi
  if [[ -n $(find "$WORK/home" "$WORK/tmp" -mindepth 1 -print -quit) ]]; then
    echo "임시 HOME·TMPDIR에 새 파일이 있다"
    return 1
  fi
}

# curl 대역 호출 횟수 검사. 토큰 단계에서 끝나면 1, 매니페스트 요청까지 가면 2다.
# 진짜 curl을 절대 경로로 부르는 등 대역을 거치지 않은 호출은 횟수가 모자라 걸린다. 인자: 기대 횟수
check_calls() {
  local want=$1 got=0
  if [[ -e $WORK/curl-args.log ]]; then got=$(grep -cx '#call' "$WORK/curl-args.log") || true; fi
  if [[ $got -ne $want ]]; then echo "curl 대역 호출 $got번(기대 $want)"; return 1; fi
}

# 결과 검사. 인자: 실제 종료 코드, 기대 종료 코드, 기대 상태 줄(정규식, 줄 전체), 기대 GITHUB_OUTPUT 내용
check_outcome() {
  local rc=$1 want_rc=$2 want_line=$3 want_output=$4 lines count
  lines=$(cat "$WORK/stdout" "$WORK/stderr")
  count=$(printf '%s\n' "$lines" | grep -c '')
  if [[ $rc -ne $want_rc ]]; then echo "종료 코드 $rc(기대 $want_rc): $lines"; return 1; fi
  if [[ $count -ne 1 ]]; then echo "출력이 한 줄이 아니다($count줄): $lines"; return 1; fi
  if [[ ! $lines =~ ^${want_line}$ ]]; then echo "상태 줄이 다르다: $lines"; return 1; fi
  if [[ $(cat "$WORK/gh-output") != "$want_output" ]]; then
    echo "GITHUB_OUTPUT이 다르다: $(cat "$WORK/gh-output")"
    return 1
  fi
}

# 응답 사례 하나(AC-DEPLOY-003). 인자: 토큰 응답 코드, 토큰 본문, 매니페스트 응답 코드(drop: 응답 없이 끊음),
# 기대 종료 코드, 기대 상태 줄(정규식), 기대 GITHUB_OUTPUT 내용, 기대 curl 대역 호출 횟수
response_case() {
  local rc=0
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  start_registry "$1" "$2" "$3" || { echo "가짜 레지스트리를 띄우지 못했다"; return 1; }
  run_script "http://127.0.0.1:$REG_PORT" "$FAKE_TOKEN" || rc=$?
  check_no_leak || return 1
  check_outcome "$rc" "$4" "$5" "$6" || return 1
  check_calls "$7" || return 1
}

# 있음 사례: 응답 검사에 더해, 토큰 범위·Basic 자격·bearer·Accept가 맞게 갔는지 가짜 레지스트리 기록으로 본다.
exists_case() {
  response_case 200 ok 200 0 'image-exists: http=200 exists=true' 'exists=true' 2 || return 1
  grep -Fqx "GET /token?scope=repository:$IMAGE:pull 200 auth=ok" "$WORK/registry.log" \
    || { echo "토큰 요청 기록이 다르다"; return 1; }
  grep -Fqx "HEAD /v2/$IMAGE/manifests/$TAG 200 auth=ok accept=ok" "$WORK/registry.log" \
    || { echo "매니페스트 요청 기록이 다르다"; return 1; }
}

# 리다이렉트 사례: 3xx는 따라가지 않고 오류다. 가짜 레지스트리에 HEAD 요청이 하나만 와야 한다.
redirect_case() {
  response_case 200 ok 307 1 'image-exists: error .*http=307.*' '' 2 || return 1
  [[ $(grep -c '^HEAD ' "$WORK/registry.log") -eq 1 ]] || { echo "리다이렉트를 따라갔다"; return 1; }
}

# 끊긴 매니페스트 요청 사례: 토큰은 받았지만 매니페스트 요청이 응답 없이 끊기면 curl 실패로 끝난다(없음으로 읽지 않는다).
# 요청이 맞는 자격으로 레지스트리에 닿은 뒤 끊겼는지 가짜 레지스트리 기록으로 본다.
drop_case() {
  response_case 200 ok drop 1 'image-exists: error 매니페스트 요청 curl 실패.*' '' 2 || return 1
  grep -Fqx "HEAD /v2/$IMAGE/manifests/$TAG drop auth=ok accept=ok" "$WORK/registry.log" \
    || { echo "매니페스트 요청이 끊긴 기록이 없다"; return 1; }
}

# 닫힌 포트 사례: 가짜 레지스트리를 띄워 포트를 받은 뒤 멈추고, 그 포트로 부른다.
closed_port_case() {
  local rc=0
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  start_registry 200 ok 200 || { echo "가짜 레지스트리를 띄우지 못했다"; return 1; }
  stop_registry
  run_script "http://127.0.0.1:$REG_PORT" "$FAKE_TOKEN" || rc=$?
  check_no_leak || return 1
  check_outcome "$rc" 1 'image-exists: error .*curl.*' '' || return 1
  check_calls 1 || return 1
}

# 사용법 오류 사례: curl을 부르기 전에 종료 코드 2로 끝난다. 인자: REGISTRY 값, REGISTRY_TOKEN 값
usage_case() {
  local rc=0
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  run_script "$1" "$2" || rc=$?
  check_no_leak || return 1
  check_outcome "$rc" 2 'image-exists: error .*' '' || return 1
  if [[ -e $WORK/curl-args.log ]]; then echo "curl을 불렀다"; return 1; fi
}

# 셸 추적 사례: 호출하는 쪽이 bash -x로 불러도 토큰·bearer가 추적 출력에 찍히지 않는다.
# 표준 오류에 추적 줄이 남으므로 check_outcome 대신 이 사례만의 결과 검사를 쓴다.
xtrace_case() {
  local rc=0 out
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  start_registry 200 ok 200 || { echo "가짜 레지스트리를 띄우지 못했다"; return 1; }
  run_script "http://127.0.0.1:$REG_PORT" "$FAKE_TOKEN" -x || rc=$?
  check_no_leak || return 1
  if [[ $rc -ne 0 ]]; then echo "종료 코드 $rc(기대 0): $(cat "$WORK/stdout" "$WORK/stderr")"; return 1; fi
  out=$(cat "$WORK/stdout")
  if [[ $out != 'image-exists: http=200 exists=true' ]]; then echo "표준 출력이 상태 줄 하나가 아니다: $out"; return 1; fi
  if [[ $(cat "$WORK/gh-output") != exists=true ]]; then
    echo "GITHUB_OUTPUT이 다르다: $(cat "$WORK/gh-output")"
    return 1
  fi
  # 추적이 실제로 켜졌는지(set -euo pipefail 줄이 찍혔는지)와, 표준 오류에 추적 줄 말고 다른 줄이 없는지 본다.
  grep -q 'set -euo pipefail' "$WORK/stderr" || { echo "셸 추적이 켜지지 않았다"; return 1; }
  if grep -qv '^+' "$WORK/stderr"; then echo "표준 오류에 추적 줄이 아닌 줄이 있다: $(cat "$WORK/stderr")"; return 1; fi
  check_calls 2 || return 1
}

# GITHUB_OUTPUT에 쓰지 못하는 사례: GITHUB_OUTPUT이 폴더를 가리키면 판정 뒤의 쓰기에서 원인 줄로 실패하고 상태 줄을 내지 않는다.
# 셸의 리다이렉트 오류 줄이 먼저 나오므로 표준 오류의 마지막 줄을 본다.
gh_output_dir_case() {
  local rc=0 last
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  mkdir "$WORK/gh-output.d" || { echo "폴더를 만들지 못했다"; return 1; }
  start_registry 200 ok 200 || { echo "가짜 레지스트리를 띄우지 못했다"; return 1; }
  run_script "http://127.0.0.1:$REG_PORT" "$FAKE_TOKEN" '' "$WORK/gh-output.d" || rc=$?
  check_no_leak || return 1
  last=$(tail -n 1 "$WORK/stderr")
  if [[ $rc -ne 1 ]]; then echo "종료 코드 $rc(기대 1): $(cat "$WORK/stdout" "$WORK/stderr")"; return 1; fi
  if [[ $last != 'image-exists: error GITHUB_OUTPUT에 쓰지 못했다' ]]; then echo "마지막 줄이 다르다: $last"; return 1; fi
  if [[ -s $WORK/stdout ]]; then echo "상태 줄을 냈다: $(cat "$WORK/stdout")"; return 1; fi
  if [[ -n $(find "$WORK/gh-output.d" -mindepth 1 -print -quit) ]]; then echo "GITHUB_OUTPUT 폴더에 무언가 생겼다"; return 1; fi
  check_calls 2 || return 1
}

# 격리 사례(AC-DEPLOY-017): 있음·없음·오류를 같은 격리 환경에서 차례로 부른 뒤,
# 표지 파일보다 새 파일 가운데 가짜 문자열이 든 것을 임시 HOME·TMPDIR·/tmp에서 찾는다(결과가 없어야 한다).
# 검색이 실제로 새 파일을 보는지는 표지 뒤에 만든 대조 파일이 같은 꼴의 검색에 걸리는지로 확인한다.
isolation_case() {
  local mark found canary rc status want_rc want_line want_output
  WORK=$(mktemp -d) || { echo "mktemp 실패"; return 1; }
  trap cleanup EXIT
  make_isolation
  mark="$WORK/mark"
  : > "$mark"
  for status in 200 404 500; do
    case $status in
      200) want_rc=0 want_line='image-exists: http=200 exists=true' want_output='exists=true' ;;
      404) want_rc=0 want_line='image-exists: http=404 exists=false' want_output='exists=false' ;;
      500) want_rc=1 want_line='image-exists: error .*http=500.*' want_output='' ;;
    esac
    rc=0
    start_registry 200 ok "$status" || { echo "가짜 레지스트리를 띄우지 못했다"; return 1; }
    run_script "http://127.0.0.1:$REG_PORT" "$FAKE_TOKEN" || rc=$?
    stop_registry
    check_no_leak || { echo "($status)"; return 1; }
    check_outcome "$rc" "$want_rc" "$want_line" "$want_output" || { echo "($status)"; return 1; }
    check_calls 2 || { echo "($status)"; return 1; }
  done
  found=$(find "$WORK/home" "$WORK/tmp" /tmp -newer "$mark" -type f \
    -exec grep -l -e "$FAKE_TOKEN" -e "$FAKE_BEARER" {} + 2> /dev/null)
  if [[ -n $found ]]; then echo "가짜 문자열이 든 새 파일이 있다: $found"; return 1; fi
  canary="canary${RANDOM}${RANDOM}${RANDOM}"
  printf '%s\n' "$canary" > "$WORK/tmp/canary"
  found=$(find "$WORK/home" "$WORK/tmp" /tmp -newer "$mark" -type f \
    -exec grep -l -e "$canary" {} + 2> /dev/null | sort -u)
  if [[ $found != "$WORK/tmp/canary" ]]; then echo "대조 파일이 검색에 걸리지 않았다: $found"; return 1; fi
}

pass=0
fail=0

# 사례 하나를 하위 셸에서 돌리고 PASS 또는 FAIL 한 줄을 낸다. 인자: 사례 이름, 함수와 인자
run_case() {
  local name=$1 reason
  shift
  if reason=$("$@" 2>&1); then
    echo "PASS: $name"
    pass=$((pass + 1))
  else
    echo "FAIL: $name: ${reason//$'\n'/ | }"
    fail=$((fail + 1))
  fi
}

# AC-DEPLOY-003 여덟 경우. response_case의 마지막 인자는 curl 대역 호출 횟수다(토큰을 받으면 2, 토큰 단계에서 끝나면 1).
run_case manifest-200 exists_case
run_case manifest-404 response_case 200 ok 404 0 'image-exists: http=404 exists=false' 'exists=false' 2
run_case manifest-401 response_case 200 ok 401 1 'image-exists: error .*http=401.*' '' 2
run_case manifest-403 response_case 200 ok 403 1 'image-exists: error .*http=403.*' '' 2
run_case manifest-429 response_case 200 ok 429 1 'image-exists: error .*http=429.*' '' 2
run_case manifest-500 response_case 200 ok 500 1 'image-exists: error .*http=500.*' '' 2
run_case token-401 response_case 401 ok 200 1 'image-exists: error .*토큰.*http=401.*' '' 1
run_case closed-port closed_port_case
# 분기 보충: 리다이렉트를 따라가지 않음, token 없는 토큰 응답, 사용법 오류 둘(토큰 없음, 루프백 밖의 http)
# 사용법 오류는 curl을 부르기 전에 끝나므로 example.invalid에 연결하지 않는다.
run_case manifest-307-no-follow redirect_case
run_case token-body-missing response_case 200 missing 200 1 'image-exists: error .*token.*' '' 1
run_case usage-missing-token usage_case 'http://127.0.0.1' ''
run_case usage-plain-http usage_case 'http://example.invalid' "$FAKE_TOKEN"
# 분기 보충: 매니페스트 요청의 전송 오류, 셸 추적, GITHUB_OUTPUT 쓰기 실패
run_case 'manifest-drop (응답 없이 끊긴 매니페스트 요청)' drop_case
run_case 'xtrace (bash -x로 불러도 토큰이 찍히지 않음)' xtrace_case
run_case 'gh-output-dir (GITHUB_OUTPUT에 쓰지 못함)' gh_output_dir_case
# AC-DEPLOY-017 격리 검색
run_case 'isolation-200-404-500 (find 결과 0건, 대조 파일 검출)' isolation_case

echo "요약: 통과 $pass, 실패 $fail"
[[ $fail -eq 0 ]]
