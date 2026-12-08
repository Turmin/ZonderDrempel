'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const nodemailer = require('nodemailer');

const db = require('./src/db');
const scanner = require('./src/scanner');
const { checkScanUrl } = require('./src/url-guard');
const { reportHtml, esc } = require('./src/report');

const PORT = Number(process.env.PORT || 3000);
const SALT = process.env.IP_HASH_SALT || 'zonderdrempel';
const SCANS_PER_HOUR = Number(process.env.SCANS_PER_HOUR || 5);
const PLATFORMS = ['Shopify', 'WooCommerce', 'Lightspeed', 'Magento', 'Mijnwebwinkel', 'Anders', 'Weet ik niet'];

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  });
  next();
});
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));

const ipHash = (req) => crypto.createHash('sha256').update(`${req.ip}|${SALT}`).digest('hex');

// Mail is optional: without SMTP settings, contact requests are only stored in the database.
const mailer = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

/* ---------- Scan ---------- */

app.post('/api/scan', async (req, res) => {
  let url;
  try {
    url = await checkScanUrl(req.body?.url);
  } catch (err) {
    return res.status(422).json({ ok: false, message: err.message });
  }

  const hash = ipHash(req);
  if (!db.allow('scan', hash, SCANS_PER_HOUR)) {
    return res.status(429).json({ ok: false, message: 'Je hebt het maximum aantal scans per uur bereikt. Probeer het later opnieuw.' });
  }
  if (scanner.queueLength() > 10) {
    return res.status(503).json({ ok: false, message: 'Het is op dit moment erg druk. Probeer het over een paar minuten opnieuw.' });
  }

  try {
    const result = await scanner.scan(url);
    const id = crypto.randomUUID();
    db.saveScan(id, result.url, result, hash);
    return res.json({
      ok: true,
      id,
      reportUrl: `/rapport/${id}`,
      pdfUrl: `/rapport/${id}.pdf`,
      url: result.url,
      totals: result.totals,
      top: result.issues.slice(0, 5).map(({ impact, title, count, who }) => ({ impact, title, count, who })),
    });
  } catch (err) {
    console.error('Scan failed:', url.href, err.message);
    const known = /^(De pagina|Dit adres)/.test(err.message);
    return res.status(502).json({ ok: false, message: known ? err.message : 'De scan is mislukt. Controleer het adres en probeer het opnieuw.' });
  }
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

app.get('/rapport/:id.pdf', async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(404).end();
  const scan = db.getScan(req.params.id);
  if (!scan) return res.status(404).send('Rapport niet gevonden.');
  try {
    const pdf = await scanner.renderPdf(reportHtml(scan, { forPdf: true }));
    const host = new URL(scan.url).hostname.replace(/[^a-z0-9.-]/gi, '');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="toegankelijkheidsrapport-${host}.pdf"`,
      'X-Robots-Tag': 'noindex',
    });
    return res.send(pdf);
  } catch (err) {
    console.error('PDF failed:', err.message);
    return res.status(500).send('Het PDF-rapport kon niet worden gemaakt.');
  }
});

app.get('/rapport/:id', (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(404).end();
  const scan = db.getScan(req.params.id);
  if (!scan) return res.status(404).send('Rapport niet gevonden.');
  res.set('X-Robots-Tag', 'noindex');
  return res.type('html').send(reportHtml(scan, { id: scan.id }));
});

/* ---------- Contact ---------- */

app.post('/api/contact', async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot

  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  const contact = {
    name: clean(b.name, 120),
    email: clean(b.email, 254).toLowerCase(),
    company: clean(b.company, 160),
    shop_url: clean(b.shop_url, 300),
    platform: PLATFORMS.includes(b.platform) ? b.platform : 'Weet ik niet',
    message: clean(b.message, 4000),
    scan_id: UUID.test(String(b.scan_id || '')) ? b.scan_id : null,
    ip_hash: ipHash(req),
  };

  if (!contact.name) return res.status(422).json({ ok: false, message: 'Vul je naam in.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return res.status(422).json({ ok: false, message: 'Vul een geldig e-mailadres in.' });
  if (!db.allow('contact', contact.ip_hash, 5)) {
    return res.status(429).json({ ok: false, message: 'Je hebt al een paar berichten gestuurd. Probeer het later opnieuw.' });
  }

  db.saveContact(contact);

  if (mailer && process.env.CONTACT_TO) {
    const lines = [
      `Naam: ${contact.name}`,
      `E-mail: ${contact.email}`,
      `Bedrijf: ${contact.company || '-'}`,
      `Webshop: ${contact.shop_url || '-'}`,
      `Platform: ${contact.platform}`,
      contact.scan_id ? `Rapport: ${process.env.PUBLIC_URL || ''}/rapport/${contact.scan_id}` : null,
      '',
      contact.message || '(geen bericht)',
    ].filter((l) => l !== null);
    mailer.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: process.env.CONTACT_TO,
      replyTo: contact.email,
      subject: `Nieuwe aanvraag: ${contact.company || contact.name}`,
      text: lines.join('\n'),
    }).catch((err) => console.error('Mail failed:', err.message));
  }

  return res.json({ ok: true, message: 'Bedankt! We nemen binnen twee werkdagen contact met je op.' });
});

/* ---------- Static site ---------- */

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'], maxAge: '1h' }));
app.use((req, res) => res.status(404).type('html').send(`<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><title>Pagina niet gevonden</title></head><body><main><h1>Pagina niet gevonden</h1><p><a href="/">${esc('Terug naar de homepage')}</a></p></main></body></html>`));

const server = app.listen(PORT, () => console.log(`Listening on port ${PORT}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    server.close();
    await scanner.close().catch(() => {});
    process.exit(0);
  });
}
