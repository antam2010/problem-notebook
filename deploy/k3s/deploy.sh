#!/bin/sh
set -eu

usage() {
  printf '%s\n' 'Usage: deploy/k3s/deploy.sh <namespace> <registry/image:commit> [--render]' >&2
  exit 2
}

[ "$#" -ge 2 ] && [ "$#" -le 3 ] || usage
namespace=$1
image=$2
mode=${3:-apply}
case "$mode" in apply|--render) ;; *) usage ;; esac
case "$namespace" in ""|*[!a-z0-9-]*|-*|*-) usage ;; esac
case "${image##*/}" in
  *:latest|*:|*[:@]*[!a-zA-Z0-9._:@-]) usage ;;
  *:*) ;;
  *) usage ;;
esac

deploy_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
manifest=$(mktemp)
trap 'rm -f "$manifest"' EXIT
kubectl --namespace "$namespace" set image --local \
  --filename "$deploy_dir/deployment.yaml" \
  "notebook=$image" "migrate=$image" --output yaml > "$manifest"

if [ "$mode" = "--render" ]; then
  cat "$manifest"
  printf '\n---\n'
  cat "$deploy_dir/service.yaml"
  exit 0
fi

kubectl --namespace "$namespace" get secret problem-notebook >/dev/null
kubectl --namespace "$namespace" apply --filename "$deploy_dir/service.yaml" --filename "$manifest"
kubectl --namespace "$namespace" rollout status deployment/problem-notebook --timeout=330s
