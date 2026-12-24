check("math", 7 % 3 + 2 * 3 == 7); check("bit", (5 & 3) == 1 && (1 << 4) == 16 && (-1 >>> 28) == 15);
check("ternary", (1 > 0 ? "a" : "b") == "a"); var i = 5; i += 3; i++; i *= 2; check("compound", i == 18);
check("strict", 1 == "1" && !(1 === "1")); check("typeof", typeof "x" == "string" && typeof {} == "object");
