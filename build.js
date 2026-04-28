const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT = path.join(__dirname, 'site');
fs.mkdirSync(path.join(OUT, 'images'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest)) { console.log('  skip (exists):', path.basename(dest)); return resolve(); }
    const file = fs.createWriteStream(dest);
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400) {
        file.close();
        fs.unlinkSync(dest);
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      res.pipe(file);
      file.on('finish', () => { file.close(); console.log('  downloaded:', path.basename(dest)); resolve(); });
    }).on('error', e => { fs.unlinkSync(dest); reject(e); });
  });
}

const FONTS = [
  ['https://type.cargo.site/files/Cargo-DiatypePlusVariable.woff2',   'fonts/DiatypePlus.woff2'],
  ['https://type.cargo.site/files/CargoDiatypeWidthsVariable.woff2',  'fonts/DiatypeWidths.woff2'],
  ['https://type.cargo.site/files/CargoGaisyr-Bold.woff2',            'fonts/Gaisyr-Bold.woff2'],
];

// All unique images used on the site
const IMG_BASE = 'https://freight.cargo.site/w/1440/i';
const IMAGES = [
  ['D2890643072606384939114068123601', 'LR-1082.png'],
  ['P2890634557810681443669556797393', 'LR-108.jpg'],
  ['R2890605535419103067916032483281', 'LR-107.jpg'],
  ['W2890633204963364565958460383185', 'LR-110a.jpg'],
  ['B2890633986219869575705390424017', 'LR-1082b.jpg'],
  ['Q2890608651240197814122686390225', 'HR-110.jpg'],
  ['I2890628800212921157444306411473', 'LR-110b.jpg'],
  ['L2890629697739254063782540287953', 'LR-109.jpg'],
  ['E2890629697757700807856249839569', 'LR-110c.jpg'],
  ['N2890629697683913831561411633105', 'LR-108b.jpg'],
  ['E2893928124869133120142882316241', 'LR-108c.png'],
];

// Image hash → local filename map
const IMG_MAP = {};
IMAGES.forEach(([hash, name]) => { IMG_MAP[hash] = `images/${name}`; });

const data = JSON.parse(fs.readFileSync(path.join(OUT, 'bodiba-data.json')));

// ─── CSS ─────────────────────────────────────────────────────────────────────

const SITE_CSS = data.css.stylesheet;

const LOCAL_CSS = Object.entries(data.reduxPages)
  .map(([, p]) => p.local_css || '')
  .join('\n');

const FONT_FACE = `
@font-face {
  font-family: "Diatype Variable";
  src: url(fonts/DiatypePlus.woff2) format("woff2");
  font-weight: 200 1000;
  font-style: normal;
}
@font-face {
  font-family: "Diatype Mono Variable";
  src: url(fonts/DiatypePlus.woff2) format("woff2");
  font-weight: 200 700;
  font-style: normal;
}
@font-face {
  font-family: "Diatype Compressed Variable";
  src: url(fonts/DiatypeWidths.woff2) format("woff2");
  font-weight: 200 900;
  font-style: normal;
}
@font-face {
  font-family: Gaisyr;
  src: url(fonts/Gaisyr-Bold.woff2) format("woff2");
  font-weight: 700;
  font-style: normal;
}
`;

const LAYOUT_CSS = `
*, *::before, *::after { box-sizing: border-box; }
:root {
  --pad: 3.8rem;
  --header-height: 3rem;
}
html, body { margin: 0; padding: 0; min-height: 100vh; background: #fff; }
body { font-family: "Diatype Mono Variable", monospace; overflow-x: hidden; }

/* ── Wallpaper ── */
#wallpaper {
  position: fixed; inset: 0; z-index: 0;
  pointer-events: none;
}
#wallpaper .slide {
  position: absolute; inset: 0;
  background-size: cover;
  background-position: center;
  opacity: 0;
  transition: opacity 0.6s ease;
}
#wallpaper .slide.active { opacity: 1; }

/* ── Header ── */
.site-header {
  position: fixed; top: 0; left: 0; right: 0; z-index: 100;
  display: flex; justify-content: space-between; align-items: center;
  padding: 1.1rem var(--pad);
  pointer-events: auto;
}
.site-header a { text-decoration: none; color: inherit; }

/* ── Footer ── */
.site-footer {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 100;
  display: flex; justify-content: space-between; align-items: center;
  padding: 1.1rem var(--pad);
  pointer-events: auto;
}
.site-footer a { text-decoration: none; color: inherit; }

/* ── Top link ── */
.top-link {
  position: fixed; bottom: 50%; left: 50%; transform: translateX(-50%);
  z-index: 100; pointer-events: auto;
  border: 0px solid rgba(0,0,0,0.15);
  padding: 1.2rem;
  text-align: center;
  max-width: 58%;
}
.top-link a { text-decoration: none; color: inherit; }

/* ── Main scroll container ── */
main {
  position: relative; z-index: 10;
  pointer-events: none;
}

/* ── Sections ── */
.section {
  min-height: 100vh;
  display: flex; flex-direction: column; justify-content: flex-end;
  padding: var(--pad);
  padding-bottom: calc(var(--pad) + var(--header-height));
  pointer-events: auto;
}
.section-intro {
  justify-content: center; align-items: center;
  min-height: 100vh;
}
.section-about {
  min-height: auto;
  justify-content: flex-start;
  padding-top: calc(var(--header-height) + var(--pad));
  background: #fff;
}

/* ── BODIBA fit-text ── */
.bodiba-text {
  font-family: Gaisyr, serif;
  font-style: italic;
  letter-spacing: -0.150em;
  line-height: 0.75;
  color: rgba(0,0,0,0.85);
  font-size: clamp(4rem, 22vw, 28rem);
  white-space: nowrap;
  width: 100%;
  text-align: center;
}

/* ── Project info layout ── */
.project-row {
  display: flex; gap: 0.5rem;
  width: 100%;
}
.project-left { flex: 0 0 auto; }
.project-right { flex: 1; }
.project-right .muted { color: rgba(0,0,0,0.4); }

/* ── Column-set / column-unit ── */
.col-set {
  display: grid;
  width: 100%;
}
.col-set-2 { grid-template-columns: 1fr 1fr; }
.col-set-4 { grid-template-columns: 5fr 1fr 3fr 3fr; }
.col-set-auto { grid-template-columns: 1fr; }
.col-gap-1 { gap: 1rem; }
.col-gap-05 { gap: 0.5rem; }

/* ── Misc ── */
b { font-weight: bold; }
u { text-decoration: underline; }
hr {
  background: rgba(0,0,0,0.6); border: 0; height: 1px;
  display: block; margin: 0.5rem 0;
}
.arrow-ne::after { content: " ↗"; }
.arrow-right::after { content: " →"; }
`;

// ─── HTML builder ─────────────────────────────────────────────────────────────

function renderColumns(content, gapClass, gridClass) {
  return `<div class="col-set ${gridClass || 'col-set-2'} ${gapClass || 'col-gap-1'}">${content}</div>`;
}

// Intro Text section (BODIBA)
const introSection = `
<section class="section section-intro" data-image="${IMG_MAP['D2890643072606384939114068123601']}">
  <div class="bodiba-text"><i>BODIBA</i></div>
</section>`;

// Standard project section template
function projectSection(imageKey, extraContent = '') {
  const img = IMG_MAP[imageKey] || '';
  return `
<section class="section section-project" data-image="${img}">
  <div class="project-row col-set col-set-2 col-gap-05">
    <div class="project-left">
      <div>Project Name<b><br></b>2047</div>
    </div>
    <div class="project-right">
      Dolor Nostrud<br>
      Consectetur dolor<br>
      Aute Ipsum de Amet<br><br>
      <span class="muted">Lorem ipsum dolor sit amet, consectetur adipiscing elit. In porta ex a porta blandit. Suspendisse feugiat justo at mauris molestie molestie. Ut mattis urna sed sem pulvinar, vitae rutrum nulla ultrices. Curabitur laoreet erat et sapien venenatis luctus.</span>
    </div>
  </div>${extraContent}
</section>`;
}

const inquireExtra = `
<hr>
<div><u>INQUIRE →</u></div>`;

// About section
const aboutSection = `
<section class="section section-about" id="about" data-image="${IMG_MAP['E2893928124869133120142882316241']}">
  <div class="col-set col-set-4 col-gap-1">
    <div>
      <b>Information</b><br><br>
      Untitled (Profile)<br>
      <a href="mailto:hello@example.com">hello@example.com</a><br>
      <a href="https://www.instagram.com/cargoworld/" target="_blank">Instagram</a><br><br>
      <span class="muted">Cras ut dictum mi. Sed quis lorem semper, ele mentum mauris vitae, consectetur orci. Cras volutpat eget elit porta facilisis. Aenean fermentum arcu mauris, eu faucibus nisl blandit ac. Proin eget euismod mauris. Quisque vulputate mauris quis tellus ultrices euismod. Quisque eu purus convallis, gravida.</span>
    </div>
    <div></div>
    <div>
      <b>Education</b><br><br>
      Vestibulum Euismod (Ultrices)<br>
      Suspendisse Aenean Lec<br>
      2023<br><br>
      Aliquam Faucibus Tellus<br>
      Vestibulum Ultricies<br>
      Suspendisse Aenean Vestibulum<br><br><br>
      <b>Solo Shows</b><br><br>
      (<i>upcoming</i>) Tincidunt TBA<br>
      Ultricies Ultricies,<br>
      Congue Nisl<br>
      2026<br><br>
      (<i>upcoming</i>) Vestibulum-Vitae<br>
      Auctor Ipsum,<br>
      Dictumst Ligula,<br>
      Porta Libero<br>
      2024<br><br>
      <i>Suspendisse</i><br>
      Molestie Aenean,<br>
      Facilisis Tellus,<br>
      Porta Libero<br>
      2024<br><br>
      <i>Ultrices</i><br>
      Parturient Felis,<br>
      Pharetra Nibh,<br>
      Porta Libero<br>
      2023
    </div>
    <div>
      <b>Group Shows</b><br><br>
      Eu &amp; Fringilla, Collaborative<br>
      Imperdiet with Quam Sodales<br>
      2023<br><br>
      <i>Semper</i><br>
      Cursus Tempus,<br>
      Porta Libero<br>
      2023<br><br>
      Dictum, Elit. Vestibulum<br>
      Gravida Congue<br>
      2023<br><br>
      <i>Rhoncus Congue</i><br>
      Ullamcorper Suspendisse,<br>
      Duis Ornare Porta Libero<br>
      2023<br><br>
      <i>Pellentesque Ornare</i><br>
      Porttitor Ultrices,<br>
      Sagittis Tempor<br>
      2022
    </div>
  </div>
</section>`;

// Wallpaper slides (unique images)
const slides = IMAGES.map(([, name]) =>
  `  <div class="slide" data-src="images/${name}"></div>`
).join('\n');

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Studio Bodiba</title>
  <style>
${FONT_FACE}
${SITE_CSS}
${LAYOUT_CSS}
${LOCAL_CSS}
  </style>
</head>
<body>

<!-- ── Fixed background slideshow ── -->
<div id="wallpaper">
${slides}
</div>

<!-- ── Header ── -->
<header class="site-header" id="G3268610333">
  <i>STUDIO BODIBA</i>
  <a href="#about">About</a>
</header>

<!-- ── Footer ── -->
<footer class="site-footer" id="P0475093018">
  <a href="mailto:hello@example.com">Email</a>
  <a href="https://www.instagram.com/cargoworld/" target="_blank">IG ↗</a>
</footer>

<!-- ── Main scrollable content ── -->
<main>

${introSection}

${projectSection('P2890634557810681443669556797393')}

${projectSection('R2890605535419103067916032483281')}

${projectSection('E2890629697757700807856249839569')}

${projectSection('E2890629697757700807856249839569', inquireExtra)}

${aboutSection}

</main>

<script>
// ── Wallpaper slideshow ─────────────────────────────────────────────────────

// Lazy-load slide images
document.querySelectorAll('#wallpaper .slide').forEach(el => {
  const img = new Image();
  img.src = el.dataset.src;
  img.onload = () => { el.style.backgroundImage = 'url(' + el.dataset.src + ')'; };
});

const sections = document.querySelectorAll('main .section');
const slides   = document.querySelectorAll('#wallpaper .slide');
let current = -1;

// Map each section to its slide index by matching data-image → slides array order
const imageFiles = ${JSON.stringify(IMAGES.map(([, n]) => 'images/' + n))};

function setSlide(idx) {
  if (idx === current) return;
  if (slides[current]) slides[current].classList.remove('active');
  if (slides[idx])     slides[idx].classList.add('active');
  current = idx;
}

const obs = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const img = entry.target.dataset.image;
    const idx = imageFiles.indexOf(img);
    if (idx >= 0) setSlide(idx);
  });
}, { threshold: 0.3 });

sections.forEach(s => obs.observe(s));

// Activate first slide on load
setSlide(0);

// ── Fit-text for BODIBA ─────────────────────────────────────────────────────
function fitBodiba() {
  const el = document.querySelector('.bodiba-text');
  if (!el) return;
  const parent = el.parentElement;
  let size = 10;
  el.style.fontSize = size + 'px';
  while (el.scrollWidth < parent.clientWidth * 0.95 && size < 500) {
    size++;
    el.style.fontSize = size + 'px';
  }
}
fitBodiba();
window.addEventListener('resize', fitBodiba);
</script>

</body>
</html>`;

fs.writeFileSync(path.join(OUT, 'index.html'), HTML);
console.log('index.html written');

// Download everything
(async () => {
  console.log('\nDownloading fonts...');
  for (const [url, dest] of FONTS) {
    await download(url, path.join(OUT, dest));
  }

  console.log('\nDownloading images...');
  for (const [hash, name] of IMAGES) {
    // Try to get the correct filename from the data
    let filename = name;
    // Find original filename from media entries
    for (const page of Object.values(data.reduxPages)) {
      const m = (page.media || []).find(m => m.hash === hash);
      if (m) { filename = m.name; break; }
    }
    const url = `${IMG_BASE}/${hash}/${filename}`;
    await download(url, path.join(OUT, 'images', name));
  }

  console.log('\nDone! Output: site/');
  console.log('  index.html');
  console.log('  fonts/   (' + FONTS.length + ' files)');
  console.log('  images/  (' + IMAGES.length + ' files)');
})();
