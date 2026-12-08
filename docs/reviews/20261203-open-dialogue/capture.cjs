const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = async function capture(page, { out, name, targets, clip }) {
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw Error('Use a simple file name');
  if (!targets?.length) throw Error('At least one requirement target is required');
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const area = clip || { x: 0, y: 0, ...viewport };
  if (![area.x, area.y, area.width, area.height].every(Number.isFinite) || area.x < 0 || area.y < 0 || area.width <= 0 || area.height <= 0 || area.x + area.width > viewport.width || area.y + area.height > viewport.height) throw Error('Clip must fit the viewport');
  const labels = new Set();
  const boxes = [];
  for (const { label, locator } of targets) {
    if (!/^\d+-\d+$/.test(label) || labels.has(label)) throw Error('Use unique requirement labels such as 1-1');
    labels.add(label);
    if (await locator.count() !== 1) throw Error(`Target must be unique: ${label}`);
    const b = await locator.boundingBox();
    if (!b || b.width < 60 || b.height < 28 || b.x < area.x || b.y < area.y || b.x + b.width > area.x + area.width || b.y + b.height > area.y + area.height) throw Error(`Target must be visible and wholly inside clip (minimum 60x28): ${label}`);
    boxes.push({ ...b, label });
  }
  const dir = path.resolve(out, 'assets');
  await fs.mkdir(dir, { recursive: true });
  const token = `prd-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // A viewport screenshot plus element clipping keeps coordinates independent of scroll offset.
  const options = { animations: 'disabled', caret: 'hide', fullPage: false };
  let crop;
  try {
    crop = await page.evaluate(({ area, token }) => {
      const el = document.createElement('div');
      el.id = token;
      el.style.cssText = `position:fixed;left:${area.x}px;top:${area.y}px;width:${area.width}px;height:${area.height}px;pointer-events:none;z-index:2147483647;`;
      document.documentElement.append(el);
      return token;
    }, { area, token });
    const frame = page.locator(`[id="${crop}"]`);
    await frame.screenshot({ ...options, path: path.join(dir, `${name}-raw.png`) });
    await page.evaluate(({ token, boxes, area }) => {
      const host = document.getElementById(token);
      for (const b of boxes) {
        const rect = document.createElement('div');
        rect.style.cssText = `position:absolute;left:${b.x-area.x}px;top:${b.y-area.y}px;width:${b.width}px;height:${b.height}px;border:3px solid #d92852;border-radius:5px;box-sizing:border-box;pointer-events:none;`;
        const badge = document.createElement('span');
        badge.textContent = b.label;
        badge.style.cssText = 'position:absolute;right:0;top:0;background:#d92852;color:white;padding:2px 5px;border-radius:2px;font:bold 16px Arial;white-space:nowrap;';
        rect.append(badge); host.append(rect);
      }
    }, { token, boxes, area });
    await frame.screenshot({ ...options, path: path.join(dir, `${name}.png`) });
  } finally {
    await page.evaluate(token => document.getElementById(token)?.remove(), token);
  }
  const url = new URL(page.url());
  const entry = { name, url: url.origin + url.pathname, capturedAt: new Date().toISOString(), viewport, clip: area, boxes };
  await fs.appendFile(path.resolve(out, 'capture-manifest.jsonl'), JSON.stringify(entry) + '\n');
  return entry;
};
