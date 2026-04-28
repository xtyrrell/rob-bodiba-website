const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const url = require('url');

const TARGET = 'https://222818.cargo.site/';
const OUT = path.join(__dirname, 'site');

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

function download(resourceUrl, dest) {
  return new Promise((resolve) => {
    const parsed = url.parse(resourceUrl);
    const mod = parsed.protocol === 'https:' ? https : http;
    const file = fs.createWriteStream(dest);
    mod.get(resourceUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close();
        return download(res.headers.location, dest).then(resolve);
      }
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(true); });
    }).on('error', () => { file.close(); resolve(false); });
  });
}

function fetchText(resourceUrl) {
  return new Promise((resolve) => {
    const parsed = url.parse(resourceUrl);
    const mod = parsed.protocol === 'https:' ? https : http;
    let data = '';
    mod.get(resourceUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetchText(res.headers.location).then(resolve);
      }
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(data));
    }).on('error', () => resolve(''));
  });
}

function safeFilename(u) {
  const parsed = url.parse(u);
  const base = (parsed.hostname + parsed.pathname).replace(/[^a-z0-9._-]/gi, '_');
  return base.slice(-100);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 900 },
  });

  const networkRequests = [];
  const page = await context.newPage();

  // Track all network requests so we can find CSS/font/image URLs
  page.on('response', async (response) => {
    const u = response.url();
    const ct = response.headers()['content-type'] || '';
    if (ct.includes('css') || ct.includes('font') || u.match(/\.(css|woff2?|ttf|otf)(\?|$)/i)) {
      networkRequests.push({ url: u, type: 'css-or-font' });
    }
    if (ct.includes('image') || u.match(/\.(png|jpe?g|gif|svg|webp|avif)(\?|$)/i)) {
      networkRequests.push({ url: u, type: 'image' });
    }
  });

  console.log('Navigating to', TARGET);
  await page.goto(TARGET, { waitUntil: 'networkidle', timeout: 60000 });

  // Extra wait to let async JS settle
  await page.waitForTimeout(5000);

  // Scroll to trigger lazy loading
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1000);

  // Get the rendered HTML
  const renderedHTML = await page.content();

  // Collect all stylesheets via JS
  const styleInfo = await page.evaluate(() => {
    const sheets = [];
    for (const sheet of document.styleSheets) {
      try {
        const rules = [...sheet.cssRules].map(r => r.cssText).join('\n');
        sheets.push({ href: sheet.href, rules });
      } catch (e) {
        sheets.push({ href: sheet.href, rules: null, error: 'cross-origin' });
      }
    }
    return sheets;
  });

  // Get all image src, video src, etc.
  const assetUrls = await page.evaluate(() => {
    const urls = new Set();
    document.querySelectorAll('img[src], img[data-src]').forEach(el => {
      if (el.src) urls.add(el.src);
      if (el.dataset.src) urls.add(el.dataset.src);
    });
    document.querySelectorAll('video source, video[src]').forEach(el => {
      if (el.src) urls.add(el.src);
    });
    document.querySelectorAll('[style]').forEach(el => {
      const m = el.style.backgroundImage.match(/url\(["']?(.+?)["']?\)/);
      if (m) urls.add(m[1]);
    });
    // Also check shadow DOM media-item elements
    document.querySelectorAll('media-item').forEach(el => {
      const img = el.querySelector('img');
      if (img && img.src) urls.add(img.src);
    });
    return [...urls].filter(u => u.startsWith('http'));
  });

  console.log('Found', assetUrls.length, 'asset URLs in DOM');
  console.log('Found', networkRequests.length, 'network requests');

  // Compile all CSS into one file
  let combinedCSS = '';
  const seenSheets = new Set();
  for (const sheet of styleInfo) {
    if (sheet.href && !seenSheets.has(sheet.href)) {
      seenSheets.add(sheet.href);
      if (sheet.rules) {
        combinedCSS += `\n/* === ${sheet.href} === */\n${sheet.rules}\n`;
      } else {
        // Fetch it
        console.log('Fetching external CSS:', sheet.href);
        const text = await fetchText(sheet.href);
        combinedCSS += `\n/* === ${sheet.href} === */\n${text}\n`;
      }
    } else if (!sheet.href && sheet.rules) {
      combinedCSS += `\n/* === inline styles === */\n${sheet.rules}\n`;
    }
  }

  // Also fetch any CSS found in network requests that weren't in styleSheets
  for (const req of networkRequests) {
    if (req.type === 'css-or-font' && req.url.endsWith('.css') && !seenSheets.has(req.url)) {
      seenSheets.add(req.url);
      console.log('Fetching network-tracked CSS:', req.url);
      const text = await fetchText(req.url);
      combinedCSS += `\n/* === ${req.url} === */\n${text}\n`;
    }
  }

  // Download images/fonts found in network
  const allAssets = new Set([...assetUrls]);
  for (const req of networkRequests) {
    if (req.type === 'image') allAssets.add(req.url);
  }

  console.log('Downloading', allAssets.size, 'assets...');
  const assetMap = {};
  for (const assetUrl of allAssets) {
    const fname = safeFilename(assetUrl);
    const dest = path.join(OUT, 'assets', fname);
    console.log(' ->', fname);
    const ok = await download(assetUrl, dest);
    if (ok) assetMap[assetUrl] = `assets/${fname}`;
  }

  // Write combined CSS
  fs.writeFileSync(path.join(OUT, 'styles.css'), combinedCSS);

  // Rewrite HTML to reference local assets and our combined CSS
  let html = renderedHTML;

  // Replace asset URLs with local paths
  for (const [orig, local] of Object.entries(assetMap)) {
    // Escape for use in regex
    const escaped = orig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(escaped, 'g'), local);
  }

  // Replace external stylesheet links with our combined one (insert after <head>)
  // Remove existing link[rel=stylesheet] tags for cargo CDN
  html = html.replace(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi, '');
  // Remove existing script tags (we don't need the SPA JS anymore)
  html = html.replace(/<script[^>]*src=["'][^"']*build\.cargo\.site[^"']*["'][^>]*><\/script>/gi, '');

  // Insert our CSS link in <head>
  html = html.replace('</head>', '<link rel="stylesheet" href="styles.css">\n</head>');

  // Write final HTML
  fs.writeFileSync(path.join(OUT, 'index.html'), html);

  console.log('\nDone!');
  console.log('Output directory:', OUT);
  console.log('Files written:');
  console.log('  site/index.html  -  rendered HTML');
  console.log('  site/styles.css  -  all CSS combined');
  console.log('  site/assets/     -  downloaded images & fonts');

  await browser.close();
})();
