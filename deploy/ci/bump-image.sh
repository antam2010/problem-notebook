#!/usr/bin/env bash
# 이미지 항목 판정과 갱신(design.md §3.8). CD 워크플로의 decide 잡(classify), bump 잡(apply)과 deploy/ci/test/의 시험이 부른다.
#
# classify  입력(환경 변수): MODE(auto|pin), TARGET_COMMIT(40자리)
#   판정 순서: 형식(40자리) → 객체 종류(커밋만 받는다. 주석 태그·tree·blob은 거절) → origin/main 도달 → 부모
#   → 변경 집합(첫 부모와의 차이).
#   이미지 항목만 바뀐 커밋이면 자동은 건너뛰고 수동은 거절한다. 부모가 없는 커밋은 두 모드 모두 거절한다.
#   성공하면 "bump-image: mode=<m> skip=<true|false>"를 쓰고 $GITHUB_OUTPUT에 commit·mode·skip 세 줄을 더한다.
# apply     입력: MODE, TARGET_COMMIT, TAG(sha-<TARGET_COMMIT>), DIGEST(sha256:<64>)
#   시도마다 판정 순서: 최신 main 받기 → (자동) 기록된 커밋을 풀어 대상이 그 조상이면 건너뜀 → 기록과 같으면 아무것도
#   하지 않음(태그는 같은데 digest가 다르면 덮지 않고 실패) → 이미지 항목 두 줄 고치기 → 커밋 → push.
#   push가 실패하면 다시 받아 처음부터 다시 적용한다. 모두 합쳐 4번(첫 시도와 다시 시도 3번)이고 강제 push는 하지 않는다.
# 출력: 상태 줄 하나("bump-image: ..."). 실패는 표준 오류에 "bump-image: error <원인>"이다. push가 실패한 시도는
#   git의 출력과 "bump-image: push 실패 attempt=<n>"을 표준 오류에 더 남긴다.
# 종료 코드: 0 진행·건너뜀·갱신, 1 거절·실패(git 오류 포함), 2 사용법 오류
# 판정에 쓰는 git 명령이 오류로 끝나면 어느 판정으로도 읽지 않고 실패한다(조상 판정은 0만 조상, 1만 조상 아님).
# 쓰는 도구는 bash, git, sed, coreutils뿐이다(spec.md A9). YAML 도구 없이 이미지 항목의 두 줄만 줄 단위로 고친다.
#
# @MX:ANCHOR: [AUTO] 호출 형식(classify·apply), 판정 순서, 종료 코드. 호출처 세 곳: decide 잡, bump 잡, 시험
# @MX:REASON: 세 곳 이상에서 부른다. 판정 순서나 출력 줄을 바꾸면 워크플로와 시험이 함께 바뀌어야 한다
# @MX:SPEC: SPEC-DEPLOY-001
set -euo pipefail

FILE=deploy/k3s/kustomization.yaml
BOT_NAME='github-actions[bot]'
BOT_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'

fail() {
  echo "bump-image: error $*" >&2
  exit 1
}

usage() {
  echo "bump-image: error 사용법: $* (bump-image.sh classify|apply, 환경 변수 MODE·TARGET_COMMIT, apply는 TAG·DIGEST도)" >&2
  exit 2
}

skip() {
  echo "bump-image: mode=$MODE skip=true 건너뜀: $*"
}

# classify의 결과를 decide 잡의 출력으로 남긴다. 인자: skip 값
write_outputs() {
  if [[ -n ${GITHUB_OUTPUT:-} ]]; then
    printf 'commit=%s\nmode=%s\nskip=%s\n' "$TARGET_COMMIT" "$MODE" "$1" >> "$GITHUB_OUTPUT" || fail "GITHUB_OUTPUT에 쓰지 못했다"
  fi
}

classify() {
  local target=$TARGET_COMMIT rc kind parents files diff line image_only=false image_lines=0 in_hunk=false
  [[ $target =~ ^[0-9a-f]{40}$ ]] || fail "대상 커밋의 형식이 다르다(소문자 16진수 40자리여야 한다)"
  git rev-parse --verify --quiet "refs/remotes/origin/main^{commit}" > /dev/null 2>&1 || fail "git 오류: origin/main을 읽을 수 없다"
  # @MX:NOTE: [AUTO] 대상 객체의 종류를 벗기지 않고 본다. "<id>^{commit}"은 주석 태그 객체를 그 태그가 가리키는 커밋으로 벗긴 뒤 존재만 보므로 태그 객체 id도 통과시킨다. 그러면 뒤의 도달·부모·변경 집합 판정도 벗긴 커밋으로 계산되어 통과하고, 출력하는 commit 값(이미지 태그·라벨·기록)은 태그 객체 id가 된다(REQ-DEPLOY-020·003). 여기서 커밋임을 확인하므로 뒤의 판정이 벗기는 것은 해가 없다.
  # @MX:SPEC: SPEC-DEPLOY-001
  kind=$(git cat-file -t "$target" 2> /dev/null) || fail "대상 커밋이 이 저장소에 없어 origin/main에서 도달할 수 없다"
  [[ $kind == commit ]] || fail "대상이 커밋이 아니다($kind). 커밋의 40자리 SHA를 넣는다"
  rc=0
  git merge-base --is-ancestor "$target" refs/remotes/origin/main 2> /dev/null || rc=$?
  case $rc in
    0) ;;
    1) fail "대상 커밋이 origin/main에서 도달할 수 없다" ;;
    *) fail "git 오류: origin/main 도달 판정이 실패했다(rc=$rc)" ;;
  esac
  parents=$(git rev-list --parents -n 1 "$target" 2> /dev/null) || fail "git 오류: 대상 커밋의 부모를 읽을 수 없다"
  [[ $parents == *" "* ]] || fail "부모가 없는 커밋이라 판정할 수 없다"

  # @MX:NOTE: [AUTO] D11 판정 규칙: 변경 집합은 첫 부모와의 차이(git diff <커밋>^1 <커밋>)이고, 바뀐 파일이 kustomization.yaml 하나이며 바뀐 줄이 이미지 항목의 newTag·digest뿐일 때다. 자동은 건너뛰고 수동은 거절한다. 부모가 없는 커밋은 거절한다(REQ-DEPLOY-007).
  # @MX:SPEC: SPEC-DEPLOY-001
  # 바뀐 줄은 키 줄 머리에 고정해 센다. 그 파일에는 newTag·digest 두 낱말이 든 주석 줄이 있어 낱말만 찾으면 잘못 센다.
  # 모드만 바뀐 경우처럼 바뀐 줄이 하나도 없으면 이미지 항목만 바뀐 커밋으로 치지 않는다.
  files=$(git diff --no-renames --no-color --name-only "$target^1" "$target" 2> /dev/null) || fail "git 오류: 바뀐 파일을 읽을 수 없다"
  if [[ $files == "$FILE" ]]; then
    diff=$(git diff --no-renames --no-color --no-ext-diff --no-textconv -U0 "$target^1" "$target" -- "$FILE" 2> /dev/null) ||
      fail "git 오류: 바뀐 줄을 읽을 수 없다"
    image_only=true
    while IFS= read -r line; do
      if [[ $line == @@* ]]; then
        in_hunk=true
      elif [[ $in_hunk == true && $line == [+-]* ]]; then
        if [[ $line =~ ^[+-][[:space:]]*(newTag|digest):([[:space:]]|$) ]]; then
          image_lines=$((image_lines + 1))
        else
          image_only=false
        fi
      fi
    done < <(printf '%s\n' "$diff")
    if ((image_lines == 0)); then image_only=false; fi
  fi

  if [[ $image_only == true ]]; then
    [[ $MODE == auto ]] || fail "이미지 항목만 바꾼 커밋이다. 그 이미지를 만든 코드 커밋을 고르라"
    write_outputs true
    skip "이미지 항목만 바뀐 커밋이다"
  else
    write_outputs false
    echo "bump-image: mode=$MODE skip=false"
  fi
}

# 커밋의 이미지 항목(design.md §3.2 계약)에서 newTag·digest를 rec_tag·rec_digest로 읽는다. 인자: 커밋
# 키 줄이 각각 정확히 하나이고 값이 계약 형식일 때만 받는다.
read_entry() {
  local content line key value tags=0 digests=0
  content=$(git cat-file blob "$1:$FILE" 2> /dev/null) || fail "git 오류: origin/main의 $FILE을 읽을 수 없다"
  rec_tag=''
  rec_digest=''
  while IFS= read -r line; do
    [[ $line =~ ^[[:space:]]*(newTag|digest):(.*)$ ]] || continue
    key=${BASH_REMATCH[1]}
    value=${BASH_REMATCH[2]}
    value=${value#"${value%%[![:space:]]*}"}
    value=${value%"${value##*[![:space:]]}"}
    if [[ $key == newTag ]]; then
      tags=$((tags + 1))
      rec_tag=$value
    else
      digests=$((digests + 1))
      rec_digest=$value
    fi
  done < <(printf '%s\n' "$content")
  [[ $tags -eq 1 && $digests -eq 1 ]] || fail "이미지 항목이 계약과 다르다(newTag 줄 ${tags}개, digest 줄 ${digests}개)"
  [[ $rec_tag =~ ^(sha-[0-9a-f]{40}|[0-9a-f]{7})$ ]] || fail "기록된 newTag 값이 계약 형식이 아니다"
  [[ $rec_digest =~ ^sha256:[0-9a-f]{64}$ ]] || fail "기록된 digest 값이 계약 형식이 아니다"
}

# 기록된 newTag를 커밋으로 푼다. sha-<40>은 그 커밋이 이력에 있어야 하고, 옛 7자리는 커밋 하나로만 풀려야 한다(없거나 여럿이면 실패).
# git은 같은 이름의 참조(브랜치·태그)를 약어보다 먼저 푸므로, 옛 7자리는 푼 커밋이 그 약어로 시작할 때만 받는다.
resolve_record() {
  local commit
  if [[ $1 == sha-* ]]; then
    commit=${1#sha-}
    git cat-file -e "$commit^{commit}" 2> /dev/null || return 1
  else
    commit=$(git rev-parse --verify --quiet "$1^{commit}" 2> /dev/null) || return 1
    [[ $commit == "$1"* ]] || return 1
  fi
  printf '%s\n' "$commit"
}

apply() {
  local target=$TARGET_COMMIT attempt base recorded rc body new
  [[ $target =~ ^[0-9a-f]{40}$ ]] || usage "TARGET_COMMIT은 소문자 16진수 40자리다"
  [[ ${TAG:-} == "sha-$target" ]] || usage "TAG는 sha-<TARGET_COMMIT>이다"
  [[ ${DIGEST:-} =~ ^sha256:[0-9a-f]{64}$ ]] || usage "DIGEST는 sha256:<16진수 64자리>다"
  printf -v body '원본 커밋: %s\n태그: %s\ndigest: %s\n모드: %s' "$target" "$TAG" "$DIGEST" "$MODE"

  for attempt in 1 2 3 4; do
    # 명시한 refspec으로 받는다. CI의 checkout은 HEAD가 떨어져 있을 수 있어 지역 브랜치 이름에 기대지 않는다.
    git fetch -q --no-tags origin '+refs/heads/main:refs/remotes/origin/main' || fail "git 오류: origin의 main을 받지 못했다"
    base=$(git rev-parse --verify --quiet "refs/remotes/origin/main^{commit}" 2> /dev/null) || fail "git 오류: origin/main을 읽을 수 없다"
    read_entry "$base"

    if [[ $MODE == auto ]]; then
      recorded=$(resolve_record "$rec_tag") || fail "기록된 커밋을 풀 수 없다(newTag $rec_tag). 이미지 항목을 고치지 않는다"
      rc=0
      git merge-base --is-ancestor "$target" "$recorded" 2> /dev/null || rc=$?
      case $rc in
        0)
          skip "대상 커밋이 기록된 커밋과 같거나 그 조상이다"
          return 0
          ;;
        1) ;;
        *) fail "git 오류: 조상 판정이 실패했다(rc=$rc). 조상 아님으로 읽지 않는다" ;;
      esac
    fi

    if [[ $rec_tag == "$TAG" ]]; then
      [[ $rec_digest == "$DIGEST" ]] || fail "같은 태그 $TAG에 다른 digest가 기록되어 있다. 덮어쓰지 않는다"
      skip "이미 기록된 이미지와 같다"
      return 0
    fi

    git checkout -q --detach "$base" || fail "git 오류: origin/main을 꺼내지 못했다"
    sed -i -E -e "s/^([[:space:]]*newTag:[[:space:]]*).*\$/\\1$TAG/" \
      -e "s/^([[:space:]]*digest:[[:space:]]*).*\$/\\1$DIGEST/" "$FILE" || fail "이미지 항목을 고치지 못했다"
    git add -- "$FILE" || fail "git 오류: 고친 이미지 항목을 담지 못했다"
    GIT_AUTHOR_NAME=$BOT_NAME GIT_AUTHOR_EMAIL=$BOT_EMAIL GIT_COMMITTER_NAME=$BOT_NAME GIT_COMMITTER_EMAIL=$BOT_EMAIL \
      git commit -q -m "chore(deploy): 이미지 항목을 sha-${target:0:7}로 갱신" -m "$body" || fail "git 오류: 커밋을 만들지 못했다"
    new=$(git rev-parse HEAD) || fail "git 오류: 만든 커밋을 읽을 수 없다"
    if git push -q origin 'HEAD:refs/heads/main'; then
      echo "bump-image: mode=$MODE skip=false commit=$new attempt=$attempt"
      return 0
    fi
    echo "bump-image: push 실패 attempt=$attempt" >&2
  done
  fail "push가 4번 모두 거절되었다. 강제 push는 하지 않는다"
}

[[ $# -eq 1 && ($1 == classify || $1 == apply) ]] || usage "하위 명령 classify 또는 apply 하나를 준다"
MODE=${MODE:-}
TARGET_COMMIT=${TARGET_COMMIT:-}
[[ $MODE == auto || $MODE == pin ]] || usage "MODE는 auto 또는 pin이다"
[[ -n $TARGET_COMMIT ]] || usage "TARGET_COMMIT이 비었다"
"$1"
