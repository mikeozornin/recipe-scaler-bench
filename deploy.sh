#!/usr/bin/env bash
# Deploy the static site. Wraps site/ansible/deploy-files.yml (local-only, gitignored).
#
#   ./deploy.sh                 # build + rsync dist/ + verify live site
#   ./deploy.sh --skip-build    # deploy the existing dist/ without rebuilding
#
# After a successful deploy, removes site/dist and the PNGs in tmp/download that
# are byte-identical to site/data/source-png. A failed deploy keeps everything,
# so it can be retried with --skip-build.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANSIBLE_DIR="$ROOT/site/ansible"

if [[ ! -f "$ANSIBLE_DIR/deploy-files.yml" ]]; then
  echo "deploy: $ANSIBLE_DIR/deploy-files.yml not found (site/ansible is local-only)" >&2
  exit 1
fi

if ! command -v ansible-playbook >/dev/null 2>&1; then
  echo "deploy: ansible-playbook is not installed" >&2
  exit 1
fi

cd "$ANSIBLE_DIR"

if [[ "${1:-}" == "--skip-build" ]]; then
  ansible-playbook deploy-files.yml -e skip_build=true
else
  ansible-playbook deploy-files.yml
fi

rm -rf "$ROOT/site/dist"

removed=0
for file in "$ROOT"/tmp/download/*.png; do
  [[ -f "$file" ]] || continue
  name="$(basename "$file")"
  case "$name" in
    *-2400@2x.png) source="$ROOT/site/data/source-png/2400/$name" ;;
    *) source="$ROOT/site/data/source-png/full/$name" ;;
  esac
  if cmp -s "$file" "$source"; then
    rm "$file"
    removed=$((removed + 1))
  fi
done
echo "deploy: removed site/dist and $removed uploaded PNGs from tmp/download"
