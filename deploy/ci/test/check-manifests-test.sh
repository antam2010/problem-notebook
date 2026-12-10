#!/usr/bin/env bash
# deploy/ci/check-manifests.sh 시험(design.md §3.8, acceptance.md §1·§5.1)
#
# 사례마다 저장소의 실제 파일(deploy/k3s/, deploy/argocd/, .github/workflows/)을 새 임시 폴더에 복사하고,
# 위반 사례는 정확히 한 곳만 바꾼다. 사례 파일은 저장소에 두지 않는다.
#   위반 사례 통과: 바뀐 줄 수가 기대와 같고, 종료 코드가 1이며, "check-manifests: FAIL <규칙>:" 줄이 있고,
#     FAIL 줄이 모두 그 규칙 이름이다.
#   정상 사례 통과: 종료 코드 0, FAIL 줄 없음, "check-manifests: ok" 줄 있음.
#   모든 사례: 검사 스크립트가 임시 파일을 남기지 않는다(사례마다 빈 TMPDIR을 주고 끝난 뒤 비었는지 본다).
#   PASS 줄에는 관찰한 차이(지운 줄·더한 줄 수)와, 위반 사례면 그 규칙의 첫 FAIL 줄을 붙인다.
# 보충 사례 둘은 구조 검사를 본다: decide 조건의 순서·공백만 바꾸면 통과하고, 조건 글자는 그대로 두고
#   다른 묶음으로 옮기면 wf-decide로 거절된다(글자만 찾는 검사는 이 사례를 통과시킨다).
# 네트워크: 검사 스크립트를 부를 때 프록시를 닫힌 루프백 포트로 돌려, 원격을 받으러 나가도 바로 실패하게 한다.
# 실행: bash deploy/ci/test/check-manifests-test.sh
set -euo pipefail

TEST_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
REPO=$(cd "$TEST_DIR/../../.." && pwd)
CHECK="$REPO/deploy/ci/check-manifests.sh"
NOPROXY=http://127.0.0.1:9

pass=0
fail=0
WORK=''
WTMP=''

cleanup() {
  set +e
  if [[ -n $WORK ]]; then rm -rf "$WORK"; fi
  if [[ -n $WTMP ]]; then rm -rf "$WTMP"; fi
}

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

# 실제 파일을 새 임시 폴더에 복사한다. WORK는 사례의 저장소 루트, WTMP는 검사 스크립트의 TMPDIR이다
new_case() {
  WORK=$(mktemp -d) && WTMP=$(mktemp -d) &&
    mkdir -p "$WORK/deploy" "$WORK/.github" &&
    cp -R "$REPO/deploy/k3s" "$REPO/deploy/argocd" "$WORK/deploy/" &&
    cp -R "$REPO/.github/workflows" "$WORK/.github/"
}

# 두 파일의 차이를 "-<지운 줄 수> +<더한 줄 수>"로 낸다
changed_lines() {
  local out rc=0 l hunk=0 del=0 add=0
  out=$(diff -U0 "$1" "$2") || rc=$?
  if [[ $rc -gt 1 ]]; then
    echo "diff 오류 rc=$rc"
    return 1
  fi
  while IFS= read -r l; do
    if [[ $l == '@@'* ]]; then
      hunk=1
    elif [[ $hunk -eq 1 && $l == -* ]]; then
      del=$((del + 1))
    elif [[ $hunk -eq 1 && $l == +* ]]; then
      add=$((add + 1))
    fi
  done <<< "$out"
  echo "-$del +$add"
}

# 사례 파일 하나를 sed로 바꾼다. 지운 줄·더한 줄 수가 기대와 다르면 실패한다
edit() { # $1 = 상대 경로, $2 = 기대한 차이("-<지운 줄> +<더한 줄>"), 나머지 = sed 인자
  local rel=$1 want=$2 got
  shift 2
  cp "$WORK/$rel" "$WTMP/before" || return 1
  sed "$@" "$WTMP/before" > "$WORK/$rel" || return 1
  got=$(changed_lines "$WTMP/before" "$WORK/$rel") || return 1
  rm -f "$WTMP/before"
  if [[ $got != "$want" ]]; then
    echo "$rel: 차이 $got(기대 $want)"
    return 1
  fi
  echo "차이 $got"
}

# 사례 파일 끝에 표준 입력의 줄을 더한다. 차이가 기대와 다르면 실패한다
append() { # $1 = 상대 경로, $2 = 기대한 차이("-0 +<더한 줄>")
  local rel=$1 want=$2 got
  cp "$WORK/$rel" "$WTMP/before" || return 1
  cat >> "$WORK/$rel" || return 1
  got=$(changed_lines "$WTMP/before" "$WORK/$rel") || return 1
  rm -f "$WTMP/before"
  if [[ $got != "$want" ]]; then
    echo "$rel: 차이 $got(기대 $want)"
    return 1
  fi
  echo "차이 $got"
}

# 검사 스크립트를 돌린다. 출력(표준 출력과 표준 오류)은 OUT, 종료 코드는 RC에 둔다
run_check() { # 인자 = 검사 스크립트 인자
  local left
  RC=0
  OUT=$(TMPDIR=$WTMP HTTPS_PROXY=$NOPROXY HTTP_PROXY=$NOPROXY https_proxy=$NOPROXY http_proxy=$NOPROXY \
    ALL_PROXY=$NOPROXY NO_PROXY='' no_proxy='' GIT_TERMINAL_PROMPT=0 \
    timeout 120 bash "$CHECK" "$@" 2>&1) || RC=$?
  left=$(find "$WTMP" -mindepth 1 -print -quit)
  if [[ -n $left ]]; then
    echo "검사 스크립트가 남긴 임시 파일: ${left#"$WTMP"/}"
    return 1
  fi
}

# 위반 판정: 종료 코드 1, 그 규칙의 FAIL 줄이 있고 다른 규칙의 FAIL 줄이 없다.
# 규칙을 공백으로 여럿 주면 규칙마다 FAIL 줄이 있어야 하고, 그 밖의 규칙의 줄은 없어야 한다(한 줄 바꿈이 두 규칙을 어길 때)
expect_fail() { # $1 = 규칙(여럿이면 공백으로 나눈다)
  local rule l n other='' summary=''
  run_check "$WORK" || return 1
  while IFS= read -r l; do
    if [[ $l == 'check-manifests: FAIL '* ]]; then
      rule=${l#check-manifests: FAIL }
      rule=${rule%%:*}
      if [[ " $1 " != *" $rule "* ]]; then other=$l; fi
    fi
  done <<< "$OUT"
  for rule in $1; do
    n=$(grep -c -F "check-manifests: FAIL $rule: " <<< "$OUT") || n=0
    if [[ $n -eq 0 ]]; then
      echo "FAIL $rule 줄 없음(rc=$RC): $OUT"
      return 1
    fi
    summary+="${summary:+, }$rule 줄 ${n}개"
  done
  if [[ -n $other ]]; then
    echo "다른 규칙의 줄: $other"
    return 1
  fi
  if [[ $RC -ne 1 ]]; then
    echo "종료 코드 $RC(기대 1): $OUT"
    return 1
  fi
  rule=${1%% *}
  echo "rc=1, $summary, 첫 줄 \"$(grep -m1 -F "check-manifests: FAIL $rule: " <<< "$OUT")\""
}

# 정상 판정: 종료 코드 0, FAIL 줄 없음, ok 줄 있음
expect_ok() { # 인자 = 검사 스크립트 인자
  run_check "$@" || return 1
  if [[ $RC -ne 0 || $OUT == *'check-manifests: FAIL '* || $OUT != *'check-manifests: ok'* ]]; then
    echo "rc=$RC: $OUT"
    return 1
  fi
}

# 사용법 오류 판정: 종료 코드 2와 error 줄
expect_usage() { # 인자 = 검사 스크립트 인자
  run_check "$@" || return 1
  if [[ $RC -ne 2 || $OUT != *'check-manifests: error '* || $OUT == *'check-manifests: ok'* ]]; then
    echo "rc=$RC: $OUT"
    return 1
  fi
}

# 위반 사례: 파일 하나를 sed로 한 곳만 바꾸고 그 규칙으로 거절되는지 본다
violate() ( # $1 = 규칙, $2 = 상대 경로, $3 = 기대한 차이("-<지운 줄> +<더한 줄>"), 나머지 = sed 인자
  rule=$1 rel=$2 want=$3
  shift 3
  trap cleanup EXIT
  new_case || return 1
  edit "$rel" "$want" "$@" || return 1
  expect_fail "$rule"
)

# 정상 사례: 파일 하나를 sed로 한 곳만 바꾸고 통과하는지 본다
accept() ( # $1 = 상대 경로, $2 = 기대한 차이("-<지운 줄> +<더한 줄>"), 나머지 = sed 인자
  rel=$1 want=$2
  shift 2
  trap cleanup EXIT
  new_case || return 1
  edit "$rel" "$want" "$@" || return 1
  expect_ok "$WORK"
)

# 사례의 application.yaml에서 syncPolicy 블록을 지워 처음 상태(design.md §3.4)로 만든다.
# 실제 파일은 두 상태 가운데 어느 쪽이든 될 수 있어(M4 4-5에서 켜고 K2로 끈다) 사례는 늘 여기서 출발한다
disable_sync() {
  local app="$WORK/deploy/argocd/application.yaml" sp
  sed -i '/^  syncPolicy:$/,/^ \{0,2\}[^ ]/{/^  syncPolicy:$/d;/^    /d;}' "$app" || return 1
  sp=$(yq '.spec.syncPolicy' "$app") || return 1
  if [[ $sp != null ]]; then
    echo "syncPolicy를 지우지 못했다: $sp"
    return 1
  fi
}

# 처음 상태에 M4 4-5의 켠 뒤 상태(design.md §3.4, AC-DEPLOY-013 ㉯)만 더한다
enable_sync() {
  disable_sync || return 1
  append deploy/argocd/application.yaml "-0 +10" << 'EOF'
  syncPolicy:
    automated:
      selfHeal: true
      prune: false
    retry:
      limit: 3
      backoff:
        duration: 30s
        factor: 2
        maxDuration: 5m
EOF
}

# --- 정상 사례 ---

# 실제 저장소 파일 전체. 인자 없이 저장소 루트에서 돌린다
case_repo() (
  trap cleanup EXIT
  WTMP=$(mktemp -d) || return 1
  cd "$REPO" || return 1
  expect_ok
)

# cd.yml에 latest와 :latest가 든 한국어 주석 줄만 더한다(AC-DEPLOY-003 ㉯)
case_latest_comment() (
  trap cleanup EXIT
  new_case || return 1
  append .github/workflows/cd.yml "-0 +1" <<< '# 시험용 주석: 이미지 태그에 latest나 :latest를 쓰지 않는다' || return 1
  expect_ok "$WORK"
)

# decide의 자동 조건 순서와 공백만 바꾼다(구조 검사가 글자 순서에 매이지 않는지 본다)
case_decide_reordered() (
  trap cleanup EXIT
  new_case || return 1
  edit .github/workflows/cd.yml "-2 +1" \
    -e 's/^      (github\.event_name == .workflow_run.$/      ( github.event.workflow_run.event == '"'"'push'"'"' \&\&   github.event_name == '"'"'workflow_run'"'"'/' \
    -e '/^      && github\.event\.workflow_run\.event == .push.$/d' || return 1
  expect_ok "$WORK"
)

# application.yaml 처음 상태(AC-DEPLOY-013 ㉮). 실제 파일 그대로의 검사는 case_repo가 한다
case_app_initial() (
  trap cleanup EXIT
  new_case || return 1
  disable_sync || return 1
  expect_ok "$WORK"
)

# application.yaml 켠 뒤 상태(AC-DEPLOY-013 ㉯)
case_app_enabled() (
  trap cleanup EXIT
  new_case || return 1
  enable_sync || return 1
  expect_ok "$WORK"
)

# appproject.yaml에 빈 namespaceResourceBlacklist만 더한다(아무것도 막지 않아 경계가 그대로다)
case_ap_empty_blacklist() (
  trap cleanup EXIT
  new_case || return 1
  edit deploy/argocd/appproject.yaml "-0 +1" -e 's/^spec:$/spec:\n  namespaceResourceBlacklist: []/' || return 1
  expect_ok "$WORK"
)

# --- 사용법 오류 ---

case_usage_args() (
  trap cleanup EXIT
  new_case || return 1
  expect_usage "$WORK" extra
)

case_usage_root() (
  trap cleanup EXIT
  new_case || return 1
  expect_usage "$WORK/deploy"
)

# --- 매니페스트 규칙 위반(AC-DEPLOY-008) ---

case_no_secret() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/deployment.yaml "-0 +5" << 'EOF' || return 1
---
apiVersion: v1
kind: Secret
metadata:
  name: example
EOF
  expect_fail no-secret
)

# kind: List의 항목으로 넣은 Secret. kustomize는 List 항목을 문서로 풀어 렌더한다
case_no_secret_list() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/deployment.yaml "-0 +8" << 'EOF' || return 1
---
apiVersion: v1
kind: List
items:
  - apiVersion: v1
    kind: Secret
    metadata:
      name: example
EOF
  expect_fail no-secret
)

# 이름이 List로 끝나는 종류 안에 List를 한 번 더 넣고 그 항목으로 둔 Secret(kustomize는 둘 다 푼다)
case_no_secret_nested() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/deployment.yaml "-0 +11" << 'EOF' || return 1
---
apiVersion: v1
kind: ExampleList
items:
  - apiVersion: v1
    kind: List
    items:
      - apiVersion: v1
        kind: Secret
        metadata:
          name: example
EOF
  expect_fail no-secret
)

# 원본에는 Secret 문서도 secretGenerator도 없지만 렌더 결과에 Secret이 생기는 꼴 둘(REQ-DEPLOY-018)
# kustomization.yaml 끝에 generators의 인라인 내장 SecretGenerator를 더한다
case_no_secret_generator() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/kustomization.yaml "-0 +8" << 'EOF' || return 1
generators:
  - |-
    apiVersion: builtin
    kind: SecretGenerator
    metadata:
      name: example
    literals:
      - a=b
EOF
  expect_fail no-secret
)

# kustomization.yaml 끝에 ConfigMap 생성과 그 kind를 Secret으로 바꾸는 patches를 더한다
case_no_secret_patch() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/kustomization.yaml "-0 +12" << 'EOF' || return 1
configMapGenerator:
  - name: example
    literals:
      - a=b
patches:
  - target:
      kind: ConfigMap
      name: example
    patch: |-
      - op: replace
        path: /kind
        value: Secret
EOF
  expect_fail no-secret
)

case_no_common_labels() (
  trap cleanup EXIT
  new_case || return 1
  append deploy/k3s/kustomization.yaml "-0 +2" << 'EOF' || return 1
commonLabels:
  example.invalid/case: x
EOF
  expect_fail no-common-labels
)

# --- Argo CD 규칙 위반 ---

# 켠 뒤 상태에서 prune만 true로 바꾼다(AC-DEPLOY-013 ㉰)
case_app_sync() (
  trap cleanup EXIT
  new_case || return 1
  enable_sync || return 1
  edit deploy/argocd/application.yaml "-1 +1" -e 's/^\(      prune: \)false$/\1true/' || return 1
  expect_fail app-sync
)

# --- 워크플로 규칙 위반 ---

# 존재 확인 단계의 토큰 env를 publish 잡 수준으로 옮긴다(AC-DEPLOY-017). 옮기기 하나가 바꾸는 곳 하나다:
# 단계의 줄 하나를 지우고 잡 수준에 env와 그 줄을 더한다
case_wf_credentials() (
  trap cleanup EXIT
  new_case || return 1
  # shellcheck disable=SC2016 # ${{ }}는 워크플로 식이라 셸이 풀지 않는다
  edit .github/workflows/cd.yml "-1 +2" \
    -e '/^    timeout-minutes: 30$/a\    env:\n      REGISTRY_TOKEN: ${{ secrets.GITHUB_TOKEN }}' \
    -e '0,/^          REGISTRY_TOKEN: \${{ secrets\.GITHUB_TOKEN }}$/{/^          REGISTRY_TOKEN: /d;}' || return 1
  expect_fail wf-credentials
)

# bump 잡(파일의 마지막 잡) 끝에 npm ci 단계를 더한다(AC-DEPLOY-017)
case_wf_bump() (
  trap cleanup EXIT
  new_case || return 1
  append .github/workflows/cd.yml "-0 +2" << 'EOF' || return 1
      - name: Install
        run: npm ci
EOF
  expect_fail wf-bump
)

KZ=deploy/k3s/kustomization.yaml
AP=deploy/argocd/appproject.yaml
APP=deploy/argocd/application.yaml
CD=.github/workflows/cd.yml
CI=.github/workflows/ci.yml

run_case "정상: 실제 저장소 파일 전체" case_repo
run_case "정상: cd.yml에 latest·:latest 한국어 주석" case_latest_comment
run_case "정상(보충): decide 조건 순서·공백만 바꿈" case_decide_reordered
run_case "정상: application.yaml 처음 상태" case_app_initial
run_case "정상: application.yaml 켠 뒤 상태" case_app_enabled
run_case "정상: appproject.yaml에 빈 namespaceResourceBlacklist" case_ap_empty_blacklist
run_case "사용법: 인자 둘" case_usage_args
run_case "사용법: 저장소 루트가 아닌 폴더" case_usage_root

run_case "no-remote: resources에 원격 주소" violate no-remote "$KZ" "-0 +1" \
  -e 's|^  - smoke-job\.yaml$|&\n  - https://example.invalid/remote.yaml|'
run_case "no-secret: deployment.yaml 끝에 Secret 문서" case_no_secret
run_case "no-secret 보충: kind: List의 항목으로 넣은 Secret" case_no_secret_list
run_case "no-secret 보충: ExampleList 안 List의 항목으로 넣은 Secret" case_no_secret_nested
run_case "no-secret 보충: generators의 인라인 SecretGenerator(렌더 결과의 Secret)" case_no_secret_generator
run_case "no-secret 보충: ConfigMap의 kind를 patches로 Secret으로(렌더 결과의 Secret)" case_no_secret_patch
run_case "no-common-labels: commonLabels 더함" case_no_common_labels
run_case "image-entry: newTag를 latest로" violate image-entry "$KZ" "-1 +1" -e 's/^\(    newTag: \).*/\1latest/'
run_case "render: resources 한 항목을 없는 파일로" violate render "$KZ" "-1 +1" -e 's/^  - ingress\.yaml$/  - missing.yaml/'
run_case "image-pin: migrate 이미지를 busybox:1.36으로" violate image-pin deploy/k3s/deployment.yaml "-1 +1" \
  -e '/^        - name: migrate$/{n;s/^\(          image: \).*/\1busybox:1.36/;}'
run_case "smoke-labels: 확인 Job Pod 라벨을 Service 선택자와 같게" violate smoke-labels deploy/k3s/smoke-job.yaml "-1 +1" \
  -e 's/^\(        app\.kubernetes\.io\/name: \)problem-notebook-smoke$/\1problem-notebook/'

run_case "appproject-cluster: 거부 목록 항목 지움" violate appproject-cluster "$AP" "-2 +0" -e "/^    - group: '\*'$/{N;d;}"
run_case "appproject-scope: apps/ReplicaSet 더함" violate appproject-scope "$AP" "-0 +2" \
  -e '/^      kind: Job$/{p;s/.*/    - group: apps/;p;s/.*/      kind: ReplicaSet/;}'
run_case "appproject-scope 보충: sourceNamespaces 더함" violate appproject-scope "$AP" "-0 +2" \
  -e 's/^spec:$/spec:\n  sourceNamespaces:\n    - "*"/'
run_case "appproject-scope 보충: roles 더함" violate appproject-scope "$AP" "-0 +2" \
  -e 's/^spec:$/spec:\n  roles:\n    - name: example/'
run_case "app-source: targetRevision을 HEAD로" violate app-source "$APP" "-1 +1" -e 's/^\(    targetRevision: \)main$/\1HEAD/'
run_case "app-source 보충: Deployment 전체를 ignoreDifferences로" violate app-source "$APP" "-0 +4" \
  -e 's/^spec:$/spec:\n  ignoreDifferences:\n    - group: apps\n      kind: Deployment\n      jsonPointers: [\/spec]/'
# 보충: design.md §3.3·§3.4 표에 없는 객체 칸(metadata의 finalizers·annotations, 최상위 operation)
run_case "app-source 보충: metadata에 finalizers" violate app-source "$APP" "-0 +2" \
  -e 's/^  namespace: argocd$/&\n  finalizers:\n    - resources-finalizer.argocd.argoproj.io/'
# shellcheck disable=SC2016 # sed 식의 $는 마지막 줄 주소다
run_case "app-source 보충: 최상위 operation" violate app-source "$APP" "-0 +3" \
  -e '$a\operation:\n  sync:\n    revision: HEAD'
run_case "app-source 보충: skip-reconcile 주석(annotation)" violate app-source "$APP" "-0 +2" \
  -e 's/^  namespace: argocd$/&\n  annotations:\n    argocd.argoproj.io\/skip-reconcile: "true"/'
run_case "appproject-scope 보충: metadata에 finalizers" violate appproject-scope "$AP" "-0 +2" \
  -e 's/^  namespace: argocd$/&\n  finalizers:\n    - resources-finalizer.argocd.argoproj.io/'
run_case "app-sync: 켠 뒤 상태에서 prune을 true로" case_app_sync

# shellcheck disable=SC2016 # 아래 sed 식의 $와 ${{ }}는 셸이 풀지 않는다
{
  run_case "wf-trigger: ci.yml의 name을 바꿈" violate wf-trigger "$CI" "-1 +1" -e 's/^name: CI$/name: Integration/'
  run_case "wf-decide ㉠: 자동 조건의 head 저장소 조건 지움" violate wf-decide "$CD" "-1 +1" \
    -e 's/^      && github\.event\.workflow_run\.head_repository\.full_name == github\.repository)$/      )/'
  run_case "wf-decide ㉡: 수동 조건(github.ref) 지움" violate wf-decide "$CD" "-1 +1" \
    -e 's/ && github\.ref == .refs\/heads\/main.)$/)/'
  run_case "wf-decide ㉢: bump의 needs에서 decide 지움" violate wf-decide "$CD" "-1 +1" \
    -e 's/^    needs: \[decide, publish\]$/    needs: [publish]/'
  run_case "wf-decide ㉣: 수동 묶음에서 workflow_dispatch 조건 지움" violate wf-decide "$CD" "-1 +1" \
    -e 's/(github\.event_name == .workflow_dispatch. && /(/'
  # 보충(구조 검사): 조건 글자는 모두 있지만 github.ref 조건을 자동 묶음으로 옮긴 것. 글자만 찾는 검사는 통과시킨다
  run_case "wf-decide 보충: github.ref 조건을 자동 묶음으로 옮김" violate wf-decide "$CD" "-2 +2" \
    -e 's/ && github\.ref == .refs\/heads\/main.)$/)/' \
    -e 's/^\(      && github\.event\.workflow_run\.head_branch == .main.\)$/\1 \&\& github.ref == '"'"'refs\/heads\/main'"'"'/'
  run_case "wf-source ㉠: 빌드 소스용 checkout의 ref 줄 지움" violate wf-source "$CD" "-1 +0" \
    -e '/^          ref: \${{ needs\.decide\.outputs\.commit }}$/d'
  run_case "wf-source ㉡: head_sha를 github.sha로" violate wf-source "$CD" "-1 +1" \
    -e 's/github\.event\.workflow_run\.head_sha/github.sha/'
  run_case "wf-source ㉢: bump checkout의 fetch-depth: 0 지움" violate wf-source "$CD" "-1 +0" \
    -e '/^  bump:$/,${/^          fetch-depth: 0$/d;}'
  # 보충: github.sha와 같은 값을 다른 꼴로 대상 커밋에 쓴 것(기본 환경 변수, 색인 꼴, 대소문자, 문맥 통째)
  run_case "wf-source 보충: 자동 대상 커밋을 \$GITHUB_SHA로" violate wf-source "$CD" "-1 +1" \
    -e 's/TARGET_COMMIT="\$RUN_HEAD_SHA"/TARGET_COMMIT="$GITHUB_SHA"/'
  run_case "wf-source 보충: github['sha']를 env로 받아 대상 커밋에 씀" violate wf-source "$CD" "-1 +2" \
    -e 's/^          INPUT_COMMIT: \${{ inputs\.commit }}$/&\n          X_SHA: ${{ github['"'"'sha'"'"'] }}/' \
    -e 's/TARGET_COMMIT="\$RUN_HEAD_SHA"/TARGET_COMMIT="$X_SHA"/'
  run_case "wf-source 보충: decide env에 GitHub.SHA" violate wf-source "$CD" "-0 +1" \
    -e 's/^          INPUT_COMMIT: \${{ inputs\.commit }}$/&\n          X_SHA: ${{ GitHub.SHA }}/'
  # github 문맥 통째에는 github.token도 들어 있어, 허용한 자리 밖에 토큰을 둔 것(wf-credentials)이기도 하다
  run_case "wf-source 보충: decide env에 toJSON(github)" violate "wf-source wf-credentials" "$CD" "-0 +1" \
    -e 's/^          INPUT_COMMIT: \${{ inputs\.commit }}$/&\n          X_GH: ${{ toJSON(github) }}/'
  run_case "wf-permissions: bump에 packages: write 더함" violate wf-permissions "$CD" "-0 +1" \
    -e '/^      contents: write$/a\      packages: write'
  run_case "wf-runner: 한 잡의 runs-on을 self-hosted로" violate wf-runner "$CD" "-1 +1" \
    -e '0,/^    runs-on: ubuntu-latest$/s//    runs-on: self-hosted/'
  run_case "wf-concurrency ①: bump의 queue: max 지움" violate wf-concurrency "$CD" "-1 +0" -e '/^      queue: max$/d'
  run_case "wf-concurrency ②: publish의 cancel-in-progress를 true로" violate wf-concurrency "$CD" "-1 +1" \
    -e '0,/^      cancel-in-progress: false$/s//      cancel-in-progress: true/'
  run_case "wf-credentials: 존재 확인 토큰 env를 잡 수준으로 옮김" case_wf_credentials
  # 보충: 빌드 단계 env로 토큰을 넘기는 다른 꼴(색인 꼴, 대소문자, 비밀값 문맥 통째, YAML 별칭, 병합 키)
  run_case "wf-credentials 보충: 빌드 env에 github['token']" violate wf-credentials "$CD" "-0 +1" \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^          REVISION: .*/&\n          GH: ${{ github['"'"'token'"'"'] }}/;}'
  run_case "wf-credentials 보충: 빌드 env에 github.TOKEN" violate wf-credentials "$CD" "-0 +1" \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^          REVISION: .*/&\n          GH: ${{ github.TOKEN }}/;}'
  run_case "wf-credentials 보충: 빌드 env에 toJSON(secrets)" violate wf-credentials "$CD" "-0 +1" \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^          REVISION: .*/&\n          ALL: ${{ toJSON(secrets) }}/;}'
  run_case "wf-credentials 보충: 존재 확인 토큰을 YAML 별칭으로 빌드 env에" violate wf-credentials "$CD" "-1 +2" \
    -e '0,/^          REGISTRY_TOKEN: \${{ secrets\.GITHUB_TOKEN }}$/s//          REGISTRY_TOKEN: \&tok ${{ secrets.GITHUB_TOKEN }}/' \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^          REVISION: .*/&\n          T: *tok/;}'
  run_case "wf-credentials 보충: 존재 확인 env를 병합 키로 빌드 env에" violate wf-credentials "$CD" "-1 +2" \
    -e '/^      - name: Check image$/,/^        run: /{s/^        env:$/        env: \&creds/;}' \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^        env:$/&\n          <<: *creds/;}'
  # 보충(구조 검사): 토큰을 design.md §3.7이 허용한 자리(존재 확인·로그인·푸시 단계의 env, bump checkout의 token) 밖에 둔 것
  run_case "wf-credentials 보충: 워크플로 최상위 env에 secrets.GITHUB_TOKEN" violate wf-credentials "$CD" "-0 +2" \
    -e 's/^permissions: {}$/&\nenv:\n  GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}/'
  run_case "wf-credentials 보충: 워크플로 최상위 env에 github.token" violate wf-credentials "$CD" "-0 +2" \
    -e 's/^permissions: {}$/&\nenv:\n  GH_TOKEN: ${{ github.token }}/'
  run_case "wf-credentials 보충: decide 단계 env에 secrets.GITHUB_TOKEN" violate wf-credentials "$CD" "-0 +1" \
    -e 's/^          INPUT_COMMIT: \${{ inputs\.commit }}$/&\n          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}/'
  # 셸 주석 줄 안이라도 식은 러너가 먼저 풀어 스크립트에 넣으므로 거절한다
  run_case "wf-credentials 보충: 빌드 run의 셸 주석 줄 안의 비밀값 식" violate wf-credentials "$CD" "-0 +1" \
    -e 's/^\(          docker build \\\)$/          # ${{ secrets.GITHUB_TOKEN }}\n\1/'
  # 정상(보충): 식 밖의 글자나 셸 주석 줄에 GitHub·latest·secrets가 든 것은 토큰·대상 커밋·태그가 아니다
  run_case "정상(보충): 재사용 단계 echo에 GitHub" accept "$CD" "-0 +1" \
    -e 's/^          echo "publish: 이미 있음, 재사용 ghcr.io\/\$IMAGE:\$TAG"$/&\n          echo "GitHub에 이미 올라가 있다"/'
  run_case "정상(보충): 단계 이름에 (already on GitHub)" accept "$CD" "-1 +1" \
    -e 's/^      - name: Reuse image$/      - name: Reuse image (already on GitHub)/'
  run_case "정상(보충): run 안의 셸 주석 줄에 latest" accept "$CD" "-0 +1" \
    -e 's/^          echo "publish: 이미 있음, 재사용 ghcr.io\/\$IMAGE:\$TAG"$/          # latest 태그는 쓰지 않는다\n&/'
  run_case "정상(보충): 빌드 run의 셸 주석 줄에 secrets" accept "$CD" "-0 +1" \
    -e 's/^\(          docker build \\\)$/          # no secrets here\n\1/'
  run_case "wf-step-conditions: 빌드 단계 if를 !cancelled()로" violate wf-step-conditions "$CD" "-1 +1" \
    -e 's/^\(        if: \)steps\.exists\.outputs\.exists == .false.$/\1${{ !cancelled() }}/'
  run_case "wf-latest: 빌드 태그를 :latest로" violate wf-latest "$CD" "-1 +1" \
    -e 's/--tag "ghcr\.io\/\$IMAGE:\$TAG"/--tag "ghcr.io\/$IMAGE:latest"/'
  # 보충: :latest를 글자로 적지 않고 태그 변수의 값으로 넘긴 것
  run_case "wf-latest 보충: 빌드 env의 TAG를 latest로" violate wf-latest "$CD" "-1 +1" \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^\(          TAG: \).*/\1latest/;}'
  run_case "wf-latest 보충: 빌드 env의 TAG를 식 안의 'latest'로" violate wf-latest "$CD" "-1 +1" \
    -e '/^      - name: Build image$/,/^        run: |$/{s/^\(          TAG: \).*/\1${{ '"'"'latest'"'"' }}/;}'
  run_case "wf-switch: CD_ENABLED == 'true'를 != 'false'로" violate wf-switch "$CD" "-1 +1" \
    -e "s/vars\\.CD_ENABLED == 'true'/vars.CD_ENABLED != 'false'/"
  run_case "wf-bump: bump에 npm ci 단계 더함" case_wf_bump
  run_case "wf-secrets: secrets.GITHUB_TOKEN 하나를 다른 이름으로" violate wf-secrets "$CD" "-1 +1" \
    -e '0,/secrets\.GITHUB_TOKEN/s//secrets.EXAMPLE_TOKEN/'
}

echo "요약: 통과 $pass, 실패 $fail"
[[ $fail -eq 0 ]]
