(function () {
  'use strict';

  var IMPACT_NL = { critical: 'Kritiek', serious: 'Ernstig', moderate: 'Matig', minor: 'Klein' };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return node;
  }

  function setStatus(box, type, message, busy) {
    box.className = 'status' + (type ? ' ' + type : '');
    box.textContent = '';
    if (busy) box.appendChild(el('span', { class: 'spinner', 'aria-hidden': 'true' }));
    if (message) box.appendChild(document.createTextNode(message));
  }

  function postJson(url, data) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, message: 'Er ging iets mis. Probeer het opnieuw.' }; });
    });
  }

  /* ---------- Scan ---------- */

  var scanForm = document.getElementById('scan-form');
  var scanStatus = document.getElementById('scan-status');
  var scanResult = document.getElementById('scan-result');
  var scanInput = document.getElementById('scan-url');

  function linkToContact(id, url) {
    document.getElementById('scan_id').value = id;
    document.getElementById('shop_url').value = url;
    document.getElementById('contact-scan-note').hidden = false;
  }

  function renderResult(data) {
    var t = data.totals;
    scanResult.textContent = '';

    var heading = el('h3', { tabindex: '-1', id: 'result-heading' }, [
      t.rules === 0
        ? 'Geen automatisch vindbare problemen gevonden'
        : t.rules + ' soorten problemen gevonden op ' + t.elements + ' plekken'
    ]);
    scanResult.appendChild(heading);

    var totals = el('ul', { class: 'totals', 'aria-label': 'Aantal problemen per ernst' });
    ['critical', 'serious', 'moderate', 'minor'].forEach(function (k) {
      totals.appendChild(el('li', { class: k }, [el('b', { text: String(t.byImpact[k]) }), IMPACT_NL[k]]));
    });
    scanResult.appendChild(totals);

    if (data.top.length) {
      scanResult.appendChild(el('p', { text: 'De belangrijkste problemen:' }));
      var list = el('ol', { class: 'top-issues' });
      data.top.forEach(function (i) {
        list.appendChild(el('li', {}, [
          el('strong', { text: i.title }),
          ' (' + IMPACT_NL[i.impact].toLowerCase() + ', ' + i.count + 'x)'
        ]));
      });
      scanResult.appendChild(list);
    } else {
      scanResult.appendChild(el('p', { text: 'Een automatische scan vindt alleen een deel van de problemen. Een handmatige test blijft nodig.' }));
    }

    scanResult.appendChild(el('div', { class: 'result-actions' }, [
      el('a', { class: 'btn', href: data.reportUrl, text: 'Bekijk volledig rapport' }),
      el('a', { class: 'btn alt', href: data.pdfUrl, text: 'Download PDF' }),
      el('a', { class: 'btn alt', href: '#contact', text: 'Laat ons dit oplossen' })
    ]));

    scanResult.hidden = false;
    linkToContact(data.id, data.url);
    heading.focus();
  }

  scanForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var url = scanInput.value.trim();
    if (!url) {
      setStatus(scanStatus, 'error', 'Vul het adres van je webshop in.');
      scanInput.focus();
      return;
    }
    var button = scanForm.querySelector('button');
    button.disabled = true;
    scanResult.hidden = true;
    setStatus(scanStatus, '', 'Bezig met scannen. Dit duurt meestal 10 tot 30 seconden…', true);

    postJson('/api/scan', { url: url })
      .then(function (data) {
        if (data.ok) {
          setStatus(scanStatus, 'ok', 'Scan klaar.');
          renderResult(data);
        } else {
          setStatus(scanStatus, 'error', data.message || 'De scan is mislukt.');
        }
      })
      .catch(function () { setStatus(scanStatus, 'error', 'De scan is mislukt. Controleer je verbinding en probeer het opnieuw.'); })
      .then(function () { button.disabled = false; });
  });

  /* ---------- Contact ---------- */

  var contactForm = document.getElementById('contact-form');
  var contactStatus = document.getElementById('contact-status');

  // Coming from a report page: ?scan=<id>
  var params = new URLSearchParams(location.search);
  if (/^[0-9a-f-]{36}$/.test(params.get('scan') || '')) linkToContact(params.get('scan'), '');

  contactForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = {};
    new FormData(contactForm).forEach(function (v, k) { data[k] = v; });

    if (!data.name.trim()) { setStatus(contactStatus, 'error', 'Vul je naam in.'); document.getElementById('name').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) { setStatus(contactStatus, 'error', 'Vul een geldig e-mailadres in.'); document.getElementById('email').focus(); return; }

    var button = contactForm.querySelector('button');
    button.disabled = true;
    setStatus(contactStatus, '', 'Bezig met versturen…', true);

    postJson('/api/contact', data)
      .then(function (res) {
        if (res.ok) {
          setStatus(contactStatus, 'ok', res.message);
          contactForm.reset();
        } else {
          setStatus(contactStatus, 'error', res.message || 'Versturen is mislukt.');
        }
      })
      .catch(function () { setStatus(contactStatus, 'error', 'Versturen is mislukt. Probeer het opnieuw.'); })
      .then(function () { button.disabled = false; });
  });
})();
