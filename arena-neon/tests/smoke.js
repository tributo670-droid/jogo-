const puppeteer = require('puppeteer'), path = require('path');
(async () => {
  const b = await puppeteer.launch(), p = await b.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  for (const vp of [{ width:1280, height:720 }, { width:390, height:844, hasTouch:true, isMobile:true }]) {
    await p.setViewport(vp);
    await p.goto('file://' + path.resolve(__dirname, '../public/index.html'));
    await p.click('[data-nivel=facil]');
    await p.keyboard.press('KeyJ');
    await new Promise(r => setTimeout(r, 2000));
  }
  await b.close();
  console.log(erros.length ? erros : 'OK: sem erros');
  process.exit(erros.length ? 1 : 0);
})();
