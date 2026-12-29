// Writes link.js for a published page. Needs: npm install --no-save qrcode-generator@1.4.4
const fs = require('fs'), path = require('path'), qrcode = require('qrcode-generator');
const link = process.argv[2];
if (!/^https:\/\/[^\s'"<>\\]+$/.test(link || '')) { console.error('Usage: node tools/make-link.js https://your-page#scan'); process.exit(1); }
const q = qrcode(0, 'M'); q.addData(link); q.make();
const n = q.getModuleCount(); let d = '';
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
fs.writeFileSync(path.join(__dirname, '..', 'link.js'), `/* This page's own address, and the same address as a QR code. */
const LINK = '${link}';
const QR = '<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code for the scan page" shape-rendering="crispEdges"><path fill="#000" d="${d}"/></svg>';
`);
