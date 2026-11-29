const assert = require('node:assert/strict'),
  http = require('node:http'),
  path = require('node:path'),
  fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'),
  mount = '/knots/';
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://test');
  let f = path.resolve(root, pathname.slice(mount.length) || 'index.html');
  if (pathname.endsWith('/') && f !== path.join(root, 'index.html')) f = path.join(f, 'index.html');
  if (
    !pathname.startsWith(mount) ||
    !f.startsWith(root + path.sep) ||
    !fs.statSync(f, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
async function run() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + mount;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, reducedMotion: 'reduce' }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|VALIDATE_STATUS/.test(m.text())) errors.push(m.text());
    });
    const id = (name) => page.locator('#' + name),
      get = async (idName) => (await id(idName).textContent()) || '';
    await page.goto(base);
    const { chapters, visualizationsFor } = await import('../../atlas/course.mjs');
    const topics = page.locator('#chapters > section');
    assert.equal(await topics.count(), chapters.length);
    for (const chapter of chapters) {
      const section = page.getByRole('region', { name: chapter.title, exact: true });
      assert.equal(await section.getByRole('heading', { level: 2 }).innerText(), chapter.title);
      const entries = visualizationsFor(chapter);
      assert.equal(await section.getByRole('link').count(), entries.length);
      for (const { title, href, summary } of entries) {
        const link = section.getByRole('link', { name: title, exact: true });
        assert.equal(await link.getAttribute('href'), href);
        assert.equal(await link.locator('+ p').innerText(), summary);
        assert.equal((await page.request.get(base + href)).status(), 200, href);
      }
    }
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:chapter|unit)\s+\d/i);
    const paths = chapters.map((chapter) => chapter.path);
    await page.locator('#theorems summary').click();
    assert.equal(await page.locator('#theorems dt').count(), 4);
    await page.locator('#theorems summary').click();
    const screenshots = process.env.ATLAS_SCREENSHOTS;
    if (screenshots) {
      fs.mkdirSync(screenshots, { recursive: true });
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(screenshots, 'hub.png') });
    }
    await page.getByRole('link', { name: 'Scramble Threads', exact:true }).click();
    await page.locator('#scene canvas').waitFor();
    assert.equal(await get('intact'), '12 / 27');
    await page.waitForFunction(() => /^\d+$/.test(document.getElementById('cross-count').textContent));
    assert.equal(await id('graphics').isVisible(), false);
    await id('timeline').fill('0');
    assert.equal(await get('intact'), '27 / 27');
    await id('next').click();
    assert.equal(await get('intact'), '7 / 27');
    await id('previous').click();
    assert.equal(await get('intact'), '27 / 27');
    await id('word').fill('[{"axis":"depth","sliceIndex":2,"dir":-1}]');
    await id('apply').click();
    assert.match(await get('landing'), /F9 and B9/);
    await id('inverse').click();
    await page.waitForFunction(() => document.getElementById('progress').textContent==='2 of 2');
    assert.equal(await get('intact'), '27 / 27');
    assert.doesNotMatch(await get('travel'), /^0\.0 /);
    await id('word').fill('Q');
    await id('apply').click();
    assert(await id('error').isVisible());
    assert.equal(await get('intact'), '27 / 27');
    await id('word').fill("R U R' U' M E S F2");
    await id('apply').click();
    await id('solo').check();
    await id('solo').uncheck();
    if (screenshots) await page.screenshot({path:path.join(screenshots,'scramble-threads.png')});
    await id('trefoil').click();
    assert(await id('solo').isDisabled());
    assert.equal(new URL(page.url()).searchParams.get('view'),'trefoil');
    await page.reload();
    assert.equal(await id('trefoil').getAttribute('aria-pressed'),'true');
    if (screenshots) await page.screenshot({path:path.join(screenshots,'scramble-trefoil.png')});
    await page.goto(base+'scramble-threads.html?view=trefoil&moves=F&step=0&tile=F3');
    const replayTap = await page.evaluate(async () => {
      const THREE = await import('three');
      const rect = document.querySelector('#scene canvas').getBoundingClientRect();
      const aspect = rect.width / rect.height;
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) / Math.min(1,aspect)));
      const camera = new THREE.PerspectiveCamera(fov,aspect,.1,60);
      camera.position.set(3.6,2.65,4);
      camera.lookAt(0,0,0); camera.updateMatrixWorld();
      const p = new THREE.Vector3(-2/3,2/3,1).project(camera);
      return [rect.x + (1+p.x)*rect.width/2,rect.y + (1-p.y)*rect.height/2];
    });
    await page.mouse.click(...replayTap);
    assert.match(await get('stage-pair'), /F1 ↔ B7/);
    const beforeTurn = await get('scramble-contacts');
    const homeLabels = text => text.split(' · ')[1].split(', ');
    for(const id of ['F1','B7','R7','L1','U3','D1']) assert(homeLabels(beforeTurn).includes(id),id);
    await id('next').click();
    const afterTurn = await get('scramble-contacts');
    for(const id of ['F1','B7','R7','L1','U3','D1']) assert(homeLabels(afterTurn).includes(id),id);
    assert.notEqual(afterTurn,beforeTurn,'incidental tile contacts follow the moving route');
    await id('previous').click();
    assert.equal(await get('scramble-contacts'),beforeTurn);
    await id('bundle').click();
    assert(await id('scramble-contacts').isHidden());
    await id('random').click();
    assert.equal(await id('timeline').getAttribute('max'),'20');
    await id('play').click();
    await page.setViewportSize({ width: 360, height: 800 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth+1));
    await id('next').click();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(base+'scramble-threads.html?moves=M+R&step=0&view=trefoil&tile=F3');
    await id('play').click();
    await page.waitForFunction(() => document.getElementById('stage-step').textContent.startsWith('Turning'));
    await id('play').click();
    await id('timeline').fill('2');
    await id('pair').selectOption('0');
    assert.match(await get('stage-pair'), /F1/);
    await page.waitForFunction(() => /^\d+$/.test(document.getElementById('cross-count').textContent));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.getByRole('link', {name:'All visualizations'}).click();
    await page.setViewportSize({ width: 1280, height: 850 });
    for (const { href, title } of chapters.flatMap(visualizationsFor).filter(e => e.href.startsWith('atlas/') && e.href.includes('?view='))) {
      await page.getByRole('link', { name: title, exact: true }).click();
      const view = new URL(base + href).searchParams.get('view');
      assert.equal(await id('topic').inputValue(), view);
      await page.getByRole('link', { name: 'All visualizations' }).click();
    }
    await page.goto(base + 'atlas/covering.html?example=1&view=tree#lab');
    await id('topic').selectOption('helix');
    await page.reload();
    assert.equal(await id('topic').inputValue(), 'helix');
    assert.equal(new URL(page.url()).searchParams.get('example'), '1');
    assert.equal(new URL(page.url()).hash, '#lab');
    await page.goto(base);
    await page.getByRole('link', { name: 'Antipodal Sticker Pairs' }).click();
    await page.locator('html.ready').waitFor();
    await id('sticker-grid').getByRole('button', {name:'F1',exact:true}).click();
    assert.equal(await get('contact-readout'),'Touched tiles (12) · F1, F4, B7, B8, R7, R8, L1, L4, U2, U3, D1, D4');
    assert.deepEqual(await page.locator('#sticker-grid [data-contact="true"]').allTextContents(), ['F1','F4']);
    await id('sticker-face').selectOption('B');
    assert.deepEqual(await page.locator('#sticker-grid [data-contact="true"]').allTextContents(), ['B7','B8']);
    assert.deepEqual(await page.locator('#sticker-grid [data-pair="true"]').allTextContents(), ['B7']);
    assert.match(await get('pair-readout'),/F1 ↔ B7/);
    await id('r-slider').fill('0.16');
    assert.equal(await id('sticker-face').inputValue(),'B');
    assert.deepEqual(await page.locator('#sticker-grid [data-contact="true"]').allTextContents(), ['B5','B7','B8']);
    await id('r-slider').fill('0.34');
    const { stickers, antipode, routeFor } = await import('../../trefoil-stickers.mjs');
    for (const s of stickers) {
      await id('sticker-face').selectOption(s.face.id);
      await id('sticker-grid').getByRole('button', { name: s.id, exact: true }).click();
      assert.equal(await get('pair-readout'), s.id + ' ↔ ' + antipode(s).id + ' · ' + s.kind + ' stickers');
      const route = routeFor(s);
      assert((await get('cycle-info')).endsWith([...route, route[0]].map(t => t.id).join(' → ')));
    }
    await id('sticker-face').selectOption('F');
    await id('sticker-grid').getByRole('button', { name: 'F3' }).click();
    await page.reload();
    await page.locator('html.ready').waitFor();
    assert.equal(await get('pair-readout'), 'F3 ↔ B9 · corner stickers');
    await id('r-slider').fill('0.16');
    assert.equal(await get('R-val'), '0.70');
    if (screenshots) await page.screenshot({ path: path.join(screenshots, 'sticker-pairs.png') });
    // Tap the projected center of the front face at the default camera pose.
    const front = await page.evaluate(async () => {
      const THREE = await import('three');
      const camera = new THREE.PerspectiveCamera(42, innerWidth/innerHeight, 0.1, 100);
      camera.position.set(3.6, 2.7, 3.8);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const p = new THREE.Vector3(0, 0, 1).project(camera);
      return [(1+p.x)*innerWidth/2, (1-p.y)*innerHeight/2];
    });
    await page.mouse.click(...front);
    assert.equal(await get('pair-readout'), 'F5 ↔ B5 · center stickers');
    await page.setViewportSize({ width: 360, height: 800 });
    await id('toggle-controls').click();
    await id('sticker-grid').getByRole('button', { name: 'F2' }).click();
    assert.equal(await get('pair-readout'), 'F2 ↔ B8 · edge stickers');
    await id('toggle-controls').click();
    assert.match(await get('sticker-legend'), /F2 ↔ B8/);
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto(base);
    await page.getByRole('link', { name: 'Pierced Trefoil Cube' }).click();
    await page.locator('html.ready').waitFor();
    assert.equal(await page.locator('#canvas-wrap canvas').count(), 1);
    await id('r-slider').fill('0.46');
    assert.equal(await get('R-val'), '0.49');
    await id('chk-torus').uncheck();
    await id('btn-diag').click();
    await id('btn-equators').click();
    assert.match(await get('cycle-info'), /two opposite face centers/);
    assert(await id('r-slider').isDisabled());
    assert.equal(await id('btn-equators').getAttribute('aria-pressed'), 'true');
    await id('btn-trefoil').click();
    assert(await id('r-slider').isEnabled());
    assert.match(await get('cycle-info'), /Six face-center visits/);
    await id('btn-iso').click();
    if (screenshots) await page.screenshot({ path: path.join(screenshots, 'cube.png') });
    await page.setViewportSize({ width: 360, height: 800 });
    assert.equal(await id('panel-controls').isVisible(), false);
    await id('toggle-controls').click();
    await id('btn-equators').click();
    assert.equal(await id('btn-equators').getAttribute('aria-pressed'), 'true');
    await id('toggle-controls').click();
    assert.equal(await id('panel-controls').isVisible(), false);
    if (screenshots) await page.screenshot({ path: path.join(screenshots, 'cube-phone.png') });
    await page.getByRole('link', { name: 'All visualizations' }).click();
    await page.waitForURL(base + '#chapters');
    await page.setViewportSize({ width: 1280, height: 850 });
    const go = async (i) => {
      await page.goto(base + paths[i - 1]);
    };
    await go(1);
    await id('max').click();
    assert.match(await get('result'), /∞/);
    await go(2);
    await id('center').fill('-1');
    assert.match(await get('result'), /∅/);
    await go(4);
    await id('zoom').fill('6');
    await id('topic').selectOption('cover');
    await id('interval').selectOption('closed');
    await id('terms').fill('6');
    assert.match(await get('result'), /Finite subcover/);
    await id('topic').selectOption('infinity');
    await id('radius').fill('30');
    assert.match(await get('result'), /0.07/);
    await go(5);
    await id('stamp').click();
    await id('paintB').click();
    await id('stamp').click();
    assert.match(await get('result'), /touches/);
    await id('topic').selectOption('origins');
    assert.match(await get('result'), /distinct limits/);
    await go(6);
    await id('step').click();
    assert.match(await get('result'), /Iteration 1/);
    await go(7);
    await id('wind').fill('0');
    await id('tight').fill('1');
    assert.match(await get('result'), /null-homotopic/);
    await go(8);
    await id('turn').fill('1');
    assert.match(await get('result'), /lifted coordinate 1.00/);
    await id('topic').selectOption('tree');
    for (const c of 'abBA') await id('letter' + c).click();
    assert.match(await get('result'), /distance from root 0/);
    await page.locator('.sequence a').last().click();
    assert(page.url().endsWith('/atlas/rp2.html'));
    await page.waitForFunction(() => document.getElementById('immersion')?.dataset.renderer === 'webgl');
    const states = () =>
      page.evaluate(() =>
        ['line', 'sphere', 'disk', 'band'].map((s) => document.getElementById(s).toDataURL())
      );
    const a = await states();
    await id('lat').fill('47');
    const b = await states();
    assert(
      a.every((x, i) => x !== b[i]),
      'all four diagrams track the same point'
    );
    await id('single').click();
    await id('relax').click();
    assert.match(await get('feedback'), /antipode/);
    assert(await id('amount').isDisabled());
    await id('double').click();
    await id('relax').click();
    assert.equal(await id('amount').inputValue(), '100');
    assert.match(await get('lift'), /even class/);
    await id('model').selectOption('boy');
    await id('intersections').uncheck();
    assert.match(await get('modelText'), /Boy’s surface/);
    // A real freehand diameter joins antipodes. The canvas uses a unit disk and a centered chart.
    await id('draw').click();
    await id('disk').scrollIntoViewIfNeeded();
    const rect = await id('disk').boundingBox(),
      k = Math.min(rect.width / 3.6, rect.height / 2.4),
      cx = rect.x + rect.width / 2,
      cy = rect.y + rect.height / 2;
    await page.mouse.move(cx + k, cy);
    await page.mouse.down();
    await page.mouse.move(cx - k, cy, { steps: 60 });
    await page.mouse.up();
    if (!(await id('closeLoop').isDisabled())) await id('closeLoop').click();
    assert.match(await get('lift'), /odd class/);
    await id('disk').scrollIntoViewIfNeeded();
    const r2 = await id('disk').boundingBox(),
      cy2 = r2.y + r2.height / 2;
    await page.mouse.move(cx + k, cy2);
    await page.mouse.down();
    await page.mouse.move(cx - k, cy2, { steps: 60 });
    await page.mouse.up();
    if (!(await id('closeLoop').isDisabled())) await id('closeLoop').click();
    assert.match(await get('lift'), /even class/);
    await id('relax').click();
    assert.equal(await id('amount').inputValue(), '100');
    if (screenshots) {
      await id('double').click();
      await id('trace').fill('32');
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(screenshots, 'projective.png'), fullPage: true });
    }
    await go(10);
    for (let i = 0; i < 3; i++) await id('nextMove').click();
    assert.match(await get('result'), /3 crosscaps/);
    assert(await id('nextMove').isDisabled());
    await id('prevMove').click();
    assert.match(await get('result'), /Move 2\/3/);
    const mobile = await browser.newContext({
      viewport: { width: 360, height: 800 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce'
    });
    await mobile.addInitScript(() => {
      const old = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...args) {
        return t.startsWith('webgl') ? null : old.call(this, t, ...args);
      };
    });
    const phone = await mobile.newPage();
    phone.on('pageerror', (e) => errors.push(e.stack || e.message));
    for (const p of ['', ...paths.filter((p) => p.startsWith('atlas/'))]) {
      await phone.goto(base + p);
      if (p) await phone.locator('canvas').first().waitFor();
      assert(
        await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'fits phone ' + p
      );
    }
    await phone.goto(base + 'atlas/rp2.html');
    await phone.locator('#model').selectOption('boy');
    await phone.locator('#double').tap();
    await phone.locator('#relax').tap();
    assert.equal(await phone.locator('#amount').inputValue(), '100');
    assert.equal(await phone.locator('#immersion').getAttribute('data-renderer'), 'projection');
    await phone.goto(base+'scramble-threads.html?moves=F&step=1');
    await phone.getByText(/3D graphics are unavailable/).waitFor();
    assert.equal(await phone.locator('#intact').innerText(),'7 / 27');
    await phone.locator('#previous').tap();
    assert.equal(await phone.locator('#intact').innerText(),'27 / 27');
    await phone.goto(base + 'pierced-trefoil-cube.html');
    await phone.getByText(/3D graphics enabled/).waitFor();
    assert.equal(await phone.locator('#panel-controls').isVisible(), false);
    await phone.getByRole('link', { name: 'All visualizations' }).tap();
    await phone.waitForURL(base + '#chapters');
    assert.deepEqual(errors, []);
    console.log(
      'Browser checks passed for the directory, direct experiment links, trefoil cube, projective plane, mobile layout and graphics fallbacks.'
    );
  } finally {
    await browser.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
