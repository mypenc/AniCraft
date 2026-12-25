#!/usr/bin/env python3
"""Test builds of carykh/5b that jump straight into a level, run in Ruffle and screenshot."""
import json, os, subprocess

GAME = "/tmp/5b"
BIN = subprocess.check_output("find ruffle -type f -name 'ruffle*' -perm -u+x | head -1", shell=True, text=True).strip()
HOOK = """
_root.__t = setInterval(function() {
    clearInterval(_root.__t);
    trace("DEBUG loaded levelCount=" + _root.levelCount);
    levelProgress = %d;
    _root.menuMovieClip.removeMovieClip();
    playLevel(%d);
    white._alpha = 100;
    trace("DEBUG entered level " + (currentLevel + 1) + " menuScreen=" + menuScreen);
    _root.__n = 0;
    _root.__w = setInterval(function() {
        var c = levelChar.char0;
        trace("DEBUG t" + _root.__n + " y=" + char[0].y + " vy=" + char[0].vy + " state=" + char[0].charState + " menu=" + menuScreen + " cut=" + cutScene + " clip=" + c._x + "," + c._y + " f=" + c._currentframe + " w=" + c._width + " a=" + c._alpha + " vis=" + c._visible + " cam=" + cameraX + "," + cameraY + " lc=" + levelChar._x + "," + levelChar._y);
        if (++_root.__n > 5) clearInterval(_root.__w);
    }, 500);
}, 5000);
"""

cli = subprocess.Popen(["target/release/anicraft-cli", "serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
sent = 0
def call(cmd, params):
    global sent
    sent += 1
    cli.stdin.write(json.dumps({"id": sent, "cmd": cmd, "params": params}) + "\n")
    cli.stdin.flush()
    while True:
        line = cli.stdout.readline()
        if not line:
            raise SystemExit(f"::error::{cmd}: the CLI closed")
        reply = json.loads(line)
        if reply.get("id") == sent:
            break
    if reply.get("ok") is False or "error" in reply:
        raise SystemExit(f"::error::{cmd}: {str(reply)[:600]}")
    return reply.get("result", reply)

def find(v):
    """The root timeline script that defines playLevel, with its layer and frame."""
    if isinstance(v, dict):
        if "function playLevel" in str(v.get("text", "")) and "layer" in v:
            return v
        v = list(v.values())
    if isinstance(v, list):
        for x in v:
            r = find(x)
            if r:
                return r

call("file.open", {"path": f"{GAME}/FSELA.fla"})
os.makedirs("shots", exist_ok=True)
call("file.save_as", {"path": os.path.abspath("shots/doc.anicraft")})
listing = call("script.list", {})
s = find(listing)
if not s:
    raise SystemExit("::error::no playLevel script: " + json.dumps(listing)[:600])
frame = s.get("frame", s.get("keyframe", 3))
os.makedirs("shots", exist_ok=True)
for level in (1, 2, 4):
    call("script.set", {"text": s["text"] + HOOK % (level - 1, level - 1), "layer": s["layer"], "frame": frame})
    call("file.export_swf", {"path": f"{GAME}/level{level}.swf", "version": 8, "script_target": "as2"})
    run = f'''"{BIN}" --no-gui -g gl --width 960 --height 540 {GAME}/level{level}.swf > shots/level{level}.log 2>&1 &
p=$!; sleep 10; import -window root shots/level{level}-a.png
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do xdotool key Return; sleep 0.7; done
sleep 4; import -window root shots/level{level}-b.png
xdotool keydown Right; sleep 1; xdotool keyup Right; sleep 1; import -window root shots/level{level}-c.png; kill $p'''
    subprocess.run(["xvfb-run", "-a", "-s", "-screen 0 960x540x24", "bash", "-c", run], env={**os.environ, "RUST_LOG": "warn,avm_trace=info"})
    log = open(f"shots/level{level}.log", errors="replace").read()
    notes = [l.split("avm_trace:")[-1].strip() for l in log.splitlines() if "DEBUG" in l or "ERROR" in l]
    print(f"::notice::level {level}: " + " | ".join(notes[:12])[:600])

# The original game's level 1, by clicking New Game then 001, as the reference picture.
def click(x, y):
    return f"xdotool mousemove {x} {y} sleep 1 mousedown 1 sleep 0.3 mouseup 1; "
ref = (f'"{BIN}" --no-gui -g gl --width 960 --height 540 {GAME}/5b.swf > /dev/null 2>&1 & p=$!; sleep 12; '
       + click(770, 362) + "sleep 5; " + click(91, 108) + "sleep 10; import -window root shots/original-level1.png; kill $p")
subprocess.run(["xvfb-run", "-a", "-s", "-screen 0 960x540x24", "bash", "-c", ref])
