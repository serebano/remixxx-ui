#!/bin/sh
# Compiles the contracts and the README examples. Nothing is written into the repository.
# usage: sh site/ui-checks/shell-contracts.sh <node_modules with typescript and @types/react>
set -e
DEPS=$(cd "$1" && pwd); LIB=$(cd "$(dirname "$0")/../ui/lib" && pwd); W=$(mktemp -d "${TMPDIR:-/tmp}/rx-contracts.XXXXXX")
trap 'rm -rf "$W"' EXIT
mkdir "$W/lib"; cp "$LIB"/*.d.ts "$LIB/../../ui-checks/react-coming.d.ts" "$W/lib/"; cp "$LIB/../../ui-shell.md" "$W/lib/SHELL.md"; ln -s "$DEPS" "$W/node_modules"
cd "$W/lib"
awk -v q='```' '
  index($0, q) == 1 && !open { lang = substr($0, 4); if (lang == "ts" || lang == "tsx") { open = 1; name = (n ? sprintf("example-%02d.%s", n, lang) : "example-host.d.ts"); n++ }; next }
  index($0, q) == 1 && open { if (name != "example-host.d.ts") print "export {}" >> name; close(name); open = 0; next }
  open { print >> name }
  END { print n " blocks" }
' SHELL.md
node "$W/node_modules/typescript/bin/tsc" --version
node "$W/node_modules/typescript/bin/tsc" --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes \
  --target ES2022 --module ESNext --moduleResolution bundler --jsx react-jsx --lib ES2022,DOM,DOM.Iterable --types react \
  *.d.ts example-*.ts example-*.tsx && echo PASS
