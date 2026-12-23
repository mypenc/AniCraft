#!/usr/bin/env bash
# Export a .fla to an AS2 SWF and, if Ruffle is installed, play it.
# Usage: scripts/test-swf.sh game.fla [out.swf]
set -euo pipefail
fla=${1:?usage: test-swf.sh game.fla [out.swf]}
out=${2:-${fla%.*}.swf}
cli=${ANICRAFT_CLI:-target/release/anicraft-cli}
"$cli" exec "$fla" file.export_swf "{\"path\":\"$out\",\"version\":8,\"script_target\":\"as2\"}"
test -s "$out"
echo "wrote $out"
if command -v ruffle >/dev/null; then ruffle "$out"; else echo "Ruffle not found: open $out in Ruffle (https://ruffle.rs)"; fi
