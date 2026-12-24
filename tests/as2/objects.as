function P(n) { this.n = n; } P.prototype.get = function() { return this.n; };
check("prototype", new P(4).get() == 4 && (new P(1) instanceof P));
var o = {v: 2, f: function() { return this.v; }}; check("this", o.f() == 2);
var c = 0; var mk = function() { var x = 0; return function() { return ++x; }; }; var g = mk(); g(); check("closure", g() == 2);
with (o) { v = 9; } check("with", o.v == 9);
