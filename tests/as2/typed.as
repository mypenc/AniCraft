var a:Number = 1; var b:Array = [a, 2]; function add(x:Number, y:Number):Number { return x + y; }
check("typed", add(b[0], b[1]) == 3);
var q = 0; for (j:Number = 0; j < 3; j++) { q++; } check("typedforinit", q == 3);
