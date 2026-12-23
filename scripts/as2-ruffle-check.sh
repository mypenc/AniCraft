#!/usr/bin/env bash
# CI check: export a movie with an AS2 frame script and confirm Ruffle runs it.
set -euo pipefail
mkdir -p out logs ruffle
python3 - <<'PY' > out/requests.jsonl
import json
src = ('var score = 0; function add(n) { score += n; } for (var i = 1; i <= 4; i++) { add(i); } '
       'trace("SCORE=" + score); _root.onEnterFrame = function() { trace("ENTERFRAME"); delete _root.onEnterFrame; };')
for i, (cmd, p) in enumerate([
    ("file.new", {}),
    ("script.set", {"text": src, "language": "actionscript1or2", "frame": 0}),
    ("file.export_swf", {"path": "out/as2.swf", "version": 8, "script_target": "as2"}),
], 1):
    print(json.dumps({"id": i, "cmd": cmd, "params": p}))
print(json.dumps({"cmd": "quit"}))
PY
target/release/anicraft-cli serve < out/requests.jsonl | tee logs/as2-export.log
test -s out/as2.swf
url=$(curl -sf -H "Authorization: Bearer $GITHUB_TOKEN" "https://api.github.com/repos/ruffle-rs/ruffle/releases?per_page=5" |
  python3 -c 'import sys,json;print(next(a["browser_download_url"] for r in json.load(sys.stdin) for a in r["assets"] if a["name"].endswith("linux-x86_64.tar.gz")))')
echo "Ruffle: $url"
curl -sfL "$url" | tar xz -C ruffle
bin=$(find ruffle -type f -name 'ruffle*' -perm -u+x | head -1)
RUST_LOG=warn,avm_trace=info timeout 40 xvfb-run -a "$bin" --no-gui -g gl out/as2.swf > logs/ruffle.log 2>&1 || true
cat logs/ruffle.log
for want in SCORE=10 ENTERFRAME; do
  if grep -q "$want" logs/ruffle.log; then echo "::notice::Ruffle traced $want"; else
    echo "::error::Ruffle did not trace $want. $(tail -c 900 logs/ruffle.log | tr '\n' ' ')"; exit 1; fi
done
