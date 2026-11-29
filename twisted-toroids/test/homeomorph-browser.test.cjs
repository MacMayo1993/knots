const assert = require('node:assert/strict');
const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'),
  mount = '/knots/twisted-toroids/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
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
const settled = (page) =>
  page.waitForFunction(() => document.getElementById('verdict').dataset.state !== 'checking', null, {
    timeout: 60000
  });
async function run() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + mount;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  };
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 850 }, reducedMotion: 'reduce' });
    watch(page);
    const el = (id) => page.locator('#' + id);
    await page.goto(base + 'homeomorph.html');
    await page.waitForFunction(() => document.getElementById('view').dataset.renderer === 'webgl');
    assert.equal(await el('title').textContent(), 'Coffee mug → Donut');
    await settled(page);
    assert.equal(await el('verdict').getAttribute('data-state'), 'good');
    assert.equal(await page.locator('#timeline b[data-ok="true"]').count(), 81);
    await page.waitForFunction(() => document.getElementById('live').textContent.includes('1 hole'));
    const before = await el('view').screenshot();
    await el('morph').fill('1000');
    await page.waitForFunction(() => /1 hole/.test(document.getElementById('live').textContent));
    await page.waitForTimeout(400);
    assert(!before.equals(await el('view').screenshot()), 'scrubbing redraws the shape');

    // A ball is not a donut: the checker finds the frame where a hole is punched.
    await el('from').selectOption('ball');
    await settled(page);
    assert.equal(await el('verdict').getAttribute('data-state'), 'bad');
    assert.match(await el('verdictText').textContent(), /punched/);
    assert(await page.locator('#timeline b[data-ok="false"]').count());
    assert.match(page.url(), /from=ball&to=donut/);
    await el('swap').click();
    await settled(page);
    assert.match(await el('verdictText').textContent(), /sealed/);

    // Changing the pair while a frame is in flight must not stall the frame queue:
    // the first change's frame comes back stale and has to hand over to the second's.
    await page.evaluate(() => {
      const pick = (id, value) => {
        const select = document.getElementById(id);
        select.value = value;
        select.dispatchEvent(new Event('change'));
      };
      pick('from', 'glass');
      pick('to', 'ball');
    });
    await page.waitForFunction(() => /0 holes/.test(document.getElementById('live').textContent), null, {
      timeout: 15000
    });
    await settled(page);

    await el('generate').click();
    await settled(page);
    assert.equal(await el('verdict').getAttribute('data-state'), 'good');
    const [a, b] = await Promise.all([el('from').inputValue(), el('to').inputValue()]);
    assert.notEqual(a, b);

    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 800 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'no sideways scroll'
      );
    }
    assert((await (await page.request.get(base + 'index.html')).text()).includes('href="homeomorph.html"'));

    // Without WebGL or module workers the checks still run on the page itself.
    const plain = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    await plain.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith('webgl') ? null : original.call(this, type, ...args);
      };
      delete window.Worker;
    });
    const phone = await plain.newPage();
    watch(phone);
    await phone.goto(base + 'homeomorph.html?from=straw&to=ring');
    await settled(phone);
    assert.equal(await phone.locator('#verdict').getAttribute('data-state'), 'good');
    assert(await phone.locator('#fallback').isVisible());
    const noise = errors.filter((e) => !/WebGL/i.test(e));
    assert.deepEqual(noise, []);
    console.log(
      'Homeomorphism browser checks passed: verdicts, scrubbing, generator, phone widths, and fallbacks.'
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
