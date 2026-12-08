#!/usr/bin/env bash
# bump-image.sh 시험(acceptance.md AC-DEPLOY-005·006·007·024, §5.1 분기).
#
# 사례마다 mktemp -d로 작업 폴더를 만들고, 그 안에 가짜 원격(bare 저장소)과 그 복제본을 둔다.
# 시험용 커밋은 원격 저장소에서 배관 명령(hash-object·update-index·write-tree·commit-tree)으로 만든다.
# 이미지 항목 파일은 저장소의 실제 deploy/k3s/kustomization.yaml에서 newTag·digest 두 줄만 바꿔 쓴다.
# 원격의 pre-receive 장치는 받은 push를 세고, 정한 횟수만큼 원격 main에 다른 커밋을 넣은 뒤 그 push를 거절한다.
# 몇 사례는 PATH 앞에 시험용 git 셸 스크립트를 두어 특정 git 명령만 오류로 끝내거나, 첫 push 직전에 원격 main에 커밋을 넣는다.
# 개발자의 git 설정을 읽지 않고(전역·시스템 설정 끔), 저장소 찾기는 작업 폴더의 부모에서 멈춘다.
# 사례마다 PASS 또는 FAIL 한 줄, 끝에 요약 한 줄을 내고, 실패가 하나라도 있으면 0이 아닌 코드로 끝난다.
#
# 실행: bash deploy/ci/test/bump-image-test.sh
set -euo pipefail

TEST_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SCRIPT="$TEST_DIR/../bump-image.sh"
KUSTOMIZATION="$TEST_DIR/../../k3s/kustomization.yaml"
FILE=deploy/k3s/kustomization.yaml
BOT='github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>'

# 바깥에서 받은 저장소 위치 변수를 지워, 시험의 git 명령이 임시 저장소 밖에 닿지 않게 한다.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_COMMON_DIR GIT_NAMESPACE
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

# 사례 하나 안에서만 쓰는 값. 사례는 저마다 하위 셸에서 돌아 서로 섞이지 않는다.
WORK=
ORIGIN=
REPO=

# 사례가 끝날 때(성공·실패 모두) 작업 폴더를 지운다.
cleanup() {
  set +e
  if [[ -n $WORK ]]; then rm -rf "$WORK"; fi
}

# 작업 폴더와 빈 원격 저장소를 만든다. 저장소 찾기는 작업 폴더의 부모에서 멈춘다.
new_work() {
  WORK=$(mktemp -d) || return 1
  trap cleanup EXIT
  GIT_CEILING_DIRECTORIES=$(dirname "$WORK")
  export GIT_CEILING_DIRECTORIES
  ORIGIN="$WORK/origin.git"
  REPO="$WORK/repo"
  git init -q --bare -b main "$ORIGIN" || return 1
  git -C "$ORIGIN" config user.name fixture || return 1
  git -C "$ORIGIN" config user.email fixture@example.invalid || return 1
}

# 가짜 커밋 값(40자리)과 가짜 digest. 인자: 아무 낱말
fake_sha() { printf '%s' "$1" | sha1sum | cut -c1-40; }
fake_digest() { printf 'sha256:%s' "$(printf '%s' "$1" | sha256sum | cut -c1-64)"; }

# 실제 kustomization.yaml에서 이미지 항목의 newTag·digest 줄만 바꾼 내용을 낸다. 인자: newTag 값, digest 값
kust() {
  sed -E -e "s/^([[:space:]]*newTag:[[:space:]]+).*\$/\\1$1/" \
    -e "s/^([[:space:]]*digest:[[:space:]]+).*\$/\\1$2/" "$KUSTOMIZATION"
}

# 원격 저장소에 커밋을 만든다(작업 트리를 쓰지 않는다). 인자: 부모 목록(공백으로 나눔, 첫 커밋은 빈 값), 메시지,
# 그 뒤 경로와 내용의 쌍. 내용 끝에는 줄바꿈 하나를 붙인다. 트리는 첫 부모의 트리에서 시작한다. 출력: 새 커밋
mk_commit() {
  local parents=$1 msg=$2 idx="$WORK/fixture-index" blob tree p
  local -a args=()
  shift 2
  rm -f "$idx"
  if [[ -n $parents ]]; then
    GIT_INDEX_FILE=$idx git -C "$ORIGIN" read-tree "${parents%% *}" || return 1
  fi
  while [[ $# -ge 2 ]]; do
    blob=$(printf '%s\n' "$2" | git -C "$ORIGIN" hash-object -w --stdin) || return 1
    GIT_INDEX_FILE=$idx git -C "$ORIGIN" update-index --add --cacheinfo "100644,$blob,$1" || return 1
    shift 2
  done
  tree=$(GIT_INDEX_FILE=$idx git -C "$ORIGIN" write-tree) || return 1
  for p in $parents; do args+=(-p "$p"); done
  git -C "$ORIGIN" commit-tree "$tree" "${args[@]}" -m "$msg"
}

# 원격의 main(과 옆 브랜치)을 정하고 복제본을 만든다. 인자: main 커밋, 옆 브랜치 커밋(없으면 빈 값)
publish_fixture() {
  git -C "$ORIGIN" update-ref refs/heads/main "$1" || return 1
  if [[ -n $2 ]]; then git -C "$ORIGIN" update-ref refs/heads/side "$2" || return 1; fi
  git clone -q "$ORIGIN" "$REPO" || return 1
  git -C "$REPO" config user.name tester || return 1
  git -C "$REPO" config user.email tester@example.invalid || return 1
}

# 커밋의 이미지 항목을 "newTag digest" 한 줄로 낸다.
entry_at() {
  git -C "$ORIGIN" cat-file blob "$1:$FILE" | sed -n -E 's/^[[:space:]]*(newTag|digest):[[:space:]]+//p' | paste -sd ' ' -
}

# push 장치(AC-DEPLOY-006). 받은 push를 $WORK/push-count에 세고, 처음 $1번은 원격 main에 다른 커밋(race.txt를 바꾼 커밋)을
# 넣은 뒤 그 push를 거절한다. 0이면 세기만 한다. 끼어드는 커밋은 들어오는 객체의 격리 영역 밖에 쓰고 main을 옮긴다.
install_device() {
  printf '0\n' > "$WORK/push-count"
  # 장치 본문의 $ 등은 장치가 돌 때 풀려야 하므로 작은따옴표로 그대로 적는다.
  # shellcheck disable=SC2016
  printf '%s\n' \
    '#!/usr/bin/env bash' \
    'set -euo pipefail' \
    "$(printf 'count_file=%q' "$WORK/push-count")" \
    "$(printf 'index_file=%q' "$WORK/race-index")" \
    "rejects=$1" \
    'n=$(($(cat "$count_file") + 1))' \
    'printf "%s\n" "$n" > "$count_file"' \
    'if ((n > rejects)); then exit 0; fi' \
    'unset GIT_QUARANTINE_PATH GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES' \
    'old=$(git rev-parse refs/heads/main)' \
    'blob=$(printf "race %s\n" "$n" | git hash-object -w --stdin)' \
    'rm -f "$index_file"' \
    'GIT_INDEX_FILE=$index_file git read-tree "$old"' \
    'GIT_INDEX_FILE=$index_file git update-index --add --cacheinfo "100644,$blob,race.txt"' \
    'tree=$(GIT_INDEX_FILE=$index_file git write-tree)' \
    'new=$(git commit-tree "$tree" -p "$old" -m "race $n")' \
    'git update-ref refs/heads/main "$new" "$old"' \
    'exit 1' > "$ORIGIN/hooks/pre-receive"
  chmod +x "$ORIGIN/hooks/pre-receive"
}

# classify를 부른다. 인자: MODE, TARGET_COMMIT, 실행할 폴더(기본은 복제본). 출력은 $WORK/out 하나에 차례대로 모은다.
run_classify() {
  : > "$WORK/gh-output"
  (cd "${3:-$REPO}" && MODE=$1 TARGET_COMMIT=$2 GITHUB_OUTPUT="$WORK/gh-output" \
    timeout 30 bash "$SCRIPT" classify) > "$WORK/out" 2>&1
}

# apply를 복제본에서 부른다. 인자: MODE, TARGET_COMMIT, TAG, DIGEST
run_apply() {
  : > "$WORK/gh-output"
  (cd "$REPO" && MODE=$1 TARGET_COMMIT=$2 TAG=$3 DIGEST=$4 GITHUB_OUTPUT="$WORK/gh-output" \
    timeout 60 bash "$SCRIPT" apply) > "$WORK/out" 2>&1
}

# 결과 검사. 인자: 실제 종료 코드, 기대 종료 코드, 기대 출력 줄(정규식, 줄 전체), 기대 GITHUB_OUTPUT 내용
# 출력(표준 출력과 오류를 합친 것)은 정확히 한 줄이어야 한다.
check_one_line() {
  local rc=$1 want_rc=$2 want_line=$3 want_output=$4 lines count
  lines=$(cat "$WORK/out")
  count=$(printf '%s\n' "$lines" | grep -c '')
  if [[ $rc -ne $want_rc ]]; then echo "종료 코드 $rc(기대 $want_rc): $lines"; return 1; fi
  if [[ $count -ne 1 ]]; then echo "출력이 한 줄이 아니다(${count}줄): $lines"; return 1; fi
  if [[ ! $lines =~ ^${want_line}$ ]]; then echo "출력 줄이 다르다: $lines"; return 1; fi
  if [[ $(cat "$WORK/gh-output") != "$want_output" ]]; then
    echo "GITHUB_OUTPUT이 다르다: $(cat "$WORK/gh-output")"
    return 1
  fi
}

# 결과 검사(push 거절이 있어 git 출력이 앞에 섞이는 경우). 인자: 실제 종료 코드, 기대 종료 코드, 마지막 줄(정규식, 줄 전체)
check_last_line() {
  local rc=$1 want_rc=$2 want_line=$3 last
  last=$(tail -n 1 "$WORK/out")
  if [[ $rc -ne $want_rc ]]; then echo "종료 코드 $rc(기대 $want_rc): $(cat "$WORK/out")"; return 1; fi
  if [[ ! $last =~ ^${want_line}$ ]]; then echo "마지막 줄이 다르다: $(cat "$WORK/out")"; return 1; fi
  if [[ -s $WORK/gh-output ]]; then echo "GITHUB_OUTPUT에 썼다"; return 1; fi
}

# 판정 전후 비교용: 복제본과 원격의 참조, 복제본의 작업 트리 상태
snapshot() {
  git -C "$REPO" show-ref --head || return 1
  git -C "$ORIGIN" show-ref || return 1
  git -C "$REPO" status --porcelain || return 1
}

# 아무것도 바뀌지 않았다: push가 오지 않았고, 원격 main과 복제본의 HEAD·작업 트리가 그대로다. 인자: 원래 원격 main, 원래 HEAD
check_unchanged() {
  if [[ $(cat "$WORK/push-count") != 0 ]]; then echo "push가 왔다($(cat "$WORK/push-count")번)"; return 1; fi
  if [[ $(git -C "$ORIGIN" rev-parse refs/heads/main) != "$1" ]]; then echo "원격 main이 바뀌었다"; return 1; fi
  if [[ $(git -C "$REPO" rev-parse HEAD) != "$2" ]]; then echo "복제본 HEAD가 바뀌었다"; return 1; fi
  if [[ -n $(git -C "$REPO" status --porcelain) ]]; then echo "복제본 작업 트리가 바뀌었다"; return 1; fi
}

# 갱신 커밋 검사(원격 main의 머리). 인자: 기대 push 수, 기대 부모, 대상 커밋, digest
# 부모 하나, 작성자 github-actions[bot], 바뀐 것은 이미지 항목 파일의 두 줄뿐, 항목 값, 메시지에 대상과 digest.
check_updated() {
  local want_count=$1 parent=$2 target=$3 digest=$4 new msg
  new=$(git -C "$ORIGIN" rev-parse refs/heads/main) || return 1
  if [[ $(tail -n 1 "$WORK/out") != *" commit=$new "* ]]; then echo "상태 줄의 commit이 원격 main과 다르다"; return 1; fi
  if [[ $(cat "$WORK/push-count") != "$want_count" ]]; then
    echo "push 수 $(cat "$WORK/push-count")(기대 $want_count)"
    return 1
  fi
  if [[ $(git -C "$ORIGIN" rev-list --parents -n 1 "$new") != "$new $parent" ]]; then echo "갱신 커밋의 부모가 다르다"; return 1; fi
  if [[ $(git -C "$ORIGIN" log -1 --format='%an <%ae>' "$new") != "$BOT" ]]; then echo "작성자가 다르다"; return 1; fi
  if [[ $(git -C "$ORIGIN" diff --numstat "$parent" "$new") != "2"$'\t'"2"$'\t'"$FILE" ]]; then
    echo "바뀐 것이 이미지 항목 두 줄이 아니다: $(git -C "$ORIGIN" diff --numstat "$parent" "$new")"
    return 1
  fi
  if [[ $(entry_at "$new") != "sha-$target $digest" ]]; then echo "이미지 항목이 다르다: $(entry_at "$new")"; return 1; fi
  msg=$(git -C "$ORIGIN" log -1 --format=%B "$new") || return 1
  if [[ $msg != *"$target"* || $msg != *"$digest"* ]]; then echo "커밋 메시지에 대상 커밋과 digest가 없다"; return 1; fi
}

# 판정 시험용 저장소(AC-DEPLOY-007·024). main의 첫 부모 이력: Z → A → P → Q → P′ → Q′ → KC → KM, 옆 브랜치에 U.
# Z: 첫 커밋(부모 없음), A: 코드, P: 이미지 항목 두 줄만, Q: 이미지 항목과 코드,
# P′(PM): 이미지 항목만 바꾼 브랜치 커밋 PB를 들인 두 부모 병합, Q′(QM): 이미지 항목과 코드를 바꾼 QB를 들인 두 부모 병합,
# KC: 이미지 항목 파일에서 newTag가 든 주석 줄만 바꾼 커밋, KM: 이미지 항목 파일의 실행 비트만 바꾼 커밋(바뀐 줄 없음),
# U: main에서 도달할 수 없는 커밋.
# 커밋이 아닌 객체(REQ-DEPLOY-020): TAG_OBJ는 A를 가리키는 주석 태그 객체, BLOB_OBJ는 A의 app.txt blob, TREE_OBJ는 A의 트리다.
# 셋 다 복제본에 있다(태그는 복제 전에 원격에 단다).
make_classify_repo() {
  local pb_kust qb_kust kc_kust blob tree
  new_work || return 1
  Z=$(mk_commit '' 'Z 첫 커밋' app.txt z "$FILE" "$(kust f3caf2b "$(fake_digest z)")") || return 1
  A=$(mk_commit "$Z" 'A 코드' app.txt a) || return 1
  P=$(mk_commit "$A" 'P 이미지 항목만' "$FILE" "$(kust "sha-$A" "$(fake_digest a)")") || return 1
  Q=$(mk_commit "$P" 'Q 이미지 항목과 코드' app.txt q "$FILE" "$(kust "sha-$(fake_sha q)" "$(fake_digest q)")") || return 1
  pb_kust=$(kust "sha-$(fake_sha pb)" "$(fake_digest pb)")
  PB=$(mk_commit "$Q" 'PB 브랜치: 이미지 항목만' "$FILE" "$pb_kust") || return 1
  PM=$(mk_commit "$Q $PB" 'P′ 병합' "$FILE" "$pb_kust") || return 1
  qb_kust=$(kust "sha-$(fake_sha qb)" "$(fake_digest qb)")
  QB=$(mk_commit "$PM" 'QB 브랜치: 이미지 항목과 코드' app.txt qb "$FILE" "$qb_kust") || return 1
  QM=$(mk_commit "$PM $QB" 'Q′ 병합' app.txt qb "$FILE" "$qb_kust") || return 1
  kc_kust=$(printf '%s\n' "$qb_kust" | sed -E '/^#.*newTag/s/$/ (주석만 바꿈)/')
  if [[ $kc_kust == "$qb_kust" ]]; then echo "전제 불성립: newTag가 든 주석 줄이 없다"; return 1; fi
  KC=$(mk_commit "$QM" 'KC 주석만' "$FILE" "$kc_kust") || return 1
  blob=$(git -C "$ORIGIN" rev-parse "$KC:$FILE") || return 1
  rm -f "$WORK/fixture-index"
  GIT_INDEX_FILE=$WORK/fixture-index git -C "$ORIGIN" read-tree "$KC" || return 1
  GIT_INDEX_FILE=$WORK/fixture-index git -C "$ORIGIN" update-index --cacheinfo "100755,$blob,$FILE" || return 1
  tree=$(GIT_INDEX_FILE=$WORK/fixture-index git -C "$ORIGIN" write-tree) || return 1
  KM=$(git -C "$ORIGIN" commit-tree "$tree" -p "$KC" -m 'KM 실행 비트만') || return 1
  if [[ $(git -C "$ORIGIN" diff --name-only "$KC" "$KM") != "$FILE" ]]; then echo "전제 불성립: KM이 이미지 항목 파일을 바꾸지 않는다"; return 1; fi
  U=$(mk_commit "$A" 'U main 밖' app.txt u) || return 1
  git -C "$ORIGIN" tag -a -m 'A 주석 태그' a-annotated "$A" || return 1
  TAG_OBJ=$(git -C "$ORIGIN" rev-parse refs/tags/a-annotated) || return 1
  BLOB_OBJ=$(git -C "$ORIGIN" rev-parse "$A:app.txt") || return 1
  TREE_OBJ=$(git -C "$ORIGIN" rev-parse "$A^{tree}") || return 1
  publish_fixture "$KM" "$U" || return 1
  if [[ $(entry_at "$P") != "sha-$A $(fake_digest a)" ]]; then echo "전제 불성립: 이미지 항목을 바꾸지 못했다"; return 1; fi
  if [[ $(git -C "$REPO" cat-file -t "$TAG_OBJ") != tag || $(git -C "$REPO" rev-parse "$TAG_OBJ^{commit}") != "$A" ]]; then
    echo "전제 불성립: 복제본에 A를 가리키는 주석 태그 객체가 없다"
    return 1
  fi
  if [[ $(git -C "$REPO" cat-file -t "$BLOB_OBJ") != blob || $(git -C "$REPO" cat-file -t "$TREE_OBJ") != tree ]]; then
    echo "전제 불성립: 복제본에 blob·tree 객체가 없다"
    return 1
  fi
}

# 판정 사례 하나. 인자: MODE, 대상(시험 저장소의 커밋·객체 변수 이름, BAD: 40자리가 아닌 값, MISSING: 저장소에 없는 커밋),
# 기대 종료 코드, 기대 출력 줄(정규식), 기대 skip 값(- 이면 GITHUB_OUTPUT이 비어 있어야 한다)
classify_case() {
  local mode=$1 name=$2 want_rc=$3 want_line=$4 want_skip=$5 target before rc=0 want_output=
  make_classify_repo || return 1
  case $name in
    BAD) target=abc1234 ;;
    MISSING) target=$(fake_sha nowhere) ;;
    *) target=${!name} ;;
  esac
  before=$(snapshot) || return 1
  run_classify "$mode" "$target" || rc=$?
  if [[ $want_skip != - ]]; then
    want_output=$(printf 'commit=%s\nmode=%s\nskip=%s' "$target" "$mode" "$want_skip")
  fi
  check_one_line "$rc" "$want_rc" "$want_line" "$want_output" || return 1
  if [[ $(snapshot) != "$before" ]]; then echo "저장소가 바뀌었다"; return 1; fi
}

# git 저장소가 아닌 폴더에서 판정하면 git 오류로 실패한다.
not_repo_case() {
  local rc=0
  new_work || return 1
  mkdir "$WORK/plain" || return 1
  run_classify auto "$(fake_sha x)" "$WORK/plain" || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*git 오류.*' '' || return 1
}

# 도달 판정(merge-base --is-ancestor)이 git 오류(종료 코드 128)로 끝나면 도달 불가로 읽지 않고 git 오류로 실패한다.
# PATH 앞에 둔 시험용 git 셸 스크립트가 merge-base만 128로 끝내고 나머지는 진짜 git에 넘긴다.
merge_base_error_case() {
  local rc=0 real_git
  make_classify_repo || return 1
  real_git=$(command -v git) || return 1
  mkdir "$WORK/bin" || return 1
  # 셸 스크립트 본문의 ${1:-}는 그 스크립트가 돌 때 풀려야 하므로 작은따옴표로 그대로 적는다.
  # shellcheck disable=SC2016
  printf '%s\n' '#!/usr/bin/env bash' \
    'if [[ ${1:-} == merge-base ]]; then exit 128; fi' \
    "exec $(printf '%q' "$real_git") \"\$@\"" > "$WORK/bin/git"
  chmod +x "$WORK/bin/git"
  : > "$WORK/gh-output"
  (cd "$REPO" && PATH="$WORK/bin:$PATH" MODE=auto TARGET_COMMIT=$Q GITHUB_OUTPUT="$WORK/gh-output" \
    timeout 30 bash "$SCRIPT" classify) > "$WORK/out" 2>&1 || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*git 오류.*' '' || return 1
}

# 바뀐 줄 읽기(git diff -U0)가 git 오류(종료 코드 128)로 끝나면 바뀐 줄이 없는 것으로 읽지 않고 git 오류로 실패한다.
# 대상 P는 바뀐 파일이 이미지 항목 파일 하나라 -U0 diff까지 간다. 오류를 무시하면 바뀐 줄 0개로 쳐 진행(skip=false)이 된다.
# PATH 앞에 둔 시험용 git 셸 스크립트가 -U0이 든 diff만 128로 끝내고 나머지(--name-only diff 포함)는 진짜 git에 넘긴다.
line_diff_error_case() {
  local rc=0 real_git
  make_classify_repo || return 1
  real_git=$(command -v git) || return 1
  mkdir "$WORK/bin" || return 1
  # 셸 스크립트 본문의 $ 등은 그 스크립트가 돌 때 풀려야 하므로 작은따옴표로 그대로 적는다.
  # shellcheck disable=SC2016
  printf '%s\n' '#!/usr/bin/env bash' \
    'if [[ ${1:-} == diff ]]; then for a in "$@"; do if [[ $a == -U0 ]]; then exit 128; fi; done; fi' \
    "exec $(printf '%q' "$real_git") \"\$@\"" > "$WORK/bin/git"
  chmod +x "$WORK/bin/git"
  : > "$WORK/gh-output"
  (cd "$REPO" && PATH="$WORK/bin:$PATH" MODE=auto TARGET_COMMIT=$P GITHUB_OUTPUT="$WORK/gh-output" \
    timeout 30 bash "$SCRIPT" classify) > "$WORK/out" 2>&1 || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*git 오류.*바뀐 줄.*' '' || return 1
}

# GITHUB_OUTPUT이 없으면(워크플로 밖) 출력 파일에 쓰지 않고 상태 줄만 낸다.
no_output_case() {
  local rc=0
  make_classify_repo || return 1
  : > "$WORK/gh-output"
  (cd "$REPO" && unset GITHUB_OUTPUT && MODE=auto TARGET_COMMIT=$Q timeout 30 bash "$SCRIPT" classify) \
    > "$WORK/out" 2>&1 || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=auto skip=false' '' || return 1
}

# GITHUB_OUTPUT에 쓰지 못하면(폴더를 가리킴) 판정 뒤의 쓰기에서 원인 줄로 실패하고 상태 줄을 내지 않는다.
# 셸의 리다이렉트 오류 줄이 먼저 나오므로 마지막 줄을 본다.
gh_output_dir_case() {
  local rc=0 before
  make_classify_repo || return 1
  mkdir "$WORK/gh-output.d" || return 1
  before=$(snapshot) || return 1
  : > "$WORK/gh-output"
  (cd "$REPO" && MODE=auto TARGET_COMMIT=$Q GITHUB_OUTPUT="$WORK/gh-output.d" timeout 30 bash "$SCRIPT" classify) \
    > "$WORK/out" 2>&1 || rc=$?
  check_last_line "$rc" 1 'bump-image: error GITHUB_OUTPUT에 쓰지 못했다' || return 1
  if grep -q '^bump-image: mode=' "$WORK/out"; then echo "상태 줄을 냈다: $(cat "$WORK/out")"; return 1; fi
  if [[ -n $(find "$WORK/gh-output.d" -mindepth 1 -print -quit) ]]; then echo "GITHUB_OUTPUT 폴더에 무언가 생겼다"; return 1; fi
  if [[ $(snapshot) != "$before" ]]; then echo "저장소가 바뀌었다"; return 1; fi
}

# 사용법 오류(종료 코드 2). 인자: 하위 명령(빈 값이면 넘기지 않음), MODE
usage_case() {
  local rc=0
  make_classify_repo || return 1
  : > "$WORK/gh-output"
  if [[ -n $1 ]]; then
    (cd "$REPO" && MODE=$2 TARGET_COMMIT=$A GITHUB_OUTPUT="$WORK/gh-output" timeout 30 bash "$SCRIPT" "$1") \
      > "$WORK/out" 2>&1 || rc=$?
  else
    (cd "$REPO" && MODE=$2 TARGET_COMMIT=$A GITHUB_OUTPUT="$WORK/gh-output" timeout 30 bash "$SCRIPT") \
      > "$WORK/out" 2>&1 || rc=$?
  fi
  check_one_line "$rc" 2 'bump-image: error 사용법: .*' '' || return 1
}

# 갱신 시험용 저장소(AC-DEPLOY-005·006). main: C1 → C2 → R(이미지 항목 기록) → C3.
# 인자: 기록할 newTag(빈 값: sha-<C2>, short: C2의 옛 7자리, 그 밖: 그 값 그대로), 장치가 거절할 push 수
# 기록의 digest는 D2다. 복제본을 만든 뒤 push 장치를 단다.
make_apply_repo() {
  local record=$1
  new_work || return 1
  D1=$(fake_digest c1)
  D2=$(fake_digest c2)
  D3=$(fake_digest c3)
  C1=$(mk_commit '' 'C1' app.txt c1 "$FILE" "$(kust f3caf2b "$(fake_digest base)")") || return 1
  C2=$(mk_commit "$C1" 'C2' app.txt c2) || return 1
  case $record in
    '') record="sha-$C2" ;;
    short) record=${C2:0:7} ;;
  esac
  R=$(mk_commit "$C2" 'R 이미지 항목 기록' "$FILE" "$(kust "$record" "$D2")") || return 1
  C3=$(mk_commit "$R" 'C3' app.txt c3) || return 1
  publish_fixture "$C3" '' || return 1
  if [[ $(entry_at "$C3") != "$record $D2" ]]; then echo "전제 불성립: 기록이 다르다"; return 1; fi
  install_device "$2" || return 1
}

# 순서 보호(AC-DEPLOY-005): 같은 저장소에서 자동 모드로 C1(조상), C2(같음), C3(자손)를 차례로 적용한다.
# design.md §3.8의 판정 순서대로 자동 모드는 순서 보호를 먼저 본다. 커밋은 자기 자신의 조상이므로 C2도 조상 줄로 건너뛴다.
# 인자: 기록 형식(빈 값: sha-<C2>, short: 옛 7자리)
order_case() {
  local head rc
  make_apply_repo "$1" 0 || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  rc=0
  run_apply auto "$C1" "sha-$C1" "$D1" || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=auto skip=true 건너뜀.*조상.*' '' || { echo "(C1)"; return 1; }
  check_unchanged "$C3" "$head" || { echo "(C1)"; return 1; }
  rc=0
  run_apply auto "$C2" "sha-$C2" "$D2" || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=auto skip=true 건너뜀.*조상.*' '' || { echo "(C2)"; return 1; }
  check_unchanged "$C3" "$head" || { echo "(C2)"; return 1; }
  rc=0
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=auto skip=false commit=[0-9a-f]{40} attempt=1' '' || { echo "(C3)"; return 1; }
  check_updated 1 "$C3" "$C3" "$D3" || { echo "(C3)"; return 1; }
}

# 기록된 커밋을 풀 수 없으면 실패하고 아무것도 바꾸지 않는다(AC-DEPLOY-005). 인자: 기록할 newTag 값
unresolved_case() {
  local head rc=0
  make_apply_repo "$1" 0 || return 1
  if git -C "$REPO" rev-parse --verify --quiet "${1#sha-}^{commit}" > /dev/null; then
    echo "전제 불성립: 기록이 커밋으로 풀린다"
    return 1
  fi
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*풀 수 없다.*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

# 옛 7자리 기록과 이름이 같은 브랜치가 있어도 약어로만 푼다. 그 브랜치가 가리키는 다른 커밋(C1)을 기록된 커밋으로 읽으면
# C3가 조상이 아니라고 판정해 갱신하게 되므로, 풀 수 없다며 실패해야 한다.
ref_named_record_case() {
  local head rc=0
  make_apply_repo 0000000 0 || return 1
  git -C "$REPO" branch 0000000 "$C1" || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*풀 수 없다.*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

# 원격 main의 이미지 항목이 계약(design.md §3.2: newTag·digest 줄이 하나씩, 값의 형식)과 다르면 고치지 않고 실패한다.
# 인자: 어긋남(tag: newTag 값, digest: digest 값, dup: newTag 줄 둘), 원인 줄의 낱말(정규식)
bad_entry_case() {
  local head rc=0 content bad
  make_apply_repo '' 0 || return 1
  case $1 in
    tag) content=$(kust latest "$D2") ;;
    digest) content=$(kust "sha-$C2" sha256:1234) ;;
    dup) content=$(kust "sha-$C2" "$D2" && printf '    newTag: sha-%s\n' "$C2") ;;
  esac
  bad=$(mk_commit "$C3" "어긋난 이미지 항목($1)" "$FILE" "$content") || return 1
  git -C "$ORIGIN" update-ref refs/heads/main "$bad" || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  check_one_line "$rc" 1 "bump-image: error .*$2.*" '' || return 1
  check_unchanged "$bad" "$head" || return 1
}

# push 경합(AC-DEPLOY-006). 인자: 장치가 거절할 push 수(1: (가), 3: (나), 4: (다))
# 끼어든 커밋은 사라지지 않아야 한다: 원격 main에서 첫 부모를 따라 race N → … → race 1 → C3가 이어진다.
race_case() {
  local rejects=$1 rc=0 c i
  make_apply_repo '' "$rejects" || return 1
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  c=$(git -C "$ORIGIN" rev-parse refs/heads/main) || return 1
  if ((rejects < 4)); then
    check_last_line "$rc" 0 "bump-image: mode=auto skip=false commit=[0-9a-f]{40} attempt=$((rejects + 1))" || return 1
    check_updated "$((rejects + 1))" "$(git -C "$ORIGIN" rev-parse "$c^1")" "$C3" "$D3" || return 1
    if [[ $(git -C "$ORIGIN" cat-file blob "$c:race.txt") != "race $rejects" ]]; then
      echo "끼어든 커밋의 변경이 갱신 커밋에 없다"
      return 1
    fi
    c=$(git -C "$ORIGIN" rev-parse "$c^1") || return 1
  else
    check_last_line "$rc" 1 'bump-image: error .*모두 거절.*' || return 1
    if [[ $(cat "$WORK/push-count") != 4 ]]; then echo "push 수 $(cat "$WORK/push-count")(기대 4)"; return 1; fi
    if [[ -n $(git -C "$ORIGIN" log --author='github-actions' --format=%H refs/heads/main) ]]; then
      echo "원격 main에 갱신 커밋이 있다"
      return 1
    fi
  fi
  for ((i = rejects; i >= 1; i--)); do
    if [[ $(git -C "$ORIGIN" log -1 --format=%s "$c") != "race $i" ]]; then echo "끼어든 커밋 race $i가 없다"; return 1; fi
    c=$(git -C "$ORIGIN" rev-parse "$c^1") || return 1
  done
  if [[ $c != "$C3" ]]; then echo "끼어든 커밋 아래가 C3가 아니다"; return 1; fi
  # 통과할 때 증거로 남기는 한 줄: 장치가 센 push 수와 원격 main의 첫 부모 이력(C3부터 머리까지)
  local chain='' subject
  while IFS= read -r subject; do
    chain+="${chain:+ → }$subject"
  done < <(git -C "$ORIGIN" log --reverse --first-parent --format=%s "$C3^..refs/heads/main")
  echo "push $(cat "$WORK/push-count")번, 원격 main: $chain"
}

# 장치가 거절하지 않아도 원격 main이 앞서 나가 push가 거절되는 경합(AC-DEPLOY-006 (가)의 "강제 push가 없다").
# PATH 앞에 둔 시험용 git 셸 스크립트가 첫 push 직전에 진짜 git으로 원격 main에 커밋(intruder)을 하나 넣고 push를 넘긴다.
# 복제본은 그 커밋을 모르므로 git이 보내기 전에 push를 거절하고(장치에 닿지 않는다), apply는 다시 받아 두 번째 시도에
# 성공해야 한다. 강제 push였다면 첫 시도에 성공하고 끼어든 커밋이 원격 main에서 사라진다.
# 장치의 거절은 강제 push도 막으므로 위의 경합 사례로는 강제 push를 가릴 수 없다.
stale_push_case() {
  local rc=0 real_git intruder bots
  make_apply_repo '' 0 || return 1
  real_git=$(command -v git) || return 1
  mkdir "$WORK/bin" || return 1
  # 셸 스크립트 본문의 $ 등은 그 스크립트가 돌 때 풀려야 하므로 작은따옴표로 그대로 적는다.
  # shellcheck disable=SC2016
  printf '%s\n' \
    '#!/usr/bin/env bash' \
    'set -euo pipefail' \
    "$(printf 'real_git=%q' "$real_git")" \
    "$(printf 'origin=%q' "$ORIGIN")" \
    "$(printf 'mark=%q' "$WORK/intruder")" \
    'if [[ ${1:-} == push && ! -e $mark ]]; then' \
    '  old=$("$real_git" -C "$origin" rev-parse refs/heads/main)' \
    '  tree=$("$real_git" -C "$origin" rev-parse "$old^{tree}")' \
    '  new=$("$real_git" -C "$origin" commit-tree "$tree" -p "$old" -m intruder)' \
    '  "$real_git" -C "$origin" update-ref refs/heads/main "$new" "$old"' \
    '  printf "%s\n" "$new" > "$mark"' \
    'fi' \
    'exec "$real_git" "$@"' > "$WORK/bin/git"
  chmod +x "$WORK/bin/git"
  : > "$WORK/gh-output"
  (cd "$REPO" && PATH="$WORK/bin:$PATH" MODE=auto TARGET_COMMIT=$C3 TAG="sha-$C3" DIGEST=$D3 \
    GITHUB_OUTPUT="$WORK/gh-output" timeout 60 bash "$SCRIPT" apply) > "$WORK/out" 2>&1 || rc=$?
  check_last_line "$rc" 0 'bump-image: mode=auto skip=false commit=[0-9a-f]{40} attempt=2' || return 1
  if ! grep -qx 'bump-image: push 실패 attempt=1' "$WORK/out"; then echo "첫 push가 거절되지 않았다: $(cat "$WORK/out")"; return 1; fi
  intruder=$(cat "$WORK/intruder" 2> /dev/null) || true
  if [[ ! $intruder =~ ^[0-9a-f]{40}$ || $(git -C "$ORIGIN" rev-list --parents -n 1 "$intruder") != "$intruder $C3" ]]; then
    echo "끼어든 커밋이 C3 위에 만들어지지 않았다"
    return 1
  fi
  # 장치에 닿은 push는 두 번째 하나뿐이다(첫 push는 장치까지 가지 않았다). 갱신 커밋의 부모는 끼어든 커밋 하나다.
  check_updated 1 "$intruder" "$C3" "$D3" || return 1
  git -C "$ORIGIN" merge-base --is-ancestor "$intruder" refs/heads/main || { echo "끼어든 커밋이 원격 main에서 사라졌다"; return 1; }
  bots=$(git -C "$ORIGIN" rev-list --count --author='github-actions' refs/heads/main) || return 1
  if [[ $bots != 1 ]]; then echo "원격 main의 갱신 커밋이 ${bots}개다(기대 1)"; return 1; fi
  # 통과할 때 증거로 남기는 한 줄
  echo "장치에 닿은 push $(cat "$WORK/push-count")번, 원격 main: C3 → intruder → 갱신 커밋"
}

# 고정 실행에서 기록과 태그·digest가 모두 같으면 아무것도 하지 않는다.
pin_same_case() {
  local head rc=0
  make_apply_repo '' 0 || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply pin "$C2" "sha-$C2" "$D2" || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=pin skip=true 건너뜀.*이미 기록.*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

# 같은 태그에 다른 digest가 기록되어 있으면 덮지 않고 실패한다. 자동 모드는 순서 보호가 먼저라 같은 태그(같은 커밋)를
# 조상으로 건너뛰므로, 이 판정에 닿는 것은 고정 실행이다.
same_tag_case() {
  local head rc=0
  make_apply_repo '' 0 || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply pin "$C2" "sha-$C2" "$(fake_digest other)" || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*다른 digest.*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

# 고정 실행(수동)은 순서 보호를 하지 않는다: 기록(C2)보다 오래된 C1도 기록한다.
pin_older_case() {
  local rc=0
  make_apply_repo '' 0 || return 1
  run_apply pin "$C1" "sha-$C1" "$D1" || rc=$?
  check_one_line "$rc" 0 'bump-image: mode=pin skip=false commit=[0-9a-f]{40} attempt=1' '' || return 1
  check_updated 1 "$C3" "$C1" "$D1" || return 1
}

# 조상 판정이 git 오류(대상 커밋이 저장소에 없음)로 끝나면 조상 아님으로 읽지 않고 실패한다.
unknown_target_case() {
  local head rc=0 target
  make_apply_repo '' 0 || return 1
  target=$(fake_sha nowhere)
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  run_apply auto "$target" "sha-$target" "$D3" || rc=$?
  check_one_line "$rc" 1 'bump-image: error .*git 오류.*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

# 원격을 받지 못하면(git 오류) 실패한다.
fetch_error_case() {
  local rc=0
  make_apply_repo '' 0 || return 1
  mv "$ORIGIN" "$WORK/gone.git" || return 1
  run_apply auto "$C3" "sha-$C3" "$D3" || rc=$?
  check_last_line "$rc" 1 'bump-image: error .*git 오류.*' || return 1
}

# apply 입력 오류(종료 코드 2, push 없음). 인자: 대상 꼴(ok: C3, short: C3의 7자리), TAG 꼴(ok: sha-<대상>,
# other: 다른 커밋의 태그), DIGEST 꼴(ok|short)
apply_usage_case() {
  local head rc=0 target tag=sha- digest
  make_apply_repo '' 0 || return 1
  head=$(git -C "$REPO" rev-parse HEAD) || return 1
  if [[ $1 == ok ]]; then target=$C3; else target=${C3:0:7}; fi
  if [[ $2 == ok ]]; then tag+=$target; else tag+=$C2; fi
  if [[ $3 == ok ]]; then digest=$D3; else digest=sha256:1234; fi
  run_apply auto "$target" "$tag" "$digest" || rc=$?
  check_one_line "$rc" 2 'bump-image: error 사용법: .*' '' || return 1
  check_unchanged "$C3" "$head" || return 1
}

pass=0
fail=0

# 사례 하나를 하위 셸에서 돌리고 PASS 또는 FAIL 한 줄을 낸다. 통과한 사례가 남긴 증거 줄은 PASS 줄 뒤에 붙인다.
# 인자: 사례 이름, 함수와 인자
run_case() {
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

# AC-DEPLOY-007: 자동 모드로 P·Q·P′·Q′·Z, 수동 모드로 P·P′·Z
run_case 'classify-auto-P (이미지 항목만, 건너뜀)' classify_case auto P 0 'bump-image: mode=auto skip=true 건너뜀.*이미지 항목만.*' true
run_case 'classify-auto-P-merge (P′, 건너뜀)' classify_case auto PM 0 'bump-image: mode=auto skip=true 건너뜀.*이미지 항목만.*' true
run_case 'classify-auto-Q (진행)' classify_case auto Q 0 'bump-image: mode=auto skip=false' false
run_case 'classify-auto-Q-merge (Q′, 진행)' classify_case auto QM 0 'bump-image: mode=auto skip=false' false
run_case 'classify-auto-Z (부모 없음, 거절)' classify_case auto Z 1 'bump-image: error .*부모가 없.*' -
run_case 'classify-pin-P (거절)' classify_case pin P 1 'bump-image: error .*코드 커밋을 고르.*' -
run_case 'classify-pin-P-merge (P′, 거절)' classify_case pin PM 1 'bump-image: error .*코드 커밋을 고르.*' -
run_case 'classify-pin-Z (부모 없음, 거절)' classify_case pin Z 1 'bump-image: error .*부모가 없.*' -
# AC-DEPLOY-024: 수동 모드의 잘못된 입력 넷(40자리 아님, 도달 불가, 위의 P와 Z)
run_case 'classify-pin-bad-format (40자리 아님)' classify_case pin BAD 1 'bump-image: error .*형식.*' -
run_case 'classify-pin-unreachable (main에서 도달 불가)' classify_case pin U 1 'bump-image: error .*도달할 수 없.*' -
# REQ-DEPLOY-020: 40자리지만 커밋이 아닌 객체. 저장소에 있으므로 "없어 … 도달할 수 없다"가 아니라 종류를 밝힌 원인 줄로 거절한다.
run_case 'classify-pin-annotated-tag (주석 태그 객체, 거절)' classify_case pin TAG_OBJ 1 'bump-image: error .*커밋이 아니.*tag.*' -
run_case 'classify-pin-blob (blob 객체, 거절)' classify_case pin BLOB_OBJ 1 'bump-image: error .*커밋이 아니.*blob.*' -
run_case 'classify-pin-tree (tree 객체, 거절)' classify_case pin TREE_OBJ 1 'bump-image: error .*커밋이 아니.*tree.*' -
# 분기 보충: 저장소에 없는 커밋, 수동 모드의 코드 커밋, 주석 줄만·실행 비트만 바꾼 커밋, 도달 판정·바뀐 줄 읽기 git 오류,
# GITHUB_OUTPUT 없음·쓰기 실패, git 저장소 밖, 사용법 오류
run_case 'classify-pin-missing (저장소에 없는 커밋)' classify_case pin MISSING 1 'bump-image: error .*도달할 수 없.*' -
run_case 'classify-pin-code (코드 커밋, 진행)' classify_case pin Q 0 'bump-image: mode=pin skip=false' false
run_case 'classify-auto-comment-only (주석 줄만, 진행)' classify_case auto KC 0 'bump-image: mode=auto skip=false' false
run_case 'classify-auto-mode-only (실행 비트만, 바뀐 줄 없음, 진행)' classify_case auto KM 0 'bump-image: mode=auto skip=false' false
run_case 'classify-reach-git-error (도달 판정 종료 코드 128)' merge_base_error_case
run_case 'classify-line-diff-git-error (바뀐 줄 diff 종료 코드 128)' line_diff_error_case
run_case 'classify-no-github-output (출력 파일 없음)' no_output_case
run_case 'classify-github-output-dir (GITHUB_OUTPUT에 쓰지 못함)' gh_output_dir_case
run_case 'classify-not-a-repo (git 오류)' not_repo_case
run_case 'usage-no-subcommand' usage_case '' auto
run_case 'usage-unknown-subcommand' usage_case publish auto
run_case 'usage-bad-mode' usage_case classify manual
# AC-DEPLOY-005: 조상·같음·자손(sha-<40> 기록과 옛 7자리 기록), 기록된 커밋을 풀 수 없는 두 경우
run_case 'apply-auto-order (C1 조상 건너뜀, C2 같음 건너뜀, C3 자손 갱신)' order_case ''
run_case 'apply-auto-order-old-7 (옛 7자리 기록, 같은 판정)' order_case short
run_case 'apply-auto-unresolved-sha40 (이력에 없는 커밋)' unresolved_case "sha-$(fake_sha missing)"
run_case 'apply-auto-unresolved-old-7 (맞지 않는 옛 7자리)' unresolved_case 0000000
run_case 'apply-auto-old-7-ref-name (같은 이름의 브랜치로 풀지 않음)' ref_named_record_case
# AC-DEPLOY-006: push 경합 세 경우
run_case 'apply-race-1 ((가) 첫 push 거절, 모두 합쳐 두 번째에 성공)' race_case 1
run_case 'apply-race-3 ((나) 처음 세 push 거절, 네 번째에 성공)' race_case 3
run_case 'apply-race-4 ((다) 네 push 모두 거절)' race_case 4
# AC-DEPLOY-006 (가) 보충: 장치의 거절 없이 원격 main이 앞서 나가 낡은 push가 거절되는 경우(강제 push면 끼어든 커밋이 사라진다)
run_case 'apply-race-stale-push (장치 거절 없이 낡은 push 거절, 두 번째에 성공, 끼어든 커밋 유지)' stale_push_case
# 분기 보충: 고정 실행의 같음, 같은 태그·다른 digest, 수동 고정, 조상 판정 git 오류, 받기 실패,
# 계약과 다른 이미지 항목 셋, 입력 오류 셋
run_case 'apply-pin-same (기록과 같음, 아무것도 하지 않음)' pin_same_case
run_case 'apply-pin-same-tag-other-digest (덮지 않고 실패)' same_tag_case
run_case 'apply-pin-older (고정은 순서 보호 없음)' pin_older_case
run_case 'apply-auto-unknown-target (조상 판정 git 오류)' unknown_target_case
run_case 'apply-fetch-error (git 오류)' fetch_error_case
run_case 'apply-bad-entry-tag (기록된 newTag 형식 어긋남)' bad_entry_case tag 'newTag 값'
run_case 'apply-bad-entry-digest (기록된 digest 형식 어긋남)' bad_entry_case digest 'digest 값'
run_case 'apply-bad-entry-dup (newTag 줄 둘)' bad_entry_case dup '계약과 다르'
run_case 'apply-usage-target-format' apply_usage_case short ok ok
run_case 'apply-usage-tag-mismatch' apply_usage_case ok other ok
run_case 'apply-usage-bad-digest' apply_usage_case ok ok short

echo "요약: 통과 $pass, 실패 $fail"
[[ $fail -eq 0 ]]
