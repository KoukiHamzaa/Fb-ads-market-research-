import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const res1 = await page.evaluate("() => { return 42; }");
  const res2 = await page.evaluate("(() => { return 42; })()");
  console.log({ res1, res2 });
  await browser.close();
})();
