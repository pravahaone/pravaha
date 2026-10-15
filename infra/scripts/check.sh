#!/bin/sh
# Checks the infrastructure code: its formatting, then each module and each
# site's root module validated and tested against stand-in providers,
# and the backup's scripts. Needs OpenTofu (`tofu`) and its registry, and
# applies nothing.
set -eu
cd "$(dirname "$0")/../.."

for dir in infra apps/*/infra; do
  [ -d "$dir" ] && tofu fmt -check -recursive "$dir"
done

for dir in infra/modules/* apps/*/infra; do
  [ -d "$dir" ] || continue
  echo "== $dir"
  tofu -chdir="$dir" init -backend=false -input=false >/dev/null
  tofu -chdir="$dir" validate -no-color
  if ls "$dir"/tests/*.tftest.hcl >/dev/null 2>&1; then
    tofu -chdir="$dir" test -no-color
  fi
done

if command -v shellcheck >/dev/null; then
  shellcheck -x infra/backup/*.sh
else
  echo "check.sh: shellcheck is not installed, so the backup's scripts went unchecked" >&2
  exit 1
fi
