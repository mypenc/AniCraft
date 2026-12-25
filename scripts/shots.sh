#!/usr/bin/env bash
# Screenshot the original 5b.swf and AniCraft's compile of FSELA.fla, side by side.
set -uo pipefail
git clone -q --depth 1 https://github.com/carykh/5b /tmp/5b
# The corrected level file (the one in the game repo has a bad line).
curl -sfL -A Mozilla/5.0 https://battlefromdreamisland.com/5b/levels.txt -o /tmp/levels.txt
if echo "0df3b8a292f9c319a4e65c89a10409534a7428f08b6109eeca04eb40017b3c34  /tmp/levels.txt" | sha256sum -c --quiet; then
  cp /tmp/levels.txt /tmp/5b/levels.txt; echo "::notice::using the corrected levels.txt"
else
  echo "::warning::could not fetch the corrected levels.txt (or it changed)"
fi
cp /tmp/5b/Character.as /tmp/5b/levels.txt ruffle/ 2>/dev/null
target/release/anicraft-cli exec /tmp/5b/FSELA.fla file.export_swf '{"path":"/tmp/5b/ours.swf","version":8,"script_target":"as2"}' > shots-export.log 2>&1
echo "::notice::export: $(tail -c 900 shots-export.log | tr '\n' ' ')"
sed -i 's/\r$//; s/$/\r/' /tmp/5b/levels.txt
bin=$(find ruffle -type f -name 'ruffle*' -perm -u+x | head -1)
mkdir -p shots
export bin
for n in 5b ours; do
  xvfb-run -a -s "-screen 0 960x540x24" bash -c '
    "$bin" --no-gui -g gl --width 960 --height 540 /tmp/5b/'$n'.swf > /dev/null 2>&1 &
    p=$!; sleep 12; import -window root shots/'$n'-1.png
    # "New game", then whatever follows.
    xdotool mousemove 770 362 sleep 1 mousedown 1 sleep 0.3 mouseup 1; sleep 6; import -window root shots/'$n'-2.png
    for i in 1 2 3 4 5 6 7 8; do xdotool key Return mousemove 800 480 mousedown 1 sleep 0.2 mouseup 1; sleep 1; done
    sleep 3; import -window root shots/'$n'-3.png; kill $p'
done
for i in 1 2 3; do convert shots/5b-$i.png shots/ours-$i.png +append -resize 1400x shots/cmp-$i.png; done
python3 scripts/levels.py > shots/levels.out 2>&1; cat shots/levels.out
cp /tmp/5b/ours.swf shots/
cd shots; git init -q -b native-shots; git config user.name mypenc; git config user.email 338947253+mypenc@users.noreply.github.com
git add -A .; git commit -qm shots; git push -qf "https://x-access-token:$GITHUB_TOKEN@github.com/$GITHUB_REPOSITORY" native-shots
