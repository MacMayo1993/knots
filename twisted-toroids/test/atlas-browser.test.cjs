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
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|VALIDATE_STATUS/.test(m.text())) errors.push(m.text());
    });
    const id = (name) => page.locator('#' + name),
      get = async (idName) => (await id(idName).textContent()) || '';
    await page.goto(base);
    const { chapters } = await import('../../atlas/course.mjs');
    const topics = page.locator('#chapters section');
    assert.equal(await topics.count(), chapters.length);
    for (const [i, chapter] of chapters.entries()) {
      const section = topics.nth(i);
      assert.equal(
        await section.getAttribute('aria-labelledby'),
        await section.locator('h3').getAttribute('id')
      );
      const heading = section.getByRole('heading', { name: chapter.title, exact: true });
      assert.equal(await heading.getByRole('link').getAttribute('href'), chapter.path);
    }
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:chapter|unit)\s+\d/i);
    const paths = chapters.map((chapter) => chapter.path);
    for (const p of paths) assert.equal((await page.request.get(base + p)).status(), 200);
    assert.equal(await page.locator('.cards details').count(), 4);
    await page.locator('.cards summary').last().click();
    const screenshots = process.env.ATLAS_SCREENSHOTS;
    if (screenshots) {
      fs.mkdirSync(screenshots, { recursive: true });
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(screenshots, 'hub.png') });
    }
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
    phone.on('pageerror', (e) => errors.push(e.message));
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
    assert.deepEqual(errors, []);
    console.log(
      'Atlas browser passed all chapter routes, four synchronized views, freehand parity, mobile and software fallback.'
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
