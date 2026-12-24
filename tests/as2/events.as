var n = 0; _root.onEnterFrame = function() { if (++n == 2) { check("enterframe", true); delete _root.onEnterFrame; } };
var id = setInterval(function() { clearInterval(id); check("interval", true); }, 50);
check("key", Key.LEFT == 37 && !Key.isDown(Key.LEFT));
