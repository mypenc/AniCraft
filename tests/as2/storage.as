var so = SharedObject.getLocal("t"); so.data.n = 5; so.flush(); check("sharedobject", SharedObject.getLocal("t").data.n == 5);
var x = new XML("<a b='1'><c/></a>"); check("xml", x.firstChild.attributes.b == "1");
