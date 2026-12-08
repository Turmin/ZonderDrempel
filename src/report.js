'use strict';

const { IMPACT_NL } = require('./rules-nl');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtDate(iso) {
  return new Date(iso).toLocaleString('nl-NL', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Amsterdam' });
}

/** Full HTML report, used both as a web page and as the source for the PDF. */
function reportHtml(scan, { forPdf = false, id = '' } = {}) {
  const r = scan.result;
  const t = r.totals;

  const issues = r.issues.map((i) => `
    <section class="issue">
      <h3><span class="badge ${esc(i.impact)}">${esc(IMPACT_NL[i.impact] || i.impact)}</span> ${esc(i.title)}</h3>
      <p class="meta">${i.count} ${i.count === 1 ? 'element' : 'elementen'}${i.wcag.length ? ` · WCAG ${esc(i.wcag.join(', '))}` : ''}</p>
      <p><strong>Wie heeft hier last van:</strong> ${esc(i.who)}</p>
      <p><strong>Wat moet er veranderen:</strong> ${esc(i.fix)}</p>
      ${i.examples.length ? `<details${forPdf ? ' open' : ''}><summary>Voorbeelden op de pagina</summary>
        <ul class="examples">${i.examples.map((e) => `<li><code>${esc(e.html)}</code></li>`).join('')}</ul>
      </details>` : ''}
    </section>`).join('');

  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Toegankelijkheidsrapport – ${esc(new URL(r.url).hostname)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #14213d; line-height: 1.55; background: #fff; }
  .wrap { max-width: 820px; margin: 0 auto; padding: ${forPdf ? '0' : '32px 20px 64px'}; }
  .brand { font-weight: 800; color: #0b5d5b; letter-spacing: .2px; }
  h1 { font-size: 1.7rem; margin: 6px 0 4px; line-height: 1.2; }
  .sub { color: #46506a; margin: 0 0 24px; word-break: break-all; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 0 0 18px; }
  .stat { border: 1px solid #d5dae3; border-radius: 10px; padding: 12px; text-align: center; }
  .stat b { display: block; font-size: 1.6rem; }
  .stat.critical b { color: #a3000f; } .stat.serious b { color: #9a3d00; } .stat.moderate b { color: #6b5300; } .stat.minor b { color: #36506b; }
  .note { background: #eef6f5; border-left: 4px solid #0b5d5b; padding: 12px 16px; border-radius: 6px; margin: 0 0 28px; }
  .issue { border: 1px solid #d5dae3; border-radius: 10px; padding: 16px 18px; margin: 0 0 14px; break-inside: avoid; }
  .issue h3 { margin: 0 0 4px; font-size: 1.08rem; }
  .issue p { margin: 6px 0; }
  .meta { color: #46506a; font-size: .9rem; }
  .badge { display: inline-block; font-size: .75rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; vertical-align: 2px; color: #fff; }
  .badge.critical { background: #a3000f; } .badge.serious { background: #9a3d00; } .badge.moderate { background: #6b5300; } .badge.minor { background: #36506b; }
  .examples { padding-left: 18px; }
  code { font-size: .8rem; background: #f3f5f8; padding: 2px 4px; border-radius: 4px; word-break: break-all; }
  .none { font-size: 1.1rem; }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; margin: 0 0 24px; }
  .btn { display: inline-block; background: #0b5d5b; color: #fff; text-decoration: none; font-weight: 700; padding: 11px 18px; border-radius: 8px; }
  .btn.alt { background: #fff; color: #0b5d5b; border: 2px solid #0b5d5b; }
  .btn:focus-visible { outline: 3px solid #f2a900; outline-offset: 2px; }
  footer { color: #46506a; font-size: .85rem; margin-top: 32px; border-top: 1px solid #d5dae3; padding-top: 12px; }
  @media (max-width: 600px) { .summary { grid-template-columns: repeat(2, 1fr); } }
</style>
</head>
<body>
<main class="wrap">
  <div class="brand">Zonder Drempel</div>
  <h1>Toegankelijkheidsrapport</h1>
  <p class="sub">${esc(r.url)}<br>Gescand op ${esc(fmtDate(r.scannedAt))}</p>
  ${forPdf ? '' : `<div class="actions">
    <a class="btn" href="/rapport/${esc(id)}.pdf">Download als PDF</a>
    <a class="btn alt" href="/?scan=${esc(id)}#contact">Laat ons dit oplossen</a>
  </div>`}
  <div class="summary" aria-label="Aantal problemen per ernst">
    <div class="stat critical"><b>${t.byImpact.critical}</b>Kritiek</div>
    <div class="stat serious"><b>${t.byImpact.serious}</b>Ernstig</div>
    <div class="stat moderate"><b>${t.byImpact.moderate}</b>Matig</div>
    <div class="stat minor"><b>${t.byImpact.minor}</b>Klein</div>
  </div>
  <p class="note">De scan vond <strong>${t.rules} soorten problemen</strong> op <strong>${t.elements} plekken</strong> op deze pagina.
  Een automatische scan vindt alleen een deel van de problemen. Toetsenbordbediening, de checkout en de volgorde voor schermlezers moeten met de hand worden getest.</p>
  <h2>Gevonden problemen</h2>
  ${r.issues.length ? issues : '<p class="none">De automatische scan vond op deze pagina geen problemen. Dat is een goed begin, maar een handmatige test blijft nodig.</p>'}
  <footer>
    Getoetst aan: ${esc(r.standard)}. Gemaakt met axe-core ${esc(r.axeVersion)}.
    Dit rapport is een automatische momentopname van één pagina en geen volledige WCAG-audit of keuring.
  </footer>
</main>
</body>
</html>`;
}

module.exports = { reportHtml, esc };
