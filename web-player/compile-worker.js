import init, { compile } from './compiler/anicraft_web_compile.js';

onmessage = async ({ data }) => {
  try {
    await init();
    const out = compile(data.fla, data.names, data.sources);
    const swf = out.swf;
    postMessage({ swf, info: JSON.parse(out.info) }, [swf.buffer]);
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
