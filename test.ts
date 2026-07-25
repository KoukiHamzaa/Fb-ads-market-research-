import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<div>test</div>');
  const result = await page.evaluate(`() => {
    const getText = (sel) => document.querySelector(sel).innerText;
    return getText('div');
  }`);
  console.log(result);
  await browser.close();
})();
