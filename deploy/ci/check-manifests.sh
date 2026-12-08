#!/usr/bin/env bash
# 매니페스트·Argo CD 객체·워크플로 검사(design.md §3.8 check-manifests.sh, acceptance.md §1·§5.1).
#
# @MX:ANCHOR: [AUTO] 고정·금지·경계·워크플로 규칙을 두는 한 곳이다. 규칙 이름은 design.md §3.8 표와 같게 둔다. 호출처 세 곳: ci.yml의 deploy-check 잡, deploy/ci/test/의 시험, README의 로컬 점검 안내
# @MX:REASON: 세 곳 이상에서 부르고, 시험은 원인 줄의 규칙 이름으로 어느 규칙이 걸렸는지 판정한다. 이름이나 출력 꼴을 바꾸면 세 곳이 함께 깨진다
# @MX:SPEC: SPEC-DEPLOY-001
#
# 사용법: check-manifests.sh [저장소 루트]
#   저장소 루트를 주지 않으면 이 스크립트가 든 저장소를 본다. 루트 아래 deploy/k3s, deploy/argocd, .github/workflows를 읽는다.
# 출력: 규칙을 어길 때마다 "check-manifests: FAIL <규칙>: <원인>" 한 줄. 모두 지키면 "check-manifests: ok" 한 줄.
# 종료 코드: 0 모두 지킴, 1 하나라도 어김, 2 사용법 오류(인자, 루트, 도구 없음).
# 순서: 원본 규칙(no-remote·no-secret·no-common-labels·image-entry)을 먼저 보고, 하나라도 어기면 렌더하지 않고
#   종료 코드 1로 끝낸다. 원격 주소를 받으러 나가지 않게 하려는 것이다. 렌더 규칙과 Argo CD·워크플로 규칙은 그다음에 본다.
# 도구: bash, coreutils, grep, sed, awk, yq, 그리고 kubectl kustomize(없으면 kustomize build). 셸 추적을 켜지 않는다.
# 글자 검색은 yq로 읽은 YAML 값에만 건다(주석은 보지 않는다, acceptance.md §1). 그 가운데 secrets·github 문맥은 값 안의
#   워크플로 식(${{ }} 안과 if 값)에서만 찾고, latest는 run 값의 셸 주석 줄을 빼고 찾는다.
set -euo pipefail

error() {
  echo "check-manifests: error $1" >&2
  exit 2
}

if [[ $# -gt 1 ]]; then error "인자는 저장소 루트 하나까지다(받은 인자 $#개)"; fi
ROOT=${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}
K3S="$ROOT/deploy/k3s"
ARGO="$ROOT/deploy/argocd"
WF="$ROOT/.github/workflows"
for d in "$K3S" "$ARGO" "$WF"; do
  if [[ ! -d $d ]]; then error "저장소 루트가 아니다: ${d#"$ROOT"/} 폴더가 없다"; fi
done
command -v yq > /dev/null || error "yq가 없다"
if command -v kubectl > /dev/null; then
  RENDER=(kubectl kustomize)
elif command -v kustomize > /dev/null; then
  RENDER=(kustomize build)
else
  error "kubectl도 kustomize도 없다"
fi

KZ="$K3S/kustomization.yaml"
AP="$ARGO/appproject.yaml"
APP="$ARGO/application.yaml"
SCRATCH=$(mktemp -d)
trap 'rm -rf "$SCRATCH"' EXIT
FAILED=0

fail() { # $1 = 규칙, $2 = 원인(한 줄)
  printf 'check-manifests: FAIL %s: %s\n' "$1" "${2%%$'\n'*}"
  FAILED=1
}

# yq를 제한 시간 안에 부른다. 실패(파일 없음, YAML 오류)하면 0이 아닌 코드를 돌려준다
q() {
  timeout 30 yq "$@" 2> /dev/null
}

# 워크플로 규칙은 YAML 앵커·별칭·병합 키(<<)를 풀어 둔 사본(WFX)을 읽는다. 별칭으로 다른 자리에 옮긴 값도
# 옮겨 간 자리의 값으로 보게 하려는 것이다. 풀지 못하는 파일(YAML 오류)은 원본을 그대로 복사해 두어,
# 규칙 맨 앞의 readable이 그 규칙의 FAIL 줄을 남기게 한다
WFX="$SCRATCH/workflows"
mkdir "$WFX"
for f in "$WF"/*.yml "$WF"/*.yaml; do
  [[ -e $f ]] || continue
  if ! q 'explode(.)' "$f" > "$WFX/${f##*/}"; then cp "$f" "$WFX/${f##*/}"; fi
done
CD="$WFX/cd.yml"
CI="$WFX/ci.yml"

# 규칙이 읽는 파일을 YAML로 읽을 수 있는지 본다. 읽지 못하면 그 규칙의 FAIL 줄을 남기고 1을 돌려준다.
# 규칙 함수는 맨 앞에서 이것을 불러, 읽기 실패가 빈 값으로 바뀌어 규칙을 통과하는 일이 없게 한다
readable() { # $1 = 규칙, 나머지 = 파일
  local rule=$1 f shown
  shift
  for f in "$@"; do
    if ! q '.' "$f" > /dev/null; then
      shown=${f/#"$WFX"/.github/workflows}
      fail "$rule" "${shown#"$ROOT"/}을 YAML로 읽지 못했다"
      return 1
    fi
  done
}

# 워크플로 식을 한 꼴로 바꾼다: 앞뒤 ${{ }}를 벗기고, 공백을 하나로 줄이고, 괄호 안쪽 공백을 지운다
norm() {
  printf '%s' "$1" | tr '\n\t' '  ' | sed -E \
    -e 's/^[[:space:]]*\$\{\{[[:space:]]*//' -e 's/[[:space:]]*\}\}[[:space:]]*$//' \
    -e 's/[[:space:]]+/ /g' -e 's/^ //' -e 's/ $//' -e 's/\( /(/g' -e 's/ \)/)/g'
}

# 식을 가장 바깥의 연산자($1: || 또는 &&)로 나눠 한 줄에 하나씩 낸다. 괄호 안과 작은따옴표 안은 나누지 않고,
# 나눈 조각마다 전체를 감싼 괄호를 벗긴다. 예: "(a && b) || c"를 ||로 나누면 "a && b"와 "c"
split_top() { # $1 = 연산자, $2 = 식
  awk -v op="$1" -v s="$2" '
    function trim(x) { sub(/^ +/, "", x); sub(/ +$/, "", x); return x }
    function unwrap(x,   i, c, d, q) {
      x = trim(x)
      while (substr(x, 1, 1) == "(") {
        d = 0; q = 0
        for (i = 1; i <= length(x); i++) {
          c = substr(x, i, 1)
          if (c == "\047") q = !q
          else if (!q && c == "(") d++
          else if (!q && c == ")") { d--; if (d == 0) break }
        }
        if (i != length(x)) break
        x = trim(substr(x, 2, length(x) - 2))
      }
      return x
    }
    BEGIN {
      s = unwrap(s); d = 0; q = 0; start = 1
      for (i = 1; i <= length(s); i++) {
        c = substr(s, i, 1)
        if (c == "\047") q = !q
        else if (!q && c == "(") d++
        else if (!q && c == ")") d--
        else if (!q && d == 0 && substr(s, i, 2) == op) { print unwrap(substr(s, start, i - start)); start = i + 2; i++ }
      }
      print unwrap(substr(s, start))
    }'
}

join_lines() { # $1 = 구분자. 표준 입력의 줄을 이어 붙인다
  awk -v sep="$1" 'NR > 1 { printf "%s", sep } { printf "%s", $0 } END { print "" }'
}

# 조건 식의 표준형: OR 묶음마다 AND 조건을 정렬하고, 묶음도 정렬한다. 조건의 순서만 다른 식은 같은 표준형이 된다
canon() { # $1 = 식
  local d
  split_top '||' "$(norm "$1")" | while IFS= read -r d; do
    split_top '&&' "$d" | LC_ALL=C sort | join_lines ' && '
  done | LC_ALL=C sort | join_lines ' || '
}

# 잡의 단계 가운데 필드 값이 정규식에 맞는 단계의 번호를 한 줄에 하나씩 낸다
step_idx() { # $1 = 파일, $2 = 잡, $3 = 필드(run|uses), $4 = 정규식
  J=$2 F=$3 RX=$4 q '.jobs[strenv(J)].steps | to_entries | .[] | select((.value[strenv(F)] // "") | test(strenv(RX))) | .key' "$1"
}

# 단계 하나의 필드 값(없으면 null)
step_get() { # $1 = 파일, $2 = 잡, $3 = 단계 번호, $4 = yq 경로(.with.ref 따위)
  J=$2 I=$3 q ".jobs[strenv(J)].steps[env(I)]$4" "$1"
}

# 경로 꼴 맞추기: 따옴표, 앞의 ./, 끝의 / 를 뗀다
plain_path() {
  local p=${1//\"/}
  p=${p//\'/}
  p=${p#./}
  printf '%s' "${p%/}"
}

# --- 원본 규칙 ---

rule_no_remote() {
  readable no-remote "$KZ" || return 0
  local entries e
  if ! entries=$(q '[(.resources // [])[], (.bases // [])[], (.components // [])[]] | .[]' "$KZ"); then
    fail no-remote "kustomization.yaml을 읽지 못했다"
    return
  fi
  while IFS= read -r e; do
    if [[ -n $e && ! $e =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]*\.ya?ml$ ]]; then
      fail no-remote "resources가 같은 폴더의 로컬 파일이 아닌 것을 가리킨다: $e"
    fi
  done <<< "$entries"
  if [[ $(q '(.bases // []) + (.components // []) | length' "$KZ") != 0 ]]; then
    fail no-remote "bases·components를 쓰지 않는다(원격 base 금지)"
  fi
}

rule_no_secret() {
  local f n
  # 문서의 맨 위만 보지 않고 모든 깊이의 맵을 본다. kustomize는 kind가 List로 끝나는 문서의 items를(겹쳐 있어도)
  # 문서로 풀어 렌더하기 때문이다. 앵커·별칭도 풀어서 보고, kind 값의 대소문자는 가리지 않는다
  for f in "$K3S"/*.yaml "$K3S"/*.yml; do
    [[ -e $f ]] || continue
    if ! n=$(q ea '[explode(.) | .. | select(tag == "!!map" and (.kind | tag) == "!!str" and (.kind | downcase) == "secret")] | length' "$f"); then
      fail no-secret "${f##*/}을 읽지 못했다"
    elif [[ $n != 0 ]]; then
      fail no-secret "${f##*/}에 kind: Secret 객체가 있다(List 항목 포함)"
    fi
  done
  if [[ $(q 'has("secretGenerator")' "$KZ") != false ]]; then
    fail no-secret "kustomization.yaml에 secretGenerator가 있다"
  fi
}

rule_no_common_labels() {
  readable no-common-labels "$KZ" || return 0
  if [[ $(q 'has("commonLabels") or has("labels")' "$KZ") != false ]]; then
    fail no-common-labels "kustomization.yaml에 commonLabels나 labels가 있다"
  fi
}

rule_image_entry() {
  readable image-entry "$KZ" || return 0
  local keys name new_name tag digest
  if [[ $(q '.images | length' "$KZ") != 1 ]]; then
    fail image-entry "이미지 항목이 하나가 아니다"
    return
  fi
  keys=$(q '.images[0] | keys | sort | join(",")' "$KZ")
  name=$(q '.images[0].name' "$KZ")
  new_name=$(q '.images[0].newName' "$KZ")
  tag=$(q '.images[0].newTag' "$KZ")
  digest=$(q '.images[0].digest' "$KZ")
  if [[ $keys != digest,name,newName,newTag ]]; then fail image-entry "항목의 칸이 name·newName·newTag·digest가 아니다: $keys"; fi
  if [[ $name != example.invalid/problem-notebook ]]; then fail image-entry "name이 이미지 자리가 아니다: $name"; fi
  if [[ $new_name != ghcr.io/antam2010/problem-notebook ]]; then fail image-entry "newName이 다르다: $new_name"; fi
  if [[ ! $tag =~ ^(sha-[0-9a-f]{40}|[0-9a-f]{7})$ ]]; then fail image-entry "newTag가 sha-<40자리>나 7자리가 아니다: $tag"; fi
  if [[ ! $digest =~ ^sha256:[0-9a-f]{64}$ ]]; then fail image-entry "digest가 sha256:<64자리>가 아니다: $digest"; fi
}

# --- 렌더 규칙 ---

RENDERED="$SCRATCH/render.yaml"

rule_render() {
  if ! timeout 120 "${RENDER[@]}" "$K3S" > "$RENDERED" 2> "$SCRATCH/render.err"; then
    fail render "렌더 실패: $(sed -n '1p' "$SCRATCH/render.err")"
    return 1
  fi
}

# 원본 검사(rule_no_secret)를 지나도 generators·patches 따위로 렌더 결과에 Secret이 생길 수 있어 렌더 결과도 같은 식으로 본다
rule_no_secret_render() {
  readable no-secret "$RENDERED" || return 0
  local n
  if ! n=$(q ea '[.. | select(tag == "!!map" and (.kind | tag) == "!!str" and (.kind | downcase) == "secret")] | length' "$RENDERED"); then
    fail no-secret "렌더 결과를 읽지 못했다"
  elif [[ $n != 0 ]]; then
    fail no-secret "렌더 결과에 kind: Secret 객체가 있다(generators·patches 따위로 생긴 것 포함)"
  fi
}

rule_image_pin() {
  readable image-pin "$RENDERED" || return 0
  local images img n=0
  if ! images=$(q ea '[.. | select(tag == "!!map" and has("image")) | .image] | .[]' "$RENDERED"); then
    fail image-pin "렌더 결과를 읽지 못했다"
    return
  fi
  while IFS= read -r img; do
    [[ -n $img ]] || continue
    n=$((n + 1))
    if [[ ! $img =~ ^ghcr\.io/antam2010/problem-notebook(:(sha-[0-9a-f]{40}|[0-9a-f]{7}))?@sha256:[0-9a-f]{64}$ ]]; then
      fail image-pin "고정되지 않은 이미지: $img"
    fi
  done <<< "$images"
  if [[ $n -eq 0 ]]; then fail image-pin "렌더 결과에 컨테이너 이미지가 없다"; fi
}

rule_smoke_labels() {
  readable smoke-labels "$RENDERED" || return 0
  local selector labels pair hit
  selector=$(q ea '[select(.kind == "Service") | .spec.selector // {} | to_entries | .[] | .key + "=" + .value] | .[]' "$RENDERED") || selector=''
  if ! labels=$(q ea '[select(.kind == "Job") | .spec.template.metadata.labels // {} | to_entries | .[] | .key + "=" + .value] | .[]' "$RENDERED"); then
    fail smoke-labels "확인 Job의 Pod 라벨을 읽지 못했다"
    return
  fi
  if [[ -z $selector ]]; then
    fail smoke-labels "Service 선택자를 읽지 못했다"
    return
  fi
  if [[ $(q ea '[select(.kind == "Job")] | length' "$RENDERED") == 0 ]]; then
    fail smoke-labels "렌더 결과에 확인 Job이 없다"
    return
  fi
  hit=1
  while IFS= read -r pair; do
    if ! grep -Fqx -- "$pair" <<< "$labels"; then hit=0; fi
  done <<< "$selector"
  if [[ $hit -eq 1 ]]; then
    fail smoke-labels "확인 Job의 Pod 라벨이 Service 선택자를 모두 담는다: $(join_lines ', ' <<< "$selector")"
  fi
}

# --- Argo CD 규칙 ---

# 정렬한 JSON 한 줄로 읽는다
qj() { # $1 = 파일, $2 = 경로
  q -o=json -I=0 "sort_keys(..) | $2" "$1"
}

# 객체의 맨 위 칸과 metadata 칸이 design.md §3.3·§3.4 표대로 apiVersion·kind·metadata(name·namespace)·spec뿐인지 본다.
# finalizers·annotations·labels·operation 따위는 표에 없어 받지 않는다(지울 때 함께 지우기, 조정 멈춤, 적용하자마자 동기화가 된다)
object_fields() { # $1 = 규칙, $2 = 파일
  local got
  got=$(q '[keys | sort | join(","), (.metadata | keys | sort | join(","))] | join(" ")' "$2") || got='(읽지 못함)'
  if [[ $got != 'apiVersion,kind,metadata,spec name,namespace' ]]; then
    fail "$1" "객체의 칸이 apiVersion·kind·metadata(name·namespace)·spec이 아니다: $got"
  fi
}

rule_appproject_cluster() {
  readable appproject-cluster "$AP" || return 0
  if [[ $(qj "$AP" '.spec.clusterResourceWhitelist') != '[]' ]]; then
    fail appproject-cluster "clusterResourceWhitelist가 빈 목록이 아니다"
  fi
  if [[ $(qj "$AP" '.spec.clusterResourceBlacklist') != '[{"group":"*","kind":"*"}]' ]]; then
    fail appproject-cluster "clusterResourceBlacklist가 group: '*', kind: '*' 항목 하나가 아니다"
  fi
}

rule_appproject_scope() {
  readable appproject-scope "$AP" || return 0
  local kinds keys
  if [[ $(q '.kind + " " + .metadata.name + " " + .metadata.namespace' "$AP") != 'AppProject problem-notebook argocd' ]]; then
    fail appproject-scope "AppProject problem-notebook(argocd 네임스페이스)가 아니다"
  fi
  object_fields appproject-scope "$AP"
  if [[ $(qj "$AP" '.spec.sourceRepos') != '["https://github.com/antam2010/problem-notebook.git"]' ]]; then
    fail appproject-scope "sourceRepos가 이 저장소 하나가 아니다"
  fi
  if [[ $(qj "$AP" '.spec.destinations') != '[{"namespace":"problem-notebook","server":"https://kubernetes.default.svc"}]' ]]; then
    fail appproject-scope "destinations가 같은 클러스터의 problem-notebook 하나가 아니다"
  fi
  kinds=$(q '[.spec.namespaceResourceWhitelist[] | .group + "/" + .kind] | sort | join(",")' "$AP") || kinds=''
  if [[ $kinds != /Service,apps/Deployment,batch/Job,networking.k8s.io/Ingress ]]; then
    fail appproject-scope "namespaceResourceWhitelist가 Deployment·Service·Ingress·Job 넷이 아니다: $kinds"
  fi
  # spec에는 design.md §3.3 표의 다섯 칸만 둔다(sourceNamespaces·roles·syncWindows 따위 없음).
  # 빈 namespaceResourceBlacklist는 아무것도 막지 않아 경계를 바꾸지 않으므로 받는다
  keys=$(q '[.spec | to_entries | .[] | select(.key != "namespaceResourceBlacklist" or (.value | tag) != "!!seq" or (.value | length) != 0) | .key] | sort | join(",")' "$AP") || keys='(읽지 못함)'
  if [[ $keys != clusterResourceBlacklist,clusterResourceWhitelist,destinations,namespaceResourceWhitelist,sourceRepos ]]; then
    fail appproject-scope "spec의 칸이 design.md §3.3의 다섯(sourceRepos·destinations·cluster 허용·거부 목록·namespaceResourceWhitelist)이 아니다: $keys"
  fi
}

rule_app_source() {
  readable app-source "$APP" || return 0
  local keys
  # spec에는 design.md §3.4 표의 칸(project·source·destination, 켠 뒤에는 syncPolicy)만 둔다.
  # ignoreDifferences 따위로 Git과 다른 상태를 받아들이게 하지 않는다. syncPolicy의 값은 app-sync가 본다
  keys=$(q '.spec | keys | sort | join(",")' "$APP") || keys='(읽지 못함)'
  case $keys in
    destination,project,source | destination,project,source,syncPolicy) ;;
    *) fail app-source "spec의 칸이 design.md §3.4의 project·source·destination(과 syncPolicy)이 아니다: $keys" ;;
  esac
  if [[ $(q '.kind + " " + .metadata.name + " " + .metadata.namespace + " " + .spec.project' "$APP") != 'Application problem-notebook argocd problem-notebook' ]]; then
    fail app-source "Application problem-notebook(argocd 네임스페이스, 프로젝트 problem-notebook)이 아니다"
  fi
  object_fields app-source "$APP"
  if [[ $(qj "$APP" '.spec.source') != '{"path":"deploy/k3s","repoURL":"https://github.com/antam2010/problem-notebook.git","targetRevision":"main"}' ]]; then
    fail app-source "source가 이 저장소 main의 deploy/k3s가 아니다"
  fi
  if [[ $(qj "$APP" '.spec.sources') != null ]]; then
    fail app-source "sources(여러 출처)를 쓰지 않는다"
  fi
  if [[ $(qj "$APP" '.spec.destination') != '{"namespace":"problem-notebook","server":"https://kubernetes.default.svc"}' ]]; then
    fail app-source "destination이 같은 클러스터의 problem-notebook이 아니다"
  fi
}

# design.md §3.4의 두 상태: 처음(syncPolicy 없음 또는 빈 값)과 켠 뒤(automated selfHeal·prune false, retry)
APP_SYNC_ON='{"automated":{"prune":false,"selfHeal":true},"retry":{"backoff":{"duration":"30s","factor":2,"maxDuration":"5m"},"limit":3}}'

rule_app_sync() {
  readable app-sync "$APP" || return 0
  local sp
  sp=$(qj "$APP" '.spec.syncPolicy') || sp='(읽지 못함)'
  case $sp in
    null | '{}' | "$APP_SYNC_ON") ;;
    *) fail app-sync "syncPolicy가 design.md §3.4의 두 상태 가운데 하나가 아니다: $sp" ;;
  esac
}

# --- 워크플로 규칙 ---

rule_wf_trigger() {
  readable wf-trigger "$CD" "$CI" || return 0
  local ci_name
  ci_name=$(q '.name' "$CI") || ci_name=''
  if [[ $(q -o=json -I=0 '.on.workflow_run.workflows' "$CD") != "[\"$ci_name\"]" ]]; then
    fail wf-trigger "workflow_run.workflows가 ci.yml의 name($ci_name) 하나가 아니다"
  fi
  if [[ $(q -o=json -I=0 '.on.workflow_run.types' "$CD") != '["completed"]' ]]; then
    fail wf-trigger "workflow_run.types가 [completed]가 아니다"
  fi
  if [[ $(q -o=json -I=0 '.on.workflow_run.branches' "$CD") != '["main"]' ]]; then
    fail wf-trigger "workflow_run.branches가 [main]이 아니다"
  fi
  if [[ $(q '.on.workflow_dispatch.inputs.commit | tag' "$CD") != '!!map' ]]; then
    fail wf-trigger "workflow_dispatch에 입력 commit이 없다"
  fi
}

DECIDE_IF="(github.event_name == 'workflow_run' && github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main' && github.event.workflow_run.head_repository.full_name == github.repository) || (github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main')"

needs_has() { # $1 = 잡, $2 = 직접 의존해야 하는 잡
  grep -Fqx -- "$2" <<< "$(J=$1 q '[.jobs[strenv(J)].needs] | flatten | .[]' "$CD")"
}

rule_wf_decide() {
  readable wf-decide "$CD" || return 0
  local got pub
  got=$(q '.jobs.decide.if // ""' "$CD") || got=''
  if [[ $(canon "$got") != "$(canon "$DECIDE_IF")" ]]; then
    fail wf-decide "decide의 if가 (workflow_run && 자동 네 조건) || (workflow_dispatch && main) 꼴이 아니다"
  fi
  needs_has publish decide || fail wf-decide "publish의 needs에 decide가 직접 없다"
  needs_has bump decide || fail wf-decide "bump의 needs에 decide가 직접 없다"
  needs_has bump publish || fail wf-decide "bump의 needs에 publish가 없다"
  pub=$(norm "$(q '.jobs.publish.if // ""' "$CD")")
  if [[ $(split_top '||' "$pub" | grep -c '') -ne 1 ]] ||
    ! grep -Fqx -- "needs.decide.outputs.skip == 'false'" <<< "$(split_top '&&' "$pub")"; then
    fail wf-decide "publish의 if가 decide의 skip이 참일 때 돌지 않게 하지 않는다"
  fi
}

# publish 잡의 단계 번호. 한 단계씩 찾는다. 없거나 여럿이면 빈 값
one_step() { # $1 = 필드, $2 = 정규식
  local idx
  idx=$(step_idx "$CD" publish "$1" "$2") || idx=''
  if [[ $(grep -c . <<< "$idx") -eq 1 ]]; then printf '%s' "$idx"; fi
}

rule_wf_source() {
  readable wf-source "$CD" || return 0
  local idx env_vals vals ex checkouts c ref path src_path='' script_path='' run w ctx job found
  # ① decide에서 bump-image.sh classify를 부르는 단계의 env 값
  idx=$(step_idx "$CD" decide run 'bump-image[.]sh classify') || idx=''
  env_vals=''
  if [[ $(grep -c . <<< "$idx") -eq 1 ]]; then
    env_vals=$(step_get "$CD" decide "$idx" '.env // {} | .[]' | while IFS= read -r w; do norm "$w"; echo; done)
  fi
  grep -Fqx 'github.event.workflow_run.head_sha' <<< "$env_vals" ||
    fail wf-source "decide가 자동 실행의 대상 커밋을 github.event.workflow_run.head_sha로 넘기지 않는다"
  grep -Fqx 'inputs.commit' <<< "$env_vals" ||
    fail wf-source "decide가 수동 실행의 대상 커밋을 inputs.commit으로 넘기지 않는다"
  # ② 주석을 뺀 값에 github.sha가 없다. 같은 값을 읽는 다른 꼴(github['sha'], 대소문자, github 문맥 통째)은 식(exprs) 안에서 찾고,
  #   기본 환경 변수 GITHUB_SHA는 모든 값에서 찾는다. 식 밖의 GitHub 같은 글자(단계 이름, echo 문구)는 문맥이 아니다
  if ! vals=$(q '.. | select(tag == "!!str")' "$CD") || ! ex=$(cd_exprs); then
    fail wf-source "cd.yml의 값을 읽지 못했다"
  elif gh_ref sha "$(cut -f2- <<< "$ex")" || has_line '(^|[^A-Za-z0-9_])GITHUB_SHA([^A-Za-z0-9_]|$)' "$vals"; then
    fail wf-source "cd.yml의 값에 github.sha(또는 같은 값을 읽는 github['sha']·GITHUB_SHA·github 문맥 통째)가 있다"
  fi
  # ③ publish의 checkout 둘
  checkouts=$(step_idx "$CD" publish uses '^actions/checkout@') || checkouts=''
  if [[ $(grep -c . <<< "$checkouts") -ne 2 ]]; then
    fail wf-source "publish의 checkout이 둘이 아니다"
  else
    while IFS= read -r c; do
      ref=$(step_get "$CD" publish "$c" '.with.ref')
      path=$(plain_path "$(step_get "$CD" publish "$c" '.with.path // ""')")
      if [[ $ref == null ]]; then
        script_path=$path
      elif [[ $(norm "$ref") == needs.decide.outputs.commit ]]; then
        src_path=$path
      fi
    done <<< "$checkouts"
    if [[ -z $src_path || -z $script_path || $src_path == "$script_path" ]]; then
      fail wf-source "publish의 checkout이 ref 없는 스크립트용과 ref가 needs.decide.outputs.commit인 빌드 소스용, path가 서로 다른 둘이 아니다"
    else
      idx=$(one_step run "$BUILD_RX")
      ctx=''
      if [[ -n $idx ]]; then
        run=$(step_get "$CD" publish "$idx" '.run')
        # 줄 끝 \로 이은 줄을 합친 뒤 docker build 명령의 마지막 인자(빌드 컨텍스트)를 읽는다
        ctx=$(sed -e ':a' -e '/\\$/N; s/\\\n//; ta' <<< "$run" | awk '/docker build[[:space:]]/ { print $NF; exit }')
      fi
      if [[ $(plain_path "$ctx") != "$src_path" ]]; then
        fail wf-source "빌드 단계가 빌드 소스용 checkout($src_path)을 빌드 컨텍스트로 쓰지 않는다"
      fi
      idx=$(one_step run 'deploy/ci/image-exists[.]sh')
      found=0
      if [[ -n $idx ]]; then
        for w in $(step_get "$CD" publish "$idx" '.run'); do
          if [[ $(plain_path "$w") == "$script_path/deploy/ci/image-exists.sh" ]]; then found=1; fi
        done
      fi
      if [[ $found -eq 0 ]]; then
        fail wf-source "존재 확인 단계가 스크립트용 checkout($script_path) 아래의 deploy/ci/image-exists.sh를 부르지 않는다"
      fi
    fi
  fi
  # ④ decide·bump의 checkout은 fetch-depth: 0
  for job in decide bump; do
    checkouts=$(step_idx "$CD" "$job" uses '^actions/checkout@') || checkouts=''
    if [[ -z $checkouts ]]; then
      fail wf-source "$job에 checkout이 없다"
      continue
    fi
    while IFS= read -r c; do
      if [[ $(step_get "$CD" "$job" "$c" '.with.fetch-depth') != 0 ]]; then
        fail wf-source "$job의 checkout이 fetch-depth: 0이 아니다"
      fi
    done <<< "$checkouts"
  done
}

rule_wf_permissions() {
  readable wf-permissions "$CD" "$CI" || return 0
  local job want got job_perm top cd_jobs ci_jobs
  cd_jobs=$(q '.jobs | keys | .[]' "$CD") || cd_jobs=''
  ci_jobs=$(q '.jobs | keys | .[]' "$CI") || ci_jobs=''
  if [[ -z $cd_jobs || -z $ci_jobs ]]; then
    fail wf-permissions "cd.yml이나 ci.yml에서 잡 목록을 읽지 못했다"
    return
  fi
  if [[ $(qj "$CD" '.permissions') != '{}' ]]; then fail wf-permissions "cd.yml 최상위 permissions가 {}가 아니다"; fi
  while IFS= read -r job; do
    [[ -n $job ]] || continue
    case $job in
      decide) want='{"contents":"read"}' ;;
      publish) want='{"contents":"read","packages":"write"}' ;;
      bump) want='{"contents":"write"}' ;;
      *) want='(design.md §6.2에 없는 잡)' ;;
    esac
    got=$(J=$job qj "$CD" '.jobs[strenv(J)].permissions') || got=''
    if [[ $got != "$want" ]]; then fail wf-permissions "cd.yml $job 잡의 permissions가 $want가 아니다: $got"; fi
  done <<< "$cd_jobs"
  top=$(qj "$CI" '.permissions') || top=''
  while IFS= read -r job; do
    [[ -n $job ]] || continue
    job_perm=$(J=$job qj "$CI" '.jobs[strenv(J)].permissions') || job_perm=''
    if [[ $job_perm == null ]]; then job_perm=$top; fi
    if [[ $job_perm != '{"contents":"read"}' ]]; then
      fail wf-permissions "ci.yml $job 잡의 권한이 contents: read만이 아니다: $job_perm"
    fi
  done <<< "$ci_jobs"
}

rule_wf_runner() {
  local f line
  for f in "$WFX"/*.yml "$WFX"/*.yaml; do
    [[ -e $f ]] || continue
    while IFS= read -r line; do
      [[ -n $line ]] || continue
      if [[ ! $line =~ ^\[\"[^\"]+\",\"ubuntu-[A-Za-z0-9.-]+\"\]$ ]]; then
        fail wf-runner "${f##*/}의 잡 runs-on이 ubuntu- 라벨 하나가 아니다: $line"
      fi
    done < <(q -o=json -I=0 '.jobs | to_entries | .[] | [.key, .value."runs-on"]' "$f" || echo "(${f##*/}을 읽지 못했다)")
  done
}

rule_wf_concurrency() {
  readable wf-concurrency "$CD" || return 0
  local group
  if [[ $(qj "$CD" '.jobs.bump.concurrency') != '{"cancel-in-progress":false,"group":"problem-notebook-image-bump","queue":"max"}' ]]; then
    fail wf-concurrency "bump의 concurrency가 그룹 problem-notebook-image-bump, cancel-in-progress: false, queue: max가 아니다"
  fi
  group=$(q '.jobs.publish.concurrency.group // ""' "$CD") || group=''
  if [[ $group != *needs.decide.outputs.commit* ]]; then
    fail wf-concurrency "publish의 concurrency 그룹에 대상 커밋(needs.decide.outputs.commit)이 없다"
  fi
  if [[ $(q -o=json '.jobs.publish.concurrency."cancel-in-progress"' "$CD") != false ]]; then
    fail wf-concurrency "publish의 cancel-in-progress가 false가 아니다"
  fi
}

# 빌드 단계를 찾는 식. "docker buildx imagetools"(로그인·푸시 단계)에는 맞지 않는다
BUILD_RX='docker build[[:space:]]'

# 값 안에 정규식(ERE)에 맞는 줄이 있는지 본다. 파이프의 grep -q는 pipefail에서 앞 명령이 SIGPIPE로 죽을 수 있어
# 값을 먼저 받아 둔 뒤 찾는다
has_line() { # $1 = 정규식, $2 = 값
  grep -Eq -- "$1" <<< "$2"
}

# github 문맥의 속성을 읽는 꼴을 찾는다. GitHub 식은 문맥·속성 이름의 대소문자를 가리지 않으므로 대소문자 없이 본다.
# 먼저 글자 열쇠 색인 github['이름']을 github.이름으로 바꾼다. 그 뒤 맞는 것: github.<속성>, 남은 github[(열쇠를 알 수 없는 색인),
# github.*(모든 속성), 뒤에 속성이 오지 않는 github(toJSON(github)처럼 문맥 통째). github.com 같은 주소, GITHUB_OUTPUT 같은
# 변수 이름, 다른 속성(github.actor)에는 맞지 않는다
gh_ref() { # $1 = 속성 이름(소문자), $2 = 값
  local v
  v=$(sed -E "s/(^|[^A-Za-z0-9_.-])(github)[[:space:]]*\[[[:space:]]*'([A-Za-z0-9_-]*)'[[:space:]]*\]/\1\2.\3/gI" <<< "$2")
  grep -Eqi -- "(^|[^a-z0-9_.-])github[[:space:]]*(\.[[:space:]]*($1([^a-z0-9_-]|\$)|\*)|\[|[^a-z0-9_.[:space:]-]|\$)" <<< "$v"
}

# 토큰을 넘기는 꼴: secrets 문맥(어느 꼴이든, toJSON(secrets) 포함)과 github 문맥의 token 속성(gh_ref)
has_token() { # $1 = 값
  grep -Eqi -- '(^|[^a-z0-9_.-])secrets([^a-z0-9_-]|$)' <<< "$1" || gh_ref token "$1"
}

# 값 하나에서 워크플로 식을 한 줄에 하나씩 낸다. secrets·github 문맥은 식 안에서만 읽히므로 문맥 검색은 여기서 나온 글자에만 건다.
# 낼 것: ${{ }}의 안쪽(작은따옴표 안의 }}는 끝으로 보지 않고, 닫히지 않으면 값 끝까지)과, 키가 if인 값 전체(${{ }} 없이도 식이다).
# 러너는 식을 셸보다 먼저 풀어 넣으므로 run의 셸 주석 줄 안의 ${{ }}도 낸다
exprs() { # $1 = 키, $2 = 값
  if [[ $1 == if ]]; then printf '%s\n' "$2" | tr '\n' ' ' && echo; fi
  printf '%s' "$2" | tr '\n' ' ' | awk '{
    s = $0
    while ((i = index(s, "${{")) > 0) {
      s = substr(s, i + 3); q = 0
      for (j = 1; j <= length(s); j++) {
        c = substr(s, j, 1)
        if (c == "\047") q = !q
        else if (!q && substr(s, j, 2) == "}}") break
      }
      print substr(s, 1, j - 1); s = substr(s, j + 2)
    }
  }'
}

# cd.yml의 식을 "<경로>\t<식>"으로 한 줄에 하나씩 낸다. 경로는 칸 이름과 번호를 /로 이은 것이다(예: jobs/publish/steps/2/env/X).
# 값은 yq가 base64로 내고 여기서 푼다(여러 줄 값도 경로와 짝을 잃지 않게). 읽거나 풀지 못하면 0이 아닌 코드를 돌려준다
cd_exprs() {
  local lines line p v e
  lines=$(q '.. | select(tag == "!!str") | (path | join("/")) + " " + @base64' "$CD") || return 1
  while IFS= read -r line; do
    [[ -n $line ]] || continue
    p=${line% *}
    v=$(base64 -d <<< "${line##* }") || return 1
    exprs "${p##*/}" "$v" | while IFS= read -r e; do printf '%s\t%s\n' "$p" "$e"; done || return 1
  done <<< "$lines"
}

rule_wf_credentials() {
  readable wf-credentials "$CD" || return 0
  local checkouts c n i exists build push reuse='' s first_other='' bump_co allowed ex p e
  checkouts=$(step_idx "$CD" publish uses '^actions/checkout@') || checkouts=''
  while IFS= read -r c; do
    [[ -n $c ]] || continue
    if [[ $(step_get "$CD" publish "$c" '.with.persist-credentials') != false ]]; then
      fail wf-credentials "publish의 checkout(단계 $c)이 persist-credentials: false가 아니다"
    fi
  done <<< "$checkouts"
  exists=$(one_step run 'deploy/ci/image-exists[.]sh')
  build=$(one_step run "$BUILD_RX")
  push=$(one_step run 'docker login')
  if [[ -z $exists || -z $build || -z $push ]]; then
    fail wf-credentials "publish에서 존재 확인·빌드·로그인 단계를 하나씩 찾지 못했다"
    return
  fi
  # 토큰은 design.md §3.7이 허용한 자리에만 둔다: publish의 존재 확인·로그인·푸시 단계의 단계 수준 env 값과,
  # bump checkout의 with.token(GITHUB_TOKEN 값인지는 wf-bump가 본다). 그 밖의 자리(워크플로·잡 수준 env, 다른 잡과 단계,
  # 단계의 run·with·if 따위)에 있는 토큰 참조는 모두 어긴 것이다. 금지할 자리를 늘어놓지 않고 허용할 자리만 둔다
  bump_co=$(step_idx "$CD" bump uses '^actions/checkout@') || bump_co=''
  allowed="^(jobs/publish/steps/($exists|$push)/env/[^/]+|jobs/bump/steps/($(paste -sd '|' <<< "$bump_co"))/with/token)$"
  if ! ex=$(cd_exprs); then
    fail wf-credentials "cd.yml의 값을 읽지 못했다"
  else
    while IFS=$'\t' read -r p e; do
      if [[ -n $p && ! $p =~ $allowed ]] && has_token "$e"; then
        fail wf-credentials "design.md §3.7이 토큰을 허용하지 않는 자리에 토큰이 있다: $p"
      fi
    done <<< "$ex"
  fi
  n=$(q '.jobs.publish.steps | length' "$CD")
  for ((i = 0; i < n; i++)); do
    if [[ $i != "$exists" && $i != "$build" && $i != "$push" ]] && ! grep -qx "$i" <<< "$checkouts"; then
      if [[ -z $reuse ]]; then reuse=$i; else first_other=$i; fi
    fi
  done
  for c in $checkouts; do
    if [[ $c -gt $exists ]]; then fail wf-credentials "checkout(단계 $c)이 존재 확인보다 뒤에 있다"; fi
  done
  if [[ ! ($exists -lt $build && $build -lt $push) ]]; then
    fail wf-credentials "단계 순서가 checkout → 존재 확인 → 빌드 → 로그인·푸시가 아니다"
  fi
  for s in $reuse $first_other; do
    if [[ ! ($exists -lt $s && $s -lt $push) ]]; then
      fail wf-credentials "재사용 줄 단계(단계 $s)가 존재 확인과 로그인·푸시 사이에 없다"
    fi
  done
  if has_line 'GITHUB_ENV' "$(step_get "$CD" publish "$exists" '.run // ""')"; then
    fail wf-credentials "존재 확인 단계가 GITHUB_ENV에 쓴다"
  fi
}

rule_wf_step_conditions() {
  readable wf-step-conditions "$CD" || return 0
  local exists build push id n i cond seen_reuse=0 checkouts
  exists=$(one_step run 'deploy/ci/image-exists[.]sh')
  build=$(one_step run "$BUILD_RX")
  push=$(one_step run 'docker login')
  if [[ -z $exists || -z $build || -z $push ]]; then
    fail wf-step-conditions "publish에서 존재 확인·빌드·로그인 단계를 하나씩 찾지 못했다"
    return
  fi
  id=$(step_get "$CD" publish "$exists" '.id // ""')
  checkouts=$(step_idx "$CD" publish uses '^actions/checkout@') || checkouts=''
  if [[ $(norm "$(q '.jobs.publish.if // ""' "$CD")") =~ (always|success|failure|cancelled)[[:space:]]*\( ]]; then
    fail wf-step-conditions "publish 잡의 if에 상태 함수가 있다"
  fi
  n=$(q '.jobs.publish.steps | length' "$CD")
  for ((i = 0; i < n; i++)); do
    cond=$(norm "$(step_get "$CD" publish "$i" '.if // ""')")
    if [[ $cond =~ (always|success|failure|cancelled)[[:space:]]*\( ]]; then
      fail wf-step-conditions "publish 단계 $i의 if에 상태 함수가 있다: $cond"
    fi
    if [[ $i == "$build" ]]; then
      [[ $cond == "steps.$id.outputs.exists == 'false'" ]] ||
        fail wf-step-conditions "빌드 단계의 if가 steps.$id.outputs.exists == 'false'가 아니다: $cond"
    elif [[ $i == "$push" ]]; then
      [[ -z $cond || $cond == "steps.$id.outputs.exists == 'false'" || $cond == "steps.$id.outputs.exists == 'true'" ]] ||
        fail wf-step-conditions "로그인·푸시 단계의 if가 없거나 같은 비교가 아니다: $cond"
    elif [[ $i != "$exists" ]] && ! grep -qx "$i" <<< "$checkouts"; then
      seen_reuse=$((seen_reuse + 1))
      [[ $cond == "steps.$id.outputs.exists == 'true'" ]] ||
        fail wf-step-conditions "재사용 줄 단계(단계 $i)의 if가 steps.$id.outputs.exists == 'true'가 아니다: $cond"
    fi
  done
  if [[ $seen_reuse -ne 1 ]]; then fail wf-step-conditions "재사용 줄 단계가 하나가 아니다($seen_reuse개)"; fi
  if [[ -z $id ]]; then fail wf-step-conditions "존재 확인 단계에 id가 없다"; fi
  if [[ $(step_get "$CD" publish "$exists" ' | has("continue-on-error")') != false ]]; then
    fail wf-step-conditions "존재 확인 단계에 continue-on-error가 있다"
  fi
}

rule_wf_latest() {
  readable wf-latest "$CD" || return 0
  local vals runs hits
  # run 값에서는 셸 주석 줄(첫 글자가 #인 줄)을 뺀다. 줄 가운데의 #부터는 빼지 않는다(따옴표 안의 #일 수 있다)
  if ! vals=$(q '.. | select(tag == "!!str" and key != "run")' "$CD") || ! runs=$(q '.. | select(tag == "!!str" and key == "run")' "$CD"); then
    fail wf-latest "cd.yml의 값을 읽지 못했다"
    return
  fi
  vals+=$'\n'$(sed '/^[[:space:]]*#/d' <<< "$runs")
  # :latest만 찾지 않고 앞뒤에 이름 문자([A-Za-z0-9_.-])가 붙지 않은 낱말 latest를 모두 찾는다. TAG: latest처럼
  # 태그를 변수 값으로 넘겨도 ghcr.io/$IMAGE:$TAG가 :latest가 되기 때문이다. ubuntu-latest와 주석에는 걸리지 않는다
  if hits=$(grep -E '(^|[^A-Za-z0-9_.-])latest([^A-Za-z0-9_.-]|$)' <<< "$vals"); then
    fail wf-latest "cd.yml의 값에 latest 태그(:latest 또는 태그로 넘길 수 있는 낱말 latest)가 있다: $(sed -n '1p' <<< "$hits")"
  fi
}

rule_wf_switch() {
  readable wf-switch "$CD" || return 0
  if [[ $(canon "$(q '.jobs.bump.if // ""' "$CD")") != "$(canon "needs.decide.outputs.mode == 'pin' || vars.CD_ENABLED == 'true'")" ]]; then
    fail wf-switch "bump의 if가 needs.decide.outputs.mode == 'pin' || vars.CD_ENABLED == 'true'가 아니다"
  fi
  if [[ $(q '.jobs.publish.if // ""' "$CD") == *CD_ENABLED* ]]; then
    fail wf-switch "publish의 if에 CD_ENABLED가 있다"
  fi
}

rule_wf_bump() {
  readable wf-bump "$CD" || return 0
  local runs c token checkouts
  if [[ -n $(step_idx "$CD" bump uses 'setup-node') ]]; then fail wf-bump "bump에 setup-node 단계가 있다"; fi
  runs=$(q '.jobs.bump.steps[].run // ""' "$CD") || runs=''
  if grep -Eq '(^|[^A-Za-z0-9_-])npm([^A-Za-z0-9_-]|$)' <<< "$runs"; then fail wf-bump "bump에 npm을 부르는 단계가 있다"; fi
  if grep -Eq 'docker[[:space:]]+(buildx[[:space:]]+)?build' <<< "$runs"; then fail wf-bump "bump에 docker build 단계가 있다"; fi
  checkouts=$(step_idx "$CD" bump uses '^actions/checkout@') || checkouts=''
  for c in $checkouts; do
    token=$(norm "$(step_get "$CD" bump "$c" '.with.token // ""')")
    if [[ -n $token && $token != secrets.GITHUB_TOKEN && $token != github.token ]]; then
      fail wf-bump "bump의 checkout이 GITHUB_TOKEN이 아닌 토큰을 받는다"
    fi
    if [[ $(step_get "$CD" bump "$c" '.with.persist-credentials') == false ]]; then
      fail wf-bump "bump의 checkout이 GITHUB_TOKEN 자격 증명을 남기지 않아 push할 수 없다(persist-credentials: false)"
    fi
  done
}

rule_wf_secrets() {
  readable wf-secrets "$CD" || return 0
  local vals refs other
  if ! vals=$(q '.. | select(tag == "!!str")' "$CD"); then
    fail wf-secrets "cd.yml의 값을 읽지 못했다"
    return
  fi
  # 참조를 하나씩 뽑고(없으면 빈 값), 그 가운데 secrets.GITHUB_TOKEN이 아닌 것을 찾는다
  refs=$(grep -oE 'secrets(\.[A-Za-z0-9_-]+|\[)' <<< "$vals") || refs=''
  if other=$(grep -vx 'secrets\.GITHUB_TOKEN' <<< "$refs" | grep .); then
    fail wf-secrets "secrets.GITHUB_TOKEN 밖의 비밀값 참조: $(sort -u <<< "$other" | join_lines ', ')"
  fi
}

# --- 실행 ---

rule_no_remote
rule_no_secret
rule_no_common_labels
rule_image_entry
if [[ $FAILED -ne 0 ]]; then exit 1; fi

if rule_render; then
  rule_no_secret_render
  rule_image_pin
  rule_smoke_labels
fi
rule_appproject_cluster
rule_appproject_scope
rule_app_source
rule_app_sync
rule_wf_trigger
rule_wf_decide
rule_wf_source
rule_wf_permissions
rule_wf_runner
rule_wf_concurrency
rule_wf_credentials
rule_wf_step_conditions
rule_wf_latest
rule_wf_switch
rule_wf_bump
rule_wf_secrets

if [[ $FAILED -ne 0 ]]; then exit 1; fi
echo "check-manifests: ok"
