#!/usr/bin/env bash
# 일회용 PostgreSQL 18 컨테이너(postgres:18-bookworm)를 127.0.0.1의 빈 포트에 띄우고,
# 그 주소를 TEST_DATABASE_URL로 넘겨 Vitest를 실행한다. 받은 인자는 그대로 Vitest에 넘긴다.
#   예: npm run test:db -- --coverage
# 데이터는 tmpfs에만 두고, compose 프로젝트와 problem-notebook_postgres_data 볼륨은 건드리지 않는다.
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo"

if ! command -v docker >/dev/null 2>&1; then
  echo "test:db: docker is required to start the disposable PostgreSQL 18 container." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "test:db: cannot reach the Docker daemon. Start Docker and run the command again." >&2
  exit 1
fi

name="pn-test-pg-$$-$(date +%s)"
password="$(od -An -tx1 -N16 /dev/urandom | tr -d ' \n')"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
}
# 정리 보장: 정상 종료, 실패, 중단(Ctrl+C, kill) 어느 경로로 끝나도 EXIT trap이 컨테이너를 지운다.
# INT·TERM·HUP은 exit로 바꿔 EXIT trap을 거치게 한다. 명령 끝에 붙인 docker rm 한 줄로는 정리가 보장되지 않는다.
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

# 호스트의 게시 포트로 PostgreSQL SSLRequest를 보내 서버의 한 바이트 응답(N 또는 S)이 오는지 본다.
# 연결이 거절되는 경우(포트가 열리지 않음)도, 연결은 되지만 PostgreSQL이 답하지 않는 경우도 실패로 본다.
host_port_answers() {
  (
    exec 3<>"/dev/tcp/127.0.0.1/$1" || exit 1
    printf '\000\000\000\010\004\322\026\057' >&3
    IFS= read -r -n 1 -t 1 reply <&3 || exit 1
    [ "$reply" = N ] || [ "$reply" = S ]
  ) 2>/dev/null
}

# 컨테이너 안 확인을 통과해도 호스트의 게시 포트가 끝내 열리지 않는 경우가 있다. Docker Desktop(WSL2)은 무작위로 고른 포트가
# WSL 쪽에서 이미 쓰이고 있으면 노출에 실패하고(bind: address already in use) 다시 시도하지 않는데, docker run과 docker port는 성공한다.
# 그래서 호스트에서 PostgreSQL 응답까지 확인하고, 10초 안에 응답이 없으면 컨테이너를 새로 띄워 다른 포트를 받는다(최대 3번).
max_starts=3
for start in $(seq 1 "$max_starts"); do
  docker run --detach --rm --name "$name" \
    --env POSTGRES_USER=notebook_test \
    --env POSTGRES_PASSWORD="$password" \
    --env POSTGRES_DB=notebook_test \
    --tmpfs /var/lib/postgresql \
    --publish 127.0.0.1::5432 \
    postgres:18-bookworm -c fsync=off -c synchronous_commit=off >/dev/null

  address="$(docker port "$name" 5432/tcp | head -n 1)"
  port="${address##*:}"

  ready=no
  for _ in $(seq 1 60); do
    if ! docker container inspect "$name" >/dev/null 2>&1; then
      echo "test:db: the PostgreSQL 18 container stopped before it became ready." >&2
      exit 1
    fi
    if docker exec "$name" pg_isready --quiet --host 127.0.0.1 --username notebook_test --dbname notebook_test; then
      ready=yes
      break
    fi
    sleep 1
  done
  if [ "$ready" != yes ]; then
    echo "test:db: the PostgreSQL 18 container did not become ready within 60 seconds." >&2
    docker logs --tail 20 "$name" >&2 || true
    exit 1
  fi

  answered=no
  deadline=$((SECONDS + 10))
  while [ "$SECONDS" -lt "$deadline" ]; do
    if host_port_answers "$port"; then
      answered=yes
      break
    fi
    if ! docker container inspect "$name" >/dev/null 2>&1; then
      echo "test:db: the PostgreSQL 18 container stopped before it became ready." >&2
      exit 1
    fi
    sleep 0.5
  done
  if [ "$answered" = yes ]; then
    break
  fi

  docker rm --force "$name" >/dev/null 2>&1 || true
  if [ "$start" -eq "$max_starts" ]; then
    echo "test:db: PostgreSQL 18 became ready inside each of ${max_starts} containers, but the published port on 127.0.0.1 never answered (last port ${port}). Docker did not expose the port to this host; check Docker's port forwarding and run the command again." >&2
    exit 1
  fi
  echo "test:db: PostgreSQL 18 is ready inside the container, but 127.0.0.1:${port} did not answer within 10 seconds (Docker did not expose the published port to this host). Starting a new container on another port (attempt $((start + 1)) of ${max_starts})." >&2
done

export TEST_DATABASE_URL="postgresql://notebook_test:${password}@127.0.0.1:${port}/notebook_test"
status=0
"$repo/node_modules/.bin/vitest" run "$@" || status=$?
exit "$status"
