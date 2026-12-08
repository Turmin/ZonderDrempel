#!/usr/bin/env node
'use strict';

/*
 * Scans a list of webshops and writes a CSV with the most important problem per shop,
 * to use as a call list. Optionally writes a PDF report per shop.
 *
 * Usage:
 *   node scripts/batch-scan.js shops.txt [--out results.csv] [--pdf reports/]
 *
 * shops.txt: one address per line. Lines starting with # are ignored.
 * A line may hold extra columns after a tab or semicolon (for example a company name);
 * they are copied to the CSV untouched.
 */

const fs = require('node:fs');
const path = require('node:path');
const scanner = require('../src/scanner');
const { checkScanUrl } = require('../src/url-guard');
const { reportHtml } = require('../src/report');
const { IMPACT_NL } = require('../src/rules-nl');

function parseArgs(argv) {
  const args = { input: null, out: 'scan-results.csv', pdfDir: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') args.out = argv[++i];
    else if (argv[i] === '--pdf') args.pdfDir = argv[++i];
    else if (!args.input) args.input = argv[i];
  }
  if (!args.input) {
    console.error('Usage: node scripts/batch-scan.js shops.txt [--out results.csv] [--pdf reports/]');
    process.exit(1);
  }
  return args;
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const lines = fs.readFileSync(args.input, 'utf8').split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (args.pdfDir) fs.mkdirSync(args.pdfDir, { recursive: true });

  // Semicolon as separator so the file opens correctly in Dutch Excel and Numbers.
  const header = ['Webshop', 'Gescande pagina', 'Status', 'Kritiek', 'Ernstig', 'Matig', 'Klein',
    'Belangrijkste probleem', 'Ernst', 'Aantal plekken', 'Wie heeft er last van', 'Tweede probleem', 'Extra'];
  const rows = [header.join(';')];

  for (const [i, line] of lines.entries()) {
    const [address, ...extra] = line.split(/\t|;/).map((s) => s.trim());
    process.stdout.write(`[${i + 1}/${lines.length}] ${address} ... `);
    let row;
    try {
      const url = await checkScanUrl(address);
      const r = await scanner.scan(url);
      const [first, second] = r.issues;
      row = [address, r.url, 'Gescand', r.totals.byImpact.critical, r.totals.byImpact.serious,
        r.totals.byImpact.moderate, r.totals.byImpact.minor,
        first ? first.title : 'Geen automatisch vindbare problemen',
        first ? IMPACT_NL[first.impact] : '', first ? first.count : '',
        first ? first.who : '', second ? second.title : '', extra.join(' ')];

      if (args.pdfDir) {
        const pdf = await scanner.renderPdf(reportHtml({ result: r }, { forPdf: true }));
        const name = new URL(r.url).hostname.replace(/[^a-z0-9.-]/gi, '') + '.pdf';
        fs.writeFileSync(path.join(args.pdfDir, name), pdf);
      }
      console.log(`${r.totals.rules} soorten problemen`);
    } catch (err) {
      row = [address, '', `Mislukt: ${err.message}`, '', '', '', '', '', '', '', '', '', extra.join(' ')];
      console.log('mislukt');
    }
    rows.push(row.map(csvCell).join(';'));
    fs.writeFileSync(args.out, '﻿' + rows.join('\n') + '\n'); // write after every shop, so nothing is lost
  }

  await scanner.close();
  console.log(`\nKlaar: ${args.out}${args.pdfDir ? ` en PDF's in ${args.pdfDir}` : ''}`);
}

main().catch(async (err) => {
  console.error(err);
  await scanner.close().catch(() => {});
  process.exit(1);
});
