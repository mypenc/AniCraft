#!/usr/bin/env bash
# Compile every tests/as2/*.as group with AniCraft, run it in Ruffle, report all failures at once.
set -uo pipefail
mkdir -p out/as2 logs ruffle
url=$(curl -sf -H "Authorization: Bearer $GITHUB_TOKEN" "https://api.github.com/repos/ruffle-rs/ruffle/releases?per_page=5" |
  python3 -c 'import sys,json;print(next(a["browser_download_url"] for r in json.load(sys.stdin) for a in r["assets"] if a["name"].endswith("linux-x86_64.tar.gz")))')
curl -sfL "$url" | tar xz -C ruffle
bin=$(find ruffle -type f -name 'ruffle*' -perm -u+x | head -1)
bad=""
for f in tests/as2/*.as; do
  n=$(basename "$f" .as)
  python3 - "$f" "$n" <<'PY' > out/as2/$n.jsonl
import json, sys
head = '''var row = 0; _root.createTextField("log", 9999, 5, 5, 540, 390); log.multiline = true;
function check(name, ok) { var line = (ok ? "PASS " : "FAIL ") + name; trace(line); log.text += line + "\\n"; }
'''
src = head + open(sys.argv[1]).read() + '\ntrace("DONE");\n'
for i, (c, p) in enumerate([("file.new", {}), ("script.set", {"text": src, "language": "actionscript1or2", "frame": 0}),
    ("file.export_swf", {"path": f"out/as2/{sys.argv[2]}.swf", "version": 8, "script_target": "as2"})], 1):
    print(json.dumps({"id": i, "cmd": c, "params": p}))
print(json.dumps({"cmd": "quit"}))
PY
  target/release/anicraft-cli serve < out/as2/$n.jsonl > logs/$n.export.log 2>&1
  note=$(grep -oE 'script skipped[^"]*' logs/$n.export.log | head -1)
  RUST_LOG=warn,avm_trace=info timeout 8 xvfb-run -a "$bin" --no-gui -g gl out/as2/$n.swf > logs/$n.ruffle.log 2>&1
  fails=$(grep -oE 'FAIL [a-zA-Z]+' logs/$n.ruffle.log | sort -u | tr '\n' ' ')
  passes=$(grep -cE 'PASS ' logs/$n.ruffle.log)
  grep -q DONE logs/$n.ruffle.log || fails="$fails(never finished)"
  echo "::notice::$n: $passes passed ${fails:+| $fails} ${note:+| $note}"
  [[ -n "$fails$note" ]] && bad="$bad $n"
done
[[ -z "$bad" ]] || { echo "::error::failing groups:$bad"; exit 1; }
