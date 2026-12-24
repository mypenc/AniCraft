var n = 0; for (var i = 0; i < 10; i++) { if (i == 2) continue; if (i == 5) break; n += i; } check("for", n == 8);
var w = 0; while (w < 3) w++; do { w++; } while (w < 6); check("while", w == 6);
var s = ""; var o = {a:1, b:2}; for (var k in o) s += k; check("forin", s.length == 2);
var r = ""; switch (2) { case 1: r = "one"; break; case 2: r = "two"; break; default: r = "no"; } check("switch", r == "two");
var t = 0; try { throw "x"; } catch (e) { t = 1; } finally { t++; } check("try", t == 2);
