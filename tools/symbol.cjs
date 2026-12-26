#!/usr/bin/env node
/*
 *  Die Symbole der App aus icon.png.
 *
 *    node tools/symbol.cjs     liest icon.png (512 px), schreibt
 *                              icon-192.png und icon-maskable.png
 *
 *  Android verlangt für eine App vom Browser Symbole mit 192 und 512 px und
 *  schneidet jedes in die Form des Geräts, meist einen Kreis. Ein Symbol ohne
 *  `maskable` legt es dafür klein auf eine weiße Scheibe; das mit Rand füllt
 *  den Kreis, und die Zeichnung liegt ganz darin. Die Neonlinie um die Ecken
 *  fällt dort weg: sie zöge einen Rahmen mitten in den Kreis. Gerechnet wird
 *  mit Chromium, weil das Repository kein Bildwerkzeug voraussetzt.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const chromium = require(path.join(ROOT, 'tests/browser.js')).ladeChromium();
if (!chromium) { console.error('Kein Chromium gefunden (siehe tests/README.md).'); process.exit(2); }

(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    const daten = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icon.png')).toString('base64');
    for (const [datei, px, rand] of [['icon-192.png', 192, false], ['icon-maskable.png', 512, true]]) {
      const url = await p.evaluate(symbolZeichnen, [daten, px, rand]);
      fs.writeFileSync(path.join(ROOT, datei), Buffer.from(url.split(',')[1], 'base64'));
      console.log(datei, fs.statSync(path.join(ROOT, datei)).size, 'Bytes');
    }
  } finally { await b.close(); }
})();

// Läuft in der Seite. Mit Rand: ohne die Linie um die Ecken, auf 84 % und in
// der Mitte einer schwarzen Fläche.
async function symbolZeichnen([src, px, rand]) {
  const img = new Image(); img.src = src; await img.decode();
  const flaeche = n => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return g; };
  const aus = flaeche(px);
  aus.fillStyle = '#000'; aus.fillRect(0, 0, px, px);
  if (!rand) { aus.drawImage(img, 0, 0, px, px); return aus.canvas.toDataURL('image/png'); }
  const innen = flaeche(px), ab = px * .03;
  innen.filter = `blur(${px * .008}px)`;
  innen.beginPath(); innen.roundRect(ab, ab, px - 2 * ab, px - 2 * ab, px * .2); innen.fill();
  innen.filter = 'none'; innen.globalCompositeOperation = 'source-in';
  innen.drawImage(img, 0, 0, px, px);
  const n = px * .84;
  aus.drawImage(innen.canvas, (px - n) / 2, (px - n) / 2, n, n);
  return aus.canvas.toDataURL('image/png');
}
