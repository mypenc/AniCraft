var m = _root.createEmptyMovieClip("m", 5); m._x = 10; m._y = 20; check("createclip", _root.m._x == 10 && m._parent == _root);
m.createEmptyMovieClip("in", 1); check("nested", _root["m"]["in"]._parent == m);
m.beginFill(0xFF0000, 100); m.moveTo(0,0); m.lineTo(20,0); m.lineTo(20,20); m.lineTo(0,20); m.endFill();
check("draw", m._width == 20 && m.hitTest(15, 25, true));
_root.createTextField("f", 6, 0, 0, 50, 20); f.text = "hi"; check("textfield", f.text == "hi");
var copy = m.duplicateMovieClip("d", 7); check("duplicate", _root.d != undefined); copy.removeMovieClip(); check("remove", _root.d == undefined);
