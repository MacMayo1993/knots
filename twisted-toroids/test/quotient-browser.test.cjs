const assert = require('node:assert/strict');
const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'),
  mount = '/knots/twisted-toroids/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.resolve(root, '.' + url.pathname.slice(mount.length - 1));
  if (
    !url.pathname.startsWith(mount) ||
    !file.startsWith(root + path.sep) ||
    !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
async function run() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + mount;
  const launch = {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  };
  const browser = await chromium.launch(launch);
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 850 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|VALIDATE_STATUS/.test(m.text())) errors.push(m.text());
    });
    await page.goto(base + 'quotient.html');
    const el = (id) => page.locator('#' + id);
    const activate = (type, id) =>
      page.locator('[data-action="' + type + '"][data-id="' + id + '"]').press('Enter');
    const drawing = () => el('model').screenshot({ animations: 'disabled' });
    await page.waitForFunction(() => document.querySelector('#model').dataset.renderer === 'webgl');
    assert.equal(await el('modelName').textContent(), 'Torus');
    const image = await drawing();
    await el('fold').fill('35');
    assert.equal(await el('model').getAttribute('data-fold'), '35');
    assert(!(await drawing()).equals(image), 'scrubbing changes the WebGL pixels');
    await el('animate').click();
    await page.waitForFunction(() => Number(document.querySelector('#fold').value) > 35);
    await el('animate').click();
    const paused = await el('fold').inputValue();
    await page.waitForTimeout(120);
    assert.equal(await el('fold').inputValue(), paused);
    await activate('arrow', 2);
    assert.equal(await el('modelName').textContent(), 'Klein bottle');
    await el('undo').click();
    assert.equal(await el('modelName').textContent(), 'Torus');
    await el('inspection').locator('summary').click();
    await page.waitForFunction(() => document.querySelector('#meshCheck').textContent.length > 0);
    assert.match(await el('meshCheck').textContent(), /χ = 0.*orientable/);
    await el('preset').selectOption('abab');
    await el('projectiveModel').selectOption('boy');
    assert.equal(await el('modelName').textContent(), 'Boy’s surface');
    await el('preset').selectOption('abABcdCD');
    assert.match(await page.locator('[data-schematic]').textContent(), /2 handles/);
    await el('sides').selectOption('6');
    assert.equal(await page.locator('[data-action=edge]').count(), 6);
    await el('campaignTab').click();
    const solutions = [
      'a.A.',
      'a.a.',
      '....',
      'aAbB',
      'abAB',
      'abaB',
      'abab',
      'aAbB',
      null,
      null,
      null,
      null,
      'abcABC',
      'abABcdCD'
    ];
    const routes = { 8: [0], 9: [0, 1], 10: [0, 0], 11: [1, 0, 0] };
    for (let i = 0; i < 16; i++) {
      assert.equal(await el('level').inputValue(), String(i));
      if (solutions[i]) {
        for (const [edge, c] of [...solutions[i]].entries()) {
          const target = c === '.' ? 'free' : c.toLowerCase(),
            group = page.locator('[data-action=edge][data-id="' + edge + '"]');
          let attempts = 0;
          while (!(await group.getAttribute('aria-label')).endsWith(', ' + target)) {
            assert(++attempts <= 6, 'reachable label');
            await activate('edge', edge);
          }
          const inverse = await el('word').locator('span').nth(edge).locator('sup').count();
          if (c !== '.' && Boolean(inverse) !== (c === c.toUpperCase())) await activate('arrow', edge);
        }
      } else if (routes[i]) {
        for (const e of routes[i]) await activate('edge', e);
        await el('check').click();
        assert.match(await el('feedback').textContent(), /center lock/);
        await el('dock').click();
        if (i === 9) await el('answer').selectOption('impossible');
      } else if (i === 14) {
        await activate('corner', 0);
        await activate('corner', 1);
        assert(await el('applyCut').isDisabled());
        await activate('corner', 1);
        await activate('corner', 2);
        await el('merge').selectOption('a');
        await el('applyCut').click();
      } else {
        assert(await el('fold').isDisabled());
        assert.equal(await el('modelName').textContent(), 'Surface hidden');
        assert(await el('inspection').isHidden());
        await el('answer').selectOption('Dyck’s surface');
      }
      await el('check').click();
      assert.match(await el('feedback').textContent(), /^Solved/, 'level ' + (i + 1));
      if (i < 15) await el('next').click();
    }
    assert.equal(await el('progress').textContent(), '16/16');
    await el('next').click();
    assert.equal(await el('sides').inputValue(), '6', 'sandbox is restored');
    await page.reload();
    assert.equal(await el('progress').textContent(), '16/16');
    await page.goto(base + 'quotient.html?level=15');
    assert.equal(await el('level').inputValue(), '14');
    await el('sandboxTab').click();
    for (const width of [320, 390, 768, 1240]) {
      await page.setViewportSize({ width, height: 820 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'page fits ' + width
      );
    }
    if (process.env.QUOTIENT_SCREENSHOTS || process.env.CI) {
      const out = path.join(root, 'test-output');
      fs.mkdirSync(out, { recursive: true });
      await page.screenshot({ path: path.join(out, 'quotient-desktop.png'), fullPage: true });
      await page.setViewportSize({ width: 390, height: 820 });
      await page.screenshot({ path: path.join(out, 'quotient-phone.png'), fullPage: true });
    }
    assert.equal(await page.locator('.back').getAttribute('href'), 'index.html');
    assert((await (await page.request.get(base + 'index.html')).text()).includes('href="quotient.html"'));
    const lab = base + '?go=explore#shape=hex';
    await page.evaluate((v) => sessionStorage.setItem('twisted-toroids-quotient-return', v), lab);
    await page.reload();
    assert.equal(await el('sandboxTab').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.back').getAttribute('href'), lab);
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    await mobile.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith('webgl') ? null : original.call(this, type, ...args);
      };
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage disabled');
        }
      });
    });
    const phone = await mobile.newPage();
    phone.on('pageerror', (e) => errors.push(e.message));
    await phone.goto(base + 'quotient.html?level=9');
    await phone.waitForFunction(() => document.getElementById('model').dataset.renderer === 'projection');
    const projected = phone.locator('canvas[aria-label="Projected surface preview"]');
    await phone.waitForFunction(() => {
      const c = document.querySelector('canvas[aria-label="Projected surface preview"]');
      return (
        c &&
        c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 === 3 && v > 0)
      );
    });
    assert(await projected.isVisible());
    await phone.locator('[data-action=edge][data-id="0"] .edge-hit').tap();
    await phone.locator('#dock').tap();
    await phone.locator('#check').tap();
    assert.match(await phone.locator('#feedback').textContent(), /^Solved/);
    assert.deepEqual(errors, []);
    console.log('Quotient browser passed all 16 levels, WebGL, mobile, and no-WebGL checks.');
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
