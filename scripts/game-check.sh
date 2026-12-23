#!/usr/bin/env bash
# Can the exporter compile carykh/5b? Reports through annotations. Nothing from the game is kept.
set -uo pipefail
git clone -q --depth 1 https://github.com/carykh/5b /tmp/5b
out=$(timeout 900 target/release/anicraft-cli exec /tmp/5b/FSELA.fla file.export_swf '{"path":"/tmp/5b/out.swf","version":8,"script_target":"as2"}' 2>&1)
echo "::notice::exit=$? $(echo "$out" | tail -c 3000 | tr '\n' ' ')"
ls -l /tmp/5b/*.swf
