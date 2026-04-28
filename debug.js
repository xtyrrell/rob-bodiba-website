const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();
  const requests = [];

  page.on('request', (req) => {
    requests.push({ method: req.method(), url: req.url() });
  });

  page.on('response', async (res) => {
    const u = res.url();
    const ct = res.headers()['content-type'] || '';
    if (ct.includes('json') && u.includes('cargo')) {
      try {
        const body = await res.text();
        console.log('JSON API:', u);
        console.log(body.slice(0, 500));
        console.log('---');
      } catch (e) {}
    }
  });

  console.log('Loading page...');
  await page.goto('https://222818.cargo.site/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(5000);

  console.log('\n=== All network requests ===');
  for (const r of requests) {
    console.log(r.method, r.url);
  }

  console.log('\n=== Body innerHTML length ===');
  const bodyLen = await page.evaluate(() => document.body.innerHTML.length);
  console.log(bodyLen, 'chars');

  console.log('\n=== Body text snippet ===');
  const bodyText = await page.evaluate(() => document.body.innerHTML.slice(0, 2000));
  console.log(bodyText);

  await browser.close();
})();
