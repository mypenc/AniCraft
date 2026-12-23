import init, { set_fonts, compile } from './compiler/anicraft_web_compile.js';

onmessage = async ({ data }) => {
  try {
    await init();
    const font = async style => new Uint8Array(await (await fetch(`fonts/LiberationSans-${style}.ttf`)).arrayBuffer());
    set_fonts(await font('Regular'), await font('Bold'));
    const out = compile(data.fla, data.names, data.sources);
    const swf = out.swf;
    postMessage({ swf, info: JSON.parse(out.info) }, [swf.buffer]);
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
