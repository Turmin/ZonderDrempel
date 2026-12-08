'use strict';

const fs = require('node:fs');
const { chromium } = require('playwright-core');
const { isPublicHost } = require('./url-guard');
const { explain } = require('./rules-nl');

const AXE_SOURCE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const AXE_VERSION = require('axe-core/package.json').version;
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const IMPACT_ORDER = { critical: 0, serious: 1, moderate: 2, minor: 3 };

const MAX_CONCURRENT = Number(process.env.SCAN_CONCURRENCY || 2);
const NAV_TIMEOUT_MS = 30_000;

let browserPromise = null;
let running = 0;
const waiting = [];

function getBrowser() {
  if (!browserPromise) {
    browserPromise = chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--disable-dev-shm-usage'],
    }).then((browser) => {
      browser.on('disconnected', () => { browserPromise = null; });
      return browser;
    });
  }
  return browserPromise;
}

async function withSlot(fn) {
  if (running >= MAX_CONCURRENT) {
    await new Promise((resolve) => waiting.push(resolve));
  }
  running++;
  try {
    return await fn();
  } finally {
    running--;
    const next = waiting.shift();
    if (next) next();
  }
}

function queueLength() {
  return waiting.length;
}

/** Keeps the report small: per rule, a few example elements are enough. */
function summarise(violations) {
  return violations
    .map((v) => {
      const nl = explain(v);
      return {
        id: v.id,
        impact: v.impact || 'minor',
        title: nl.title,
        who: nl.who,
        fix: nl.fix,
        helpUrl: v.helpUrl,
        wcag: v.tags.filter((t) => /^wcag\d{3,}$/.test(t)).map((t) => { const d = t.slice(4); return `${d[0]}.${d[1]}.${d.slice(2)}`; }),
        count: v.nodes.length,
        examples: v.nodes.slice(0, 3).map((n) => ({
          target: String(n.target?.[0] ?? '').slice(0, 200),
          html: String(n.html || '').slice(0, 300),
        })),
      };
    })
    .sort((a, b) => (IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact]) || (b.count - a.count));
}

async function scan(url) {
  return withSlot(async () => {
    const browser = await getBrowser();
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      userAgent: 'Mozilla/5.0 (compatible; ZonderDrempelScan/1.0; +toegankelijkheidsscan)',
      locale: 'nl-NL',
      acceptDownloads: false,
      serviceWorkers: 'block',
    });

    // Every request, including redirects and subresources, must go to a public host.
    await context.route('**/*', async (route) => {
      try {
        const reqUrl = new URL(route.request().url());
        if (['data:', 'blob:'].includes(reqUrl.protocol)) return route.continue();
        if (!['http:', 'https:'].includes(reqUrl.protocol)) return route.abort();
        if (!(await isPublicHost(reqUrl.hostname))) return route.abort();
        return route.continue();
      } catch {
        return route.abort();
      }
    });

    const page = await context.newPage();
    try {
      let response;
      try {
        response = await page.goto(url.href, { waitUntil: 'load', timeout: NAV_TIMEOUT_MS });
      } catch (err) {
        throw new Error('De pagina laadde niet binnen 30 seconden, of is niet bereikbaar.');
      }
      if (!response) throw new Error('De pagina gaf geen antwoord.');
      if ([401, 403, 429].includes(response.status())) {
        throw new Error('De pagina blokkeert automatische bezoekers, zoals onze scan. Neem contact op, dan testen we hem voor je.');
      }
      if (response.status() >= 400) throw new Error(`De pagina gaf een foutmelding (HTTP ${response.status()}).`);

      // Give late scripts (cookie banners, sliders) a moment to settle.
      await page.waitForTimeout(1500);

      await page.addScriptTag({ content: AXE_SOURCE });
      const result = await page.evaluate(async (tags) => {
        // eslint-disable-next-line no-undef
        return axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
      }, WCAG_TAGS);

      const issues = summarise(result.violations);
      const byImpact = { critical: 0, serious: 0, moderate: 0, minor: 0 };
      for (const i of issues) byImpact[i.impact] += 1;

      return {
        url: page.url(),
        title: (await page.title()).slice(0, 200),
        scannedAt: new Date().toISOString(),
        axeVersion: AXE_VERSION,
        standard: 'WCAG 2.2 niveau A en AA (automatisch toetsbare criteria)',
        totals: {
          rules: issues.length,
          elements: issues.reduce((sum, i) => sum + i.count, 0),
          byImpact,
        },
        issues,
      };
    } finally {
      await context.close();
    }
  });
}

async function renderPdf(html) {
  return withSlot(async () => {
    const browser = await getBrowser();
    const context = await browser.newContext({ javaScriptEnabled: false });
    // The report is our own HTML; block any network access while rendering it.
    await context.route('**/*', (route) => route.abort());
    const page = await context.newPage();
    try {
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      return await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
      });
    } finally {
      await context.close();
    }
  });
}

async function close() {
  if (browserPromise) {
    const browser = await browserPromise;
    await browser.close();
  }
}

module.exports = { scan, renderPdf, close, queueLength };
