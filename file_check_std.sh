#!/usr/bin/env bash
set -u

script_name="$(basename "$0")"
path="${1:?usage: $script_name <path>}"

if [[ -d "$path" ]]; then
  echo "dir"
elif [[ -f "$path" ]]; then
  echo "file"
else
  echo "missing"
fi


kind="missing"

[[ -d "$path" ]] && kind="dir"
[[ -f "$path" ]] && kind="file"
[[ -f "$path" && -s "$path" ]] && kind="file (non-empty)"
[[ -f "$path" && ! -s "$path" ]] && kind="file (empty)"

echo "$kind"
