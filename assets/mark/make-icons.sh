#!/bin/bash
# Run on macOS with an optional output directory. No changes to the source art.
set -euo pipefail
source_dir=$(cd "$(dirname "$0")" && pwd)
out=${1:-.}
mkdir -p "$out"
work=$(mktemp -d "${TMPDIR:-/tmp}/remixxx-mark.XXXXXXXX")
trap 'rm -rf "$work"' EXIT

sips -s format png "$source_dir/Mark.svg" --out "$work/grid.png" >/dev/null
sips -s format png "$source_dir/MarkTemplate.svg" --out "$out/MarkTemplate@2x.png" >/dev/null
sips -z 18 18 "$out/MarkTemplate@2x.png" --out "$out/MarkTemplate.png" >/dev/null

make_icon() {
  local name=$1 image=$2 dir="$work/$1.iconset" points scale pixels suffix
  mkdir "$dir"
  for points in 16 32 128 256 512; do
    for scale in 1 2; do
      pixels=$((points * scale))
      suffix=''
      if [[ $scale == 2 ]]; then suffix=@2x; fi
      sips -z "$pixels" "$pixels" "$image" \
        --out "$dir/icon_${points}x${points}${suffix}.png" >/dev/null
    done
  done
  iconutil -c icns "$dir" -o "$out/$name.icns"
}

make_icon Mark "$work/grid.png"
# The current app artwork reaches the canvas edges. For a host that adds
# its own inset, rasterize the same tile without the 100 px grid margins.
sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824"/' "$source_dir/Mark.svg" > "$work/full.svg"
sips -s format png "$work/full.svg" --out "$work/full.png" >/dev/null
make_icon MarkFullBleed "$work/full.png"
