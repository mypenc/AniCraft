var a = [3,1,2]; a.sort(); check("sort", a.join("") == "123"); a.push(4); check("splice", a.splice(1,2).join("") == "23" && a.length == 2);
check("string", "hello".substr(1,3) == "ell" && "a,b".split(",").length == 2 && "AbC".toLowerCase() == "abc");
check("charcode", String.fromCharCode("A".charCodeAt(0) + 1) == "B"); check("number", Number("12") + int(3.9) == 15);
check("Math", Math.floor(2.7) == 2 && Math.max(1, 9) == 9 && Math.abs(-4) == 4); check("timer", getTimer() >= 0);
