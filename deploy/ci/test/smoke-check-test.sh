#!/usr/bin/env bash
# 확인 코드 시험(acceptance.md AC-DEPLOY-023, design.md §3.5).
#
# 실제 deploy/k3s/smoke-job.yaml에서 확인 코드(smoke 컨테이너의 args[0])만 yq로 꺼내 node -e로 돌린다. 코드는 고치지 않고,
# 시도 횟수(6)·시도별 제한 시간(5초)·다시 시도 간격(3초)은 코드의 값을 그대로 쓴다. 확인 대상 주소는 매니페스트에서 읽지 않고
# 매니페스트가 이름을 정한 환경 변수(SMOKE_CLUSTER_HEALTH_URL·SMOKE_PUBLIC_HEALTH_URL·SMOKE_LOGIN_URL)로 주입한다.
# 대상은 로컬 시험 서버(smoke-server.mjs, 127.0.0.1의 임의 포트)다. 서버는 경로별 요청 수를 세고, 실패 응답의 본문과 헤더에
# 표지 문자열을 넣는다. 실행마다 경로 앞에 /r<번호>/를 붙여 실행끼리 수가 섞이지 않게 한다.
#
# 실행 열네 번(AC-DEPLOY-023)과 보충 하나:
#   실패 열두 번: 본문 다름 ⓐⓑ, 503 ⓐⓑⓒ, 404 ⓐⓑⓒ, 닫힌 포트 ⓐⓑⓒ, 30초 응답 지연 ⓑ
#     통과 조건: 0이 아닌 종료 코드, 겨냥한 확인 앞의 확인마다 "smoke: ok" 줄, 겨냥한 확인의 "smoke: FAIL <이름>:" 줄 하나,
#     그 밖의 줄 없음, 표준 출력·표준 오류에 표지 없음. HTTP로 답하는 실패와 응답 지연은 겨냥한 경로의 요청이 6번,
#     응답 지연은 60초 안에 끝난다.
#   정상 두 번: ⓒ에만 본문 다름(로그인 확인은 상태 코드만 본다), 세 확인 모두 정상. 종료 코드 0, "smoke: ok" 줄 셋.
#   보충: 환경 변수가 없으면 종료 코드 2와 "smoke: error missing-env".
# 실패 실행 하나가 15초 이상(6번 시도와 3초 간격 다섯 번), 응답 지연은 약 45초라 전체는 약 4분이다.
#
# 실행: bash deploy/ci/test/smoke-check-test.sh
set -euo pipefail

TEST_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
REPO=$(cd "$TEST_DIR/../../.." && pwd)
JOB="$REPO/deploy/k3s/smoke-job.yaml"
HELPER="$TEST_DIR/smoke-server.mjs"
MARKER="smokemarker${RANDOM}${RANDOM}${RANDOM}"
NAMES=(cluster-health public-health login-page)

pass=0
fail=0
WORK=''
SRV_PID=''
SRV_PORT=''

# 시험이 끝날 때(성공·실패 모두) 서버를 멈추고 작업 폴더를 지운다
cleanup() {
  set +e
  if [[ -n $SRV_PID ]]; then
    kill "$SRV_PID" 2> /dev/null
    wait "$SRV_PID" 2> /dev/null
  fi
  if [[ -n $WORK ]]; then rm -rf "$WORK"; fi
}
trap cleanup EXIT

run_case() { # $1 = 사례 이름, 나머지 = 사례를 돌리는 명령
  local name=$1 reason
  shift
  if reason=$("$@" 2>&1); then
    echo "PASS: $name${reason:+: ${reason//$'\n'/ | }}"
    pass=$((pass + 1))
  else
    echo "FAIL: $name: ${reason//$'\n'/ | }"
    fail=$((fail + 1))
  fi
}

# 서버 하나를 띄우고 PID를 NEW_PID, 포트를 NEW_PORT에 둔다(포트를 못 읽으면 NEW_PORT는 빈 값). 인자: 기록 파일
start_server() {
  local log=$1 _
  MARKER=$MARKER timeout 900 node "$HELPER" > "$log" 2>&1 < /dev/null &
  NEW_PID=$!
  NEW_PORT=''
  for _ in $(seq 1 100); do
    NEW_PORT=$(sed -n 's/^port=\([0-9][0-9]*\)$/\1/p' "$log")
    if [[ -n $NEW_PORT ]]; then return 0; fi
    sleep 0.05
  done
  return 1
}

# 경로가 받은 요청 수(서버의 /__counts는 세지 않는다)
count() { # $1 = 경로
  local counts
  counts=$(curl -sS --max-time 5 "http://127.0.0.1:$SRV_PORT/__counts") || return 1
  jq -r --arg p "$1" '.[$p] // 0' <<< "$counts"
}

# 확인 코드를 한 번 돌린다. 인자: 실행 번호, 세 확인의 대상(ok|mismatch|unavailable|missing|slow|closed)
# 결과: $WORK/r<번호>.out·.err, 종료 코드는 RC, 걸린 초는 ELAPSED
run_smoke() {
  local n=$1 i start kinds urls=()
  shift
  kinds=("$@")
  for i in 0 1 2; do
    case ${kinds[i]} in
      closed) urls+=("http://127.0.0.1:$CLOSED_PORT/r$n/closed-$i") ;;
      *) urls+=("http://127.0.0.1:$SRV_PORT/r$n/${kinds[i]}-$i") ;;
    esac
  done
  RC=0
  start=$(date +%s)
  SMOKE_CLUSTER_HEALTH_URL=${urls[0]} SMOKE_PUBLIC_HEALTH_URL=${urls[1]} SMOKE_LOGIN_URL=${urls[2]} \
    timeout 120 node -e "$CODE" > "$WORK/r$n.out" 2> "$WORK/r$n.err" < /dev/null || RC=$?
  ELAPSED=$(($(date +%s) - start))
}

# 표지가 출력에 없는지 본다
check_no_marker() { # $1 = 실행 번호
  if grep -q "$MARKER" "$WORK/r$1.out" "$WORK/r$1.err"; then
    echo "응답 본문이나 헤더(표지)가 출력에 있다"
    return 1
  fi
}

# 실패 실행. 인자: 실행 번호, 겨냥한 확인 번호(0 ⓐ, 1 ⓑ, 2 ⓒ), 대상(mismatch|unavailable|missing|slow|closed)
fail_case() {
  local n=$1 t=$2 kind=$3 targets=(ok ok ok) want=() got i c
  targets[t]=$kind
  run_smoke "$n" "${targets[@]}"
  check_no_marker "$n" || return 1
  if [[ $RC -eq 0 ]]; then echo "종료 코드 0(실패해야 한다): $(cat "$WORK/r$n.out")"; return 1; fi
  for ((i = 0; i < t; i++)); do want+=("smoke: ok ${NAMES[i]} attempts=1"); done
  mapfile -t got < "$WORK/r$n.out"
  if [[ ${#got[@]} -ne $((t + 1)) ]]; then echo "출력 줄 수 ${#got[@]}(기대 $((t + 1))): ${got[*]}"; return 1; fi
  for ((i = 0; i < t; i++)); do
    if [[ ${got[i]} != "${want[i]}" ]]; then echo "${i}번째 줄이 다르다: ${got[i]}"; return 1; fi
  done
  if [[ ${got[t]} != "smoke: FAIL ${NAMES[t]}: "* ]]; then echo "실패 줄이 겨냥한 확인(${NAMES[t]})이 아니다: ${got[t]}"; return 1; fi
  case $kind in
    closed) ;;
    *)
      c=$(count "/r$n/$kind-$t") || { echo "요청 수를 읽지 못했다"; return 1; }
      if [[ $c -ne 6 ]]; then echo "겨냥한 경로의 요청 $c번(기대 6)"; return 1; fi
      ;;
  esac
  # 다시 시도 다섯 번 사이마다 3초를 기다리므로 실패 실행은 15초보다 짧을 수 없다(닫힌 포트처럼 요청 수를 셀 수 없는 실행도 본다)
  if [[ $ELAPSED -lt 15 ]]; then echo "실패 실행이 ${ELAPSED}초에 끝났다(다시 시도 간격을 모두 쓰면 15초 이상)"; return 1; fi
  if [[ $kind == slow && $ELAPSED -gt 60 ]]; then echo "응답 지연 실행이 ${ELAPSED}초 걸렸다(60초 넘음)"; return 1; fi
  echo "rc=$RC, ${ELAPSED}초, ${got[t]}${c:+, 요청 ${c}번}"
}

# 정상 실행. 인자: 실행 번호, 세 확인의 대상
ok_case() {
  local n=$1 got i
  shift
  run_smoke "$n" "$@"
  check_no_marker "$n" || return 1
  if [[ $RC -ne 0 ]]; then echo "종료 코드 $RC(기대 0): $(cat "$WORK/r$n.out")"; return 1; fi
  mapfile -t got < "$WORK/r$n.out"
  if [[ ${#got[@]} -ne 3 ]]; then echo "출력 줄 수 ${#got[@]}(기대 3): ${got[*]}"; return 1; fi
  for i in 0 1 2; do
    if [[ ${got[i]} != "smoke: ok ${NAMES[i]} attempts=1" ]]; then echo "${i}번째 줄이 다르다: ${got[i]}"; return 1; fi
  done
  echo "rc=0, ${got[*]}"
}

# 환경 변수 없음(보충). 시도하지 않고 바로 끝난다
missing_env_case() {
  local rc=0 out
  out=$(env -u SMOKE_CLUSTER_HEALTH_URL -u SMOKE_PUBLIC_HEALTH_URL -u SMOKE_LOGIN_URL timeout 20 node -e "$CODE" 2>&1 < /dev/null) || rc=$?
  if [[ $rc -ne 2 || $out != 'smoke: error missing-env '* ]]; then echo "rc=$rc: $out"; return 1; fi
  echo "rc=2, $out"
}

WORK=$(mktemp -d)
CODE=$(yq '.spec.template.spec.containers[] | select(.name == "smoke") | .args[0] // ""' "$JOB")
if [[ -z ${CODE//[[:space:]]/} ]]; then
  echo "FAIL: 확인 코드: smoke-job.yaml에서 확인 코드를 꺼내지 못했다"
  exit 1
fi
if ! start_server "$WORK/server.log"; then
  SRV_PID=$NEW_PID # 정리 때 멈추게 한다
  echo "FAIL: 시험 서버: smoke-server.mjs를 띄우지 못했다: $(sed -n '1p' "$WORK/server.log")"
  exit 1
fi
SRV_PID=$NEW_PID
SRV_PORT=$NEW_PORT
# 닫힌 포트: 서버를 하나 더 띄워 포트를 받은 뒤 멈춘다. 멈춘 서버의 종료 코드(신호)는 기록만 하고 판정에 쓰지 않는다
started=0
start_server "$WORK/closed.log" && started=1
CLOSED_PORT=$NEW_PORT
closed_rc=0
if kill "$NEW_PID" 2> /dev/null; then
  wait "$NEW_PID" 2> /dev/null || closed_rc=$?
fi
if [[ $started -ne 1 ]]; then
  echo "FAIL: 시험 서버: 닫힌 포트용 서버를 띄우지 못했다(rc=$closed_rc)"
  exit 1
fi
echo "시험 서버 port=$SRV_PORT, 닫힌 포트 port=$CLOSED_PORT"

run_case "1 본문 다름 ⓐ cluster-health" fail_case 1 0 mismatch
run_case "2 본문 다름 ⓑ public-health" fail_case 2 1 mismatch
run_case "3 503 ⓐ cluster-health" fail_case 3 0 unavailable
run_case "4 503 ⓑ public-health" fail_case 4 1 unavailable
run_case "5 503 ⓒ login-page" fail_case 5 2 unavailable
run_case "6 404 ⓐ cluster-health" fail_case 6 0 missing
run_case "7 404 ⓑ public-health" fail_case 7 1 missing
run_case "8 404 ⓒ login-page" fail_case 8 2 missing
run_case "9 닫힌 포트 ⓐ cluster-health" fail_case 9 0 closed
run_case "10 닫힌 포트 ⓑ public-health" fail_case 10 1 closed
run_case "11 닫힌 포트 ⓒ login-page" fail_case 11 2 closed
run_case "12 30초 응답 지연 ⓑ public-health" fail_case 12 1 slow
run_case "13 정상: ⓒ에만 본문 다름" ok_case 13 ok ok mismatch
run_case "14 정상: 모두 정상" ok_case 14 ok ok ok
run_case "보충: 환경 변수 없음" missing_env_case

echo "요약: 통과 $pass, 실패 $fail"
[[ $fail -eq 0 ]]
