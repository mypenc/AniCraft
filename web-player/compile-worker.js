import init, { add_font, compile } from './compiler/anicraft_web_compile.js';

onmessage = async ({ data }) => {
  try {
    await init();
    for (const style of ['Regular', 'Bold'])
      add_font(new Uint8Array(await (await fetch(`fonts/LiberationSans-${style}.ttf`)).arrayBuffer()));
    const out = compile(data.fla, data.names, data.sources);
    const swf = out.swf;
    postMessage({ swf, info: JSON.parse(out.info) }, [swf.buffer]);
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
