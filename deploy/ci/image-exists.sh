#!/usr/bin/env bash
# 빌드 전 이미지 존재 확인(design.md §3.8, DR-10). CD 게시 잡의 존재 확인 단계와 deploy/ci/test/의 시험이 부른다.
#
# 레지스트리 v2 규약으로 묻는다. ① $REGISTRY/token에서 Basic 인증으로 repository:$IMAGE:pull 범위의 bearer 토큰을 받고,
# ② 그 토큰으로 HEAD /v2/$IMAGE/manifests/$TAG를 보낸다. 리다이렉트는 따라가지 않는다.
# 입력(환경 변수): REGISTRY_TOKEN, REGISTRY_USER(github.actor), IMAGE, TAG, REGISTRY(기본 https://ghcr.io)
# 출력: 상태 줄 하나. 성공하면 표준 출력에 "image-exists: http=<코드> exists=<true|false>"를 쓰고
#   $GITHUB_OUTPUT에 exists=<true|false> 한 줄을 더한다. 실패하면 표준 오류에 "image-exists: error <원인>"만 쓴다.
# 종료 코드: 0 = 200(있음) 또는 404(없음), 1 = 그 밖의 모든 경우, 2 = 사용법 오류
# 쓰는 도구는 bash, curl, coreutils뿐이다(spec.md A9). 자격 증명은 curl 설정으로 만들어 파이프(표준 입력)로만 넘긴다.
#
# @MX:WARN: [AUTO] 200만 있음, 404만 없음이고 그 밖은 모두 실패다. 토큰과 bearer 토큰을 파일·$GITHUB_ENV·$GITHUB_OUTPUT·출력·명령 인자에 두지 않는다.
# @MX:REASON: 오류를 없음으로 읽으면 있는 태그를 덮을 수 있고, 있음으로 읽으면 없는 이미지를 재사용하려다 실패한다. 토큰이 남으면 빌드 단계가 볼 수 있다(REQ-DEPLOY-003·015).
# @MX:SPEC: SPEC-DEPLOY-001
set -euo pipefail
set +x # 호출하는 쪽이 셸 추적을 켰어도 토큰이 찍히지 않게 끈다

fail() {
  echo "image-exists: error $*" >&2
  exit 1
}

usage() {
  echo "image-exists: error 사용법: $*" >&2
  exit 2
}

REGISTRY=${REGISTRY:-https://ghcr.io}

# 입력 검사. 자격 증명과 이름은 curl 설정 줄과 주소에 들어가므로 따옴표·공백·줄바꿈이 없는 문자만 받는다.
# 평문 http는 시험용 루프백(127.0.0.1)에만 허용한다.
registry_re='^(https://[A-Za-z0-9.-]+|http://127\.0\.0\.1)(:[0-9]+)?$'
user_re='^[][A-Za-z0-9._-]+$'
cred_re='^[A-Za-z0-9._~+/=-]+$'
image_re='^[a-z0-9][a-z0-9._/-]*$'
tag_re='^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$'
[[ ${REGISTRY_TOKEN:-} =~ $cred_re ]] || usage "REGISTRY_TOKEN이 비었거나 받지 않는 문자가 있다"
[[ ${REGISTRY_USER:-} =~ $user_re ]] || usage "REGISTRY_USER가 비었거나 받지 않는 문자가 있다"
[[ ${IMAGE:-} =~ $image_re ]] || usage "IMAGE가 비었거나 형식이 다르다"
[[ ${TAG:-} =~ $tag_re ]] || usage "TAG가 비었거나 형식이 다르다"
[[ $REGISTRY =~ $registry_re ]] || usage "REGISTRY는 https://<호스트>[:<포트>] 또는 http://127.0.0.1[:<포트>]이다"

# -q는 첫 인자여야 .curlrc를 읽지 않는다. -S를 쓰지 않아 curl 자체 오류 문구가 상태 줄에 섞이지 않는다.
curl_opts=(-q -s --connect-timeout 10 --max-time 30)
accept='application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json'

# ① bearer 토큰 발급. 응답 본문 뒤에 줄바꿈과 상태 코드를 붙여 받는다.
rc=0
resp=$(printf 'user = "%s:%s"\n' "$REGISTRY_USER" "$REGISTRY_TOKEN" |
  curl "${curl_opts[@]}" -K - -w '\n%{http_code}' "$REGISTRY/token?scope=repository:$IMAGE:pull") || rc=$?
[[ $rc -eq 0 ]] || fail "토큰 요청 curl 실패 rc=$rc"
code=${resp##*$'\n'}
[[ $code == 200 ]] || fail "토큰 발급 실패 http=$code"
token_re='"token"[[:space:]]*:[[:space:]]*"([A-Za-z0-9._~+/=-]+)"'
[[ ${resp%$'\n'*} =~ $token_re ]] || fail "토큰 응답에 token이 없다"
bearer=${BASH_REMATCH[1]}

# ② 매니페스트 HEAD. 200과 404만 판정하고, 3xx를 포함한 나머지는 모두 실패다.
rc=0
code=$(printf 'header = "Authorization: Bearer %s"\n' "$bearer" |
  curl "${curl_opts[@]}" -K - --head -o /dev/null -w '%{http_code}' -H "Accept: $accept" \
    "$REGISTRY/v2/$IMAGE/manifests/$TAG") || rc=$?
[[ $rc -eq 0 ]] || fail "매니페스트 요청 curl 실패 rc=$rc"
case $code in
  200) exists=true ;;
  404) exists=false ;;
  *) fail "매니페스트 확인 실패 http=$code" ;;
esac

if [[ -n ${GITHUB_OUTPUT:-} ]]; then
  printf 'exists=%s\n' "$exists" >> "$GITHUB_OUTPUT" || fail "GITHUB_OUTPUT에 쓰지 못했다"
fi
echo "image-exists: http=$code exists=$exists"
