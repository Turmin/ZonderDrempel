'use strict';

// Blocks scans of internal or private addresses (SSRF protection).
// Every hostname is resolved and all of its addresses must be public.

const dns = require('node:dns').promises;
const net = require('node:net');

const ALLOWED_PORTS = new Set(['', '80', '443']);
const cache = new Map(); // hostname -> { ok, expires }

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

function inRange(ip, cidr) {
  const [base, bits] = cidr.split('/');
  const mask = bits === '0' ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

const PRIVATE_V4 = [
  '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
  '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.168.0.0/16', '198.18.0.0/15',
  '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4',
];

function isPublicIp(ip) {
  if (net.isIPv4(ip)) {
    return !PRIVATE_V4.some((cidr) => inRange(ip, cidr));
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIp(mapped[1]);
    if (lower === '::' || lower === '::1') return false;
    if (/^f[cd]/.test(lower)) return false;           // unique local fc00::/7
    if (/^fe[89ab]/.test(lower)) return false;        // link-local fe80::/10
    if (/^ff/.test(lower)) return false;              // multicast
    if (lower.startsWith('2001:db8')) return false;   // documentation
    if (lower.startsWith('64:ff9b')) return false;    // NAT64
    return true;
  }
  return false;
}

async function isPublicHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) return isPublicIp(host);
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  const hit = cache.get(host);
  if (hit && hit.expires > Date.now()) return hit.ok;

  let ok = false;
  try {
    const addresses = await dns.lookup(host, { all: true, verbatim: true });
    ok = addresses.length > 0 && addresses.every((a) => isPublicIp(a.address));
  } catch {
    ok = false;
  }
  cache.set(host, { ok, expires: Date.now() + 60_000 });
  return ok;
}

/** Normalises user input to a URL and checks that it may be scanned. */
async function checkScanUrl(input) {
  let raw = String(input || '').trim();
  if (!raw) throw new Error('Vul het adres van je webshop in.');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw)) {
    throw new Error('Alleen http- en https-adressen kunnen worden gescand.');
  }
  if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Dit is geen geldig webadres.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Alleen http- en https-adressen kunnen worden gescand.');
  if (url.username || url.password) throw new Error('Adressen met inloggegevens kunnen niet worden gescand.');
  if (!ALLOWED_PORTS.has(url.port)) throw new Error('Alleen standaardpoorten (80 en 443) kunnen worden gescand.');
  if (!url.hostname.includes('.')) throw new Error('Vul een volledig domein in, zoals jouwwebshop.nl.');
  if (!(await isPublicHost(url.hostname))) throw new Error('Dit adres is niet publiek bereikbaar en kan niet worden gescand.');

  url.hash = '';
  return url;
}

module.exports = { checkScanUrl, isPublicHost, isPublicIp };
