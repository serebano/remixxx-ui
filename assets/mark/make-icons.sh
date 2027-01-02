#!/bin/bash
# Run on macOS: make-icons.sh [output directory] [remixxx|model|studio]. No changes to the source art.
# The palette names the app: Remixxx on white (the default), Model on ink, Studio on rose.
set -euo pipefail
source_dir=$(cd "$(dirname "$0")" && pwd)
out=${1:-.}
case ${2:-remixxx} in
  remixxx) mark="$source_dir/Mark.svg" ;;
  model|studio) mark="$source_dir/Mark-$2.svg" ;;
  *) echo "Unknown palette: $2. Use remixxx, model or studio." >&2; exit 2 ;;
esac
mkdir -p "$out"
work=$(mktemp -d "${TMPDIR:-/tmp}/remixxx-mark.XXXXXXXX")
trap 'rm -rf "$work"' EXIT

sips -s format png "$mark" --out "$work/grid.png" >/dev/null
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
sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824"/' "$mark" > "$work/full.svg"
sips -s format png "$work/full.svg" --out "$work/full.png" >/dev/null
make_icon MarkFullBleed "$work/full.png"

# Web files of the same mark, for sites and download pages.
# favicon.svg and the PNGs are the tile to its edges; a browser or a phone adds no inset of its own.
sed 's/ width="1024" height="1024" viewBox="0 0 1024 1024"/ viewBox="100 100 824 824"/' "$mark" > "$out/favicon.svg"
# Apple touch and maskable icons are square to the edges: the system cuts its own corners.
sed -e 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824"/' -e 's/ rx="184"//' -e '/stroke-opacity/d' "$mark" > "$work/square.svg"
sips -s format png "$work/square.svg" --out "$work/square.png" >/dev/null
sips -z 192 192 "$work/full.png" --out "$out/icon-192.png" >/dev/null
sips -z 512 512 "$work/full.png" --out "$out/icon-512.png" >/dev/null
sips -z 180 180 "$work/square.png" --out "$out/apple-touch-icon.png" >/dev/null
sips -z 512 512 "$work/square.png" --out "$out/icon-maskable-512.png" >/dev/null
sips -z 48 48 "$work/full.png" --out "$work/48.png" >/dev/null
sips -s format ico "$work/48.png" --out "$out/favicon.ico" >/dev/null
