const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 19848;
const OUT = path.join(__dirname, 'site');
fs.mkdirSync(OUT, { recursive: true });

const server = https.createServer({
  key: fs.readFileSync(path.join(__dirname, 'key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'cert.pem'))
}, (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }
  if (req.method !== 'POST') { res.writeHead(404); res.end(); return; }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    const filename = req.url.slice(1).replace(/[^a-z0-9._-]/gi, '_') || 'data.json';
    const dest = path.join(OUT, filename);
    fs.writeFileSync(dest, body);
    console.log('Saved:', dest, '(' + body.length + ' bytes)');
    res.writeHead(200);
    res.end('ok');
  });
});

server.listen(PORT, () => console.log('HTTPS receiver on https://localhost:' + PORT));
