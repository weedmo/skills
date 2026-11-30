// Import through QA_WALKTHROUGH after the first meaningful screen is ready.
import { writeFileSync } from 'node:fs';

export async function walkthrough(page) {
  const started = Date.now();
  const file = await page.video().path();
  const steps = [];
  const wait = ms => page.waitForTimeout(ms);
  async function overlay(label, x, y, pulse = false) {
    await page.evaluate(({ label, x, y, pulse }) => {
      function element(id, style) {
        let el = document.getElementById(id);
        if (!el) {
          el = document.createElement('div');
          el.id = id;
          el.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;' + style;
          document.documentElement.append(el);
        }
        return el;
      }
      element('qa-walk-step', 'top:8px;left:50%;transform:translateX(-50%);background:#192332;color:white;padding:6px 14px;border-radius:6px;font:16px system-ui').textContent = label;
      const cursor = element('qa-walk-cursor', 'width:14px;height:14px;border-radius:50%;background:#1672dc;border:2px solid white;transform:translate(-50%,-50%)');
      cursor.style.left = x + 'px';
      cursor.style.top = y + 'px';
      if (pulse) cursor.animate([{boxShadow:'0 0 0 3px #248bff'}, {boxShadow:'0 0 0 22px transparent'}], 850);
    }, { label, x, y, pulse });
  }
  let x = 28, y = 64;
  let label = '첫 화면';
  async function poster() {
    await page.screenshot({ path: file + '.jpg', type: 'jpeg', quality: 85 });
  }
  await overlay(label, x, y);
  await wait(2500);
  await poster(); // Also covers an As-Is run that fails before its first action.
  async function step(text, action) {
    label = String.fromCodePoint(0x2460 + steps.length) + ' ' + text;
    steps.push(label);
    writeFileSync(file + '.json', JSON.stringify(steps));
    await overlay(label, x, y);
    await action();
    await overlay(label, x, y);
    await wait(2500);
  }
  async function click(locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) throw new Error('Recording target is not visible');
    const startX = x, startY = y;
    for (let i = 1; i <= 16; i++) {
      x = startX + (box.x + box.width / 2 - startX) * i / 16;
      y = startY + (box.y + box.height / 2 - startY) * i / 16;
      await page.mouse.move(x, y);
      await overlay(label, x, y);
      await wait(45);
    }
    await wait(1000);
    await overlay(label, x, y, true);
    await locator.click();
  }
  const finish = () => wait(Math.max(0, 15000 - (Date.now() - started)));
  return { step, click, poster, finish, type: async (locator, text) => {
    await click(locator);
    await locator.fill('');
    await locator.pressSequentially(text, { delay: 95 });
  } };
}
