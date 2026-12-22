// Runs the built library in a real browser: BROWSER=chromium|firefox|webkit LIBRARY=path/to/index.js
import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {after, before, test} from 'node:test';
import {fileURLToPath} from 'node:url';

import * as playwright from 'playwright';

const name = process.env.BROWSER || 'chromium';
const root = fileURLToPath(new URL('..', import.meta.url));
const library = readFileSync(
  process.env.LIBRARY || `${root}build/umd/index.min.js`,
  'utf8',
);

let browser;

before(async () => {
  browser = await playwright[name].launch();
});
after(() => browser.close());

async function open(t, {style = '', body, options = '{}', type = 'Sortable', ...context} = {}) {
  const page = await browser.newPage({viewport: {width: 800, height: 600}, ...context});
  t.after(() => page.close());
  await page.setContent(`<!doctype html><style>
    body { margin: 0; padding: 30px; }
    ul { margin: 0 0 20px; padding: 0; min-height: 40px; width: 300px; list-style: none; }
    li { height: 40px; background: #ddd; }
    ${style}
  </style>${
    body || '<ul id="one"><li>A</li><li>B</li><li>C</li></ul><ul id="two"></ul>'
  }`);
  await page.addScriptTag({content: library});
  await page.evaluate(
    ([kind, settings]) => {
      window.sortable = new window.Draggable[kind](document.querySelectorAll('ul'), {
        draggable: 'li',
        // eslint-disable-next-line no-eval
        ...eval(`(${settings})`),
      });
    },
    [type, options],
  );
  await frames(page);
  return page;
}

const frames = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))),
  );
const order = (page, selector = '#one') =>
  page.$$eval(`${selector} li`, (all) => all.map((element) => element.textContent.trim()).join(''));

async function press(page, ...keys) {
  for (const key of keys) {
    await page.keyboard.press(key);
    await frames(page);
  }
}

test('the keyboard sorts, reaches an empty list and puts back', async (t) => {
  const page = await open(t);
  await page.focus('#one li');
  await press(page, 'Space', 'ArrowDown', 'Space');
  assert.equal(await order(page), 'BAC');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'A');

  await press(page, 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.equal(await order(page), 'BC');
  assert.equal(await order(page, '#two'), 'A');

  await press(page, 'Space', 'ArrowUp', 'Escape');
  assert.equal(await order(page), 'BC');
  assert.equal(await order(page, '#two'), 'A');
});

test('the mouse sorts', async (t) => {
  const page = await open(t);
  await page.mouse.move(50, 50);
  await page.mouse.down();
  await page.mouse.move(60, 130, {steps: 8});
  await frames(page);
  await page.mouse.up();
  assert.equal(await order(page), 'BCA');
});

test('a dragged link is not followed', async (t) => {
  const page = await open(t, {
    type: 'Draggable',
    body: '<ul><li><a href="#gone" style="display:block">A</a></li><li>B</li></ul>',
  });
  await page.mouse.move(40, 40);
  await page.mouse.down();
  await page.mouse.move(60, 42, {steps: 4});
  await frames(page);
  await page.mouse.move(40, 40, {steps: 4});
  await page.mouse.up();
  await frames(page);
  assert.equal(await page.evaluate(() => location.hash), '');
});

// The mirror has to stay exactly where it was relative to the pointer
const places = {
  plain: '',
  'zoom on the list': 'ul { zoom: 1.5; }',
  'zoom on the page': 'body { zoom: 0.8; }',
  transform: 'ul { transform: translate(40px, 20px); }',
  'transform with a scale': 'ul { transform: scale(1.4); transform-origin: 0 0; }',
  filter: 'ul { filter: blur(0); }',
  'backdrop-filter': 'ul { backdrop-filter: blur(2px); }',
  'container-type': 'ul { container-type: inline-size; }',
  'a scrolled page': 'body { padding-top: 900px; padding-bottom: 900px; }',
  'a border and a transform': 'ul { border: 9px solid; transform: translateX(5px); }',
};

for (const [place, style] of Object.entries(places)) {
  test(`the mirror follows the pointer: ${place}`, async (t) => {
    const page = await open(t, {style, type: 'Draggable'});
    const item = page.locator('#one li').first();
    await item.scrollIntoViewIfNeeded();
    const start = await item.boundingBox();
    const from = {x: start.x + 20, y: start.y + 10};
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await frames(page);
    await page.mouse.move(from.x + 90, from.y + 35, {steps: 5});
    await frames(page);
    const mirror = await page.locator('.draggable-mirror').boundingBox();
    await page.mouse.up();
    assert.ok(
      Math.abs(mirror.x - start.x - 90) <= 2 && Math.abs(mirror.y - start.y - 35) <= 2,
      `off by ${Math.round(mirror.x - start.x - 90)}, ${Math.round(mirror.y - start.y - 35)}`,
    );
  });
}

// Fingers can only be simulated in Chromium
test('a finger sorts on a scrolled page, and a second one changes nothing', {skip: name !== 'chromium'}, async (t) => {
  const page = await open(t, {
    style: 'body { padding-top: 700px; padding-bottom: 700px; }',
    hasTouch: true,
  });
  await page.evaluate(() => scrollTo(0, 600));
  const touch = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) =>
    touch.send('Input.dispatchTouchEvent', {type, touchPoints});
  const box = await page.locator('#one li').first().boundingBox();
  const at = (id, y) => ({id, x: box.x + 20, y: box.y + y});

  await send('touchStart', at(1, 10));
  await page.waitForTimeout(200);
  await send('touchMove', at(1, 50));
  await frames(page);
  const mirror = await page.locator('.draggable-mirror').boundingBox();
  assert.ok(Math.abs(mirror.y - box.y - 40) <= 2, `off by ${mirror.y - box.y - 40}`);

  await send('touchStart', at(1, 50), at(2, 170));
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.draggable-mirror').count(), 1);
  // Without the second finger: it was lifted
  await send('touchMove', at(1, 50));
  assert.equal(await page.evaluate(() => window.sortable.isDragging()), true);

  await send('touchMove', at(1, 95));
  await frames(page);
  await send('touchEnd');
  assert.equal(await page.evaluate(() => window.sortable.isDragging()), false);
  assert.equal(await order(page), 'BCA');
});

test('the demo works with keys, and does not overflow', async (t) => {
  const page = await browser.newPage({viewport: {width: 1180, height: 760}, deviceScaleFactor: 2});
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Firefox and WebKit do not let a test answer for files of the disk
  const script = new URL('../demo/draggable.min.js', import.meta.url);
  writeFileSync(script, library);
  t.after(() => rmSync(script));
  await page.goto(new URL('../demo/index.html', import.meta.url).href);
  mkdirSync(`${root}pictures`, {recursive: true});
  await frames(page);
  assert.deepEqual(errors, []);
  // Firefox gives the focus to a new page a moment after it was loaded
  const song = page.locator('.songs li').nth(1);
  for (let i = 0; i < 20 && !(await song.evaluate((element) => element === document.activeElement)); i++) {
    await song.focus();
    await page.waitForTimeout(50);
  }
  assert.ok(await song.evaluate((element) => element === document.activeElement), 'the song has the focus');
  await press(page, 'Space', 'ArrowRight', 'ArrowDown');
  await page.waitForTimeout(300);
  await page.screenshot({path: `${root}pictures/${name}-keyboard.png`});
  await press(page, 'Space');
  assert.match(await order(page, '.card:nth-child(2) .songs'), /Paper Lanterns/);
  assert.notEqual(await page.textContent('#heard'), 'Nothing yet. Pick up a song.');

  const box = await page.locator('.songs li').first().boundingBox();
  await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 90, {steps: 8});
  await page.waitForTimeout(300);
  await page.screenshot({path: `${root}pictures/${name}-mouse.png`});
  await page.mouse.up();
  await page.setViewportSize({width: 375, height: 812});
  await frames(page);
  await page.screenshot({path: `${root}pictures/${name}-phone.png`});
  // The songs may still be on their way to their places
  await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, {timeout: 3000});
  assert.deepEqual(errors, []);
});
