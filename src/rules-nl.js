'use strict';

// Plain-Dutch explanations for the axe-core rules that turn up most on webshops.
// title: what is wrong; who: who is affected; fix: what has to change.

const RULES = {
  'color-contrast': {
    title: 'Te weinig contrast tussen tekst en achtergrond',
    who: 'Slechtzienden en iedereen die buiten op een telefoonscherm kijkt.',
    fix: 'Maak de tekst donkerder of de achtergrond lichter, tot een contrast van minimaal 4,5:1 (3:1 voor grote tekst).',
  },
  'image-alt': {
    title: 'Afbeeldingen zonder beschrijving',
    who: 'Blinde bezoekers die een schermlezer gebruiken horen niet wat er op de foto staat.',
    fix: 'Geef elke afbeelding een alt-tekst. Bij productfoto\'s: beschrijf het product, bijvoorbeeld "Blauwe linnen blouse, voorkant".',
  },
  'svg-img-alt': {
    title: 'Pictogrammen zonder beschrijving',
    who: 'Schermlezergebruikers weten niet wat een pictogram betekent.',
    fix: 'Geef betekenisvolle SVG-pictogrammen een toegankelijke naam, of verberg ze als ze alleen decoratief zijn.',
  },
  'role-img-alt': {
    title: 'Afbeeldingen zonder beschrijving',
    who: 'Schermlezergebruikers weten niet wat de afbeelding toont.',
    fix: 'Geef elementen met role="img" een beschrijving via aria-label of aria-labelledby.',
  },
  'input-image-alt': {
    title: 'Afbeeldingsknoppen zonder tekst',
    who: 'Schermlezergebruikers weten niet wat de knop doet.',
    fix: 'Geef de knop een alt-tekst die de actie beschrijft, zoals "Zoeken".',
  },
  'link-name': {
    title: 'Links zonder herkenbare tekst',
    who: 'Schermlezergebruikers horen alleen "link", zonder te weten waar die heen gaat.',
    fix: 'Zorg dat elke link tekst bevat of een aria-label heeft, ook links die alleen een pictogram of afbeelding tonen.',
  },
  'button-name': {
    title: 'Knoppen zonder herkenbare tekst',
    who: 'Schermlezergebruikers weten niet wat een knop doet, bijvoorbeeld bij winkelmand- of menuknoppen met alleen een pictogram.',
    fix: 'Geef elke knop zichtbare tekst of een aria-label, zoals "Winkelmand openen".',
  },
  label: {
    title: 'Formuliervelden zonder label',
    who: 'Schermlezergebruikers weten niet wat ze moeten invullen. Dit raakt vaak het zoekveld, de nieuwsbrief en de checkout.',
    fix: 'Koppel aan elk invoerveld een label-element. Een placeholder alleen is niet genoeg.',
  },
  'select-name': {
    title: 'Keuzelijsten zonder label',
    who: 'Schermlezergebruikers weten niet waar de keuzelijst voor is, bijvoorbeeld bij maat of kleur.',
    fix: 'Koppel aan elke keuzelijst een label-element.',
  },
  'aria-input-field-name': {
    title: 'Invoervelden zonder toegankelijke naam',
    who: 'Schermlezergebruikers weten niet wat ze moeten invullen.',
    fix: 'Geef het veld een naam met aria-label of aria-labelledby.',
  },
  'aria-command-name': {
    title: 'Bedieningselementen zonder naam',
    who: 'Schermlezergebruikers weten niet wat het element doet.',
    fix: 'Geef het element een naam met zichtbare tekst of aria-label.',
  },
  'aria-toggle-field-name': {
    title: 'Schakelaars zonder naam',
    who: 'Schermlezergebruikers weten niet wat ze aan- of uitzetten.',
    fix: 'Geef de schakelaar een naam met zichtbare tekst of aria-label.',
  },
  'html-has-lang': {
    title: 'De taal van de pagina is niet ingesteld',
    who: 'Schermlezers lezen Nederlandse tekst dan mogelijk voor met een Engelse uitspraak.',
    fix: 'Zet lang="nl" op het html-element.',
  },
  'html-lang-valid': {
    title: 'Ongeldige taalcode op de pagina',
    who: 'Schermlezers kiezen dan de verkeerde uitspraak.',
    fix: 'Gebruik een geldige taalcode, zoals lang="nl".',
  },
  'valid-lang': {
    title: 'Ongeldige taalcode op een onderdeel',
    who: 'Schermlezers kiezen voor dat onderdeel de verkeerde uitspraak.',
    fix: 'Gebruik geldige taalcodes in lang-attributen.',
  },
  'document-title': {
    title: 'De pagina heeft geen titel',
    who: 'Schermlezergebruikers en iedereen met veel tabbladen open weten niet op welke pagina ze zijn.',
    fix: 'Geef elke pagina een beschrijvende title.',
  },
  'heading-order': {
    title: 'Koppen staan niet in logische volgorde',
    who: 'Schermlezergebruikers navigeren via koppen en raken de structuur kwijt.',
    fix: 'Sla geen kopniveaus over: gebruik na een h2 een h3, niet meteen een h4.',
  },
  'page-has-heading-one': {
    title: 'De pagina heeft geen hoofdkop',
    who: 'Schermlezergebruikers vinden niet snel waar de pagina over gaat.',
    fix: 'Geef elke pagina één h1, bijvoorbeeld de productnaam op een productpagina.',
  },
  'empty-heading': {
    title: 'Lege koppen',
    who: 'Schermlezergebruikers horen een kop zonder inhoud.',
    fix: 'Vul de kop met tekst of verwijder hem.',
  },
  'landmark-one-main': {
    title: 'De pagina heeft geen hoofdinhoud-gebied',
    who: 'Schermlezergebruikers kunnen niet direct naar de inhoud springen.',
    fix: 'Zet de hoofdinhoud in een main-element.',
  },
  region: {
    title: 'Inhoud staat buiten de paginastructuur',
    who: 'Schermlezergebruikers missen deze inhoud makkelijk bij het navigeren.',
    fix: 'Plaats alle inhoud binnen header, nav, main of footer.',
  },
  bypass: {
    title: 'Geen manier om het menu over te slaan',
    who: 'Toetsenbordgebruikers moeten op elke pagina eerst door het hele menu tabben.',
    fix: 'Voeg bovenaan een link "Naar inhoud" toe die naar de hoofdinhoud springt.',
  },
  list: {
    title: 'Lijsten zijn verkeerd opgebouwd',
    who: 'Schermlezers melden het aantal items in een lijst verkeerd.',
    fix: 'Zet binnen ul en ol alleen li-elementen.',
  },
  listitem: {
    title: 'Lijstitems staan buiten een lijst',
    who: 'Schermlezers herkennen de lijst niet.',
    fix: 'Zet li-elementen altijd binnen een ul of ol.',
  },
  'aria-allowed-attr': {
    title: 'ARIA-attributen die niet zijn toegestaan',
    who: 'Schermlezers kunnen het element verkeerd voorlezen.',
    fix: 'Verwijder ARIA-attributen die niet bij de rol van het element horen.',
  },
  'aria-required-attr': {
    title: 'Verplichte ARIA-attributen ontbreken',
    who: 'Schermlezers missen informatie, zoals of een uitklapmenu open of dicht is.',
    fix: 'Voeg de verplichte attributen toe die bij de rol horen.',
  },
  'aria-valid-attr-value': {
    title: 'ARIA-attributen met een ongeldige waarde',
    who: 'Schermlezers geven verkeerde informatie.',
    fix: 'Gebruik alleen geldige waarden, en verwijs alleen naar id\'s die bestaan.',
  },
  'aria-hidden-focus': {
    title: 'Verborgen elementen die toch focus krijgen',
    who: 'Toetsenbord- en schermlezergebruikers komen op elementen die ze niet kunnen zien of horen.',
    fix: 'Haal focusbare elementen uit verborgen onderdelen, of maak ze onbereikbaar met tabindex="-1".',
  },
  'nested-interactive': {
    title: 'Klikbare elementen binnen andere klikbare elementen',
    who: 'Schermlezers en toetsenbordgebruikers kunnen het binnenste element niet goed bedienen.',
    fix: 'Zet geen knoppen of links binnen andere knoppen of links.',
  },
  'scrollable-region-focusable': {
    title: 'Scrollbare onderdelen zijn niet met het toetsenbord te bereiken',
    who: 'Toetsenbordgebruikers kunnen de inhoud niet zien, bijvoorbeeld in een productcarrousel.',
    fix: 'Maak het scrollbare gebied focusbaar met tabindex="0" of zorg dat er focusbare elementen in staan.',
  },
  'target-size': {
    title: 'Te kleine klikgebieden',
    who: 'Mensen met een motorische beperking en iedereen op een telefoon raken de verkeerde knop.',
    fix: 'Maak klikbare elementen minimaal 24 bij 24 pixels, of zorg voor genoeg ruimte ertussen.',
  },
  'autocomplete-valid': {
    title: 'Verkeerde autocomplete-waarden',
    who: 'Bezoekers kunnen hun gegevens niet automatisch laten invullen, wat bij de checkout extra moeite kost.',
    fix: 'Gebruik geldige autocomplete-waarden, zoals "email", "postal-code" en "street-address".',
  },
  'link-in-text-block': {
    title: 'Links zijn alleen aan hun kleur te herkennen',
    who: 'Kleurenblinde bezoekers zien niet welke tekst een link is.',
    fix: 'Onderstreep links in lopende tekst, of zorg voor genoeg contrast met de omringende tekst.',
  },
  'meta-viewport': {
    title: 'Inzoomen is uitgeschakeld',
    who: 'Slechtzienden kunnen op hun telefoon niet inzoomen.',
    fix: 'Verwijder user-scalable=no en maximum-scale uit de viewport-instelling.',
  },
  'frame-title': {
    title: 'Ingesloten onderdelen zonder titel',
    who: 'Schermlezergebruikers weten niet wat er in het frame staat, bijvoorbeeld een kaart of betaalvenster.',
    fix: 'Geef elk iframe een title die de inhoud beschrijft.',
  },
  'duplicate-id-aria': {
    title: 'Dubbele id\'s',
    who: 'Schermlezers koppelen labels en beschrijvingen aan het verkeerde element.',
    fix: 'Maak elk id op de pagina uniek.',
  },
  'image-redundant-alt': {
    title: 'Alt-tekst herhaalt de omringende tekst',
    who: 'Schermlezergebruikers horen dezelfde tekst twee keer.',
    fix: 'Laat de alt-tekst leeg als de tekst ernaast hetzelfde zegt.',
  },
  'form-field-multiple-labels': {
    title: 'Formuliervelden met meerdere labels',
    who: 'Schermlezers lezen mogelijk het verkeerde label voor.',
    fix: 'Geef elk veld precies één label.',
  },
  'label-title-only': {
    title: 'Formuliervelden met alleen een tooltip als label',
    who: 'De uitleg is niet zichtbaar en wordt niet altijd voorgelezen.',
    fix: 'Gebruik een zichtbaar label-element.',
  },
  'video-caption': {
    title: 'Video\'s zonder ondertiteling',
    who: 'Doven en slechthorenden missen de inhoud.',
    fix: 'Voeg ondertiteling toe aan video\'s met gesproken tekst.',
  },
  'label-content-name-mismatch': {
    title: 'Zichtbare tekst en voorgelezen naam komen niet overeen',
    who: 'Mensen die hun computer met spraak bedienen zeggen de tekst die ze zien, maar de knop of link reageert daar niet op.',
    fix: 'Zorg dat de toegankelijke naam (bijvoorbeeld het aria-label) begint met de zichtbare tekst.',
  },
  'aria-required-children': {
    title: 'Onderdelen missen verplichte onderdelen',
    who: 'Schermlezers lezen menu\'s, lijsten of tabbladen onvolledig of verkeerd voor.',
    fix: 'Zorg dat elementen met een rol als menu, list of tablist de juiste onderdelen bevatten, zoals menuitem, listitem of tab.',
  },
  'aria-required-parent': {
    title: 'Onderdelen staan buiten hun verplichte groep',
    who: 'Schermlezers herkennen menu-items of tabbladen niet als onderdeel van een geheel.',
    fix: 'Plaats elementen als menuitem, tab of listitem binnen het juiste ouderelement.',
  },
  'aria-prohibited-attr': {
    title: 'ARIA-attributen die hier niet mogen',
    who: 'Schermlezers negeren het label, waardoor informatie verloren gaat.',
    fix: 'Gebruik aria-label alleen op elementen die dat toestaan, of geef het element een passende rol.',
  },
  'aria-roles': {
    title: 'Ongeldige ARIA-rollen',
    who: 'Schermlezers weten niet wat voor element het is.',
    fix: 'Gebruik alleen geldige rollen, of laat de rol weg en gebruik het juiste HTML-element.',
  },
  'aria-valid-attr': {
    title: 'Niet-bestaande ARIA-attributen',
    who: 'Schermlezers negeren de informatie.',
    fix: 'Controleer de spelling van ARIA-attributen.',
  },
  'presentation-role-conflict': {
    title: 'Decoratieve elementen die toch bedienbaar zijn',
    who: 'Schermlezers en toetsenbordgebruikers krijgen tegenstrijdige informatie.',
    fix: 'Haal role="presentation" of role="none" weg van elementen die focus krijgen of een label hebben.',
  },
  'area-alt': {
    title: 'Klikbare delen van een afbeelding zonder tekst',
    who: 'Schermlezergebruikers weten niet waar de link heen gaat.',
    fix: 'Geef elk area-element een alt-tekst.',
  },
  'object-alt': {
    title: 'Ingesloten objecten zonder beschrijving',
    who: 'Schermlezergebruikers weten niet wat het object is.',
    fix: 'Geef het object een tekstalternatief.',
  },
  'aria-tooltip-name': {
    title: 'Tooltips zonder tekst',
    who: 'Schermlezergebruikers horen een lege tooltip.',
    fix: 'Geef elke tooltip een toegankelijke naam.',
  },
  'aria-progressbar-name': {
    title: 'Voortgangsbalken zonder naam',
    who: 'Schermlezergebruikers weten niet wat de balk aangeeft.',
    fix: 'Geef de voortgangsbalk een naam met aria-label.',
  },
  'aria-meter-name': {
    title: 'Meters zonder naam',
    who: 'Schermlezergebruikers weten niet wat de meter aangeeft.',
    fix: 'Geef de meter een naam met aria-label.',
  },
  'aria-dialog-name': {
    title: 'Pop-ups zonder naam',
    who: 'Schermlezergebruikers weten niet waar een pop-up, zoals de cookiemelding, over gaat.',
    fix: 'Geef het dialoogvenster een naam met aria-label of aria-labelledby.',
  },
  'blink': {
    title: 'Knipperende inhoud',
    who: 'Mensen met concentratieproblemen of epilepsie.',
    fix: 'Verwijder knipperende elementen.',
  },
  'marquee': {
    title: 'Bewegende tekst die niet te stoppen is',
    who: 'Mensen die tijd nodig hebben om te lezen.',
    fix: 'Vervang marquee door statische tekst.',
  },
  'meta-refresh': {
    title: 'Pagina ververst automatisch',
    who: 'Schermlezergebruikers verliezen hun plek op de pagina.',
    fix: 'Verwijder automatisch verversen of laat de bezoeker het zelf doen.',
  },
  'no-autoplay-audio': {
    title: 'Geluid dat automatisch begint',
    who: 'Schermlezergebruikers horen hun schermlezer niet meer.',
    fix: 'Start geen geluid automatisch, of zorg dat het binnen 3 seconden stopt of te pauzeren is.',
  },
  tabindex: {
    title: 'Afwijkende tabvolgorde',
    who: 'Toetsenbordgebruikers springen in een onlogische volgorde door de pagina.',
    fix: 'Gebruik geen tabindex hoger dan 0.',
  },
  'td-headers-attr': {
    title: 'Tabelcellen verwijzen naar verkeerde kopjes',
    who: 'Schermlezers lezen tabellen, zoals maattabellen, verkeerd voor.',
    fix: 'Laat headers-attributen alleen verwijzen naar kopcellen in dezelfde tabel.',
  },
  'th-has-data-cells': {
    title: 'Tabelkopjes zonder gegevens',
    who: 'Schermlezers lezen de tabelstructuur verkeerd voor.',
    fix: 'Zorg dat elke kopcel bij gegevenscellen hoort.',
  },
};

const IMPACT_NL = {
  critical: 'Kritiek',
  serious: 'Ernstig',
  moderate: 'Matig',
  minor: 'Klein',
};

function explain(violation) {
  const nl = RULES[violation.id];
  if (nl) return nl;
  return {
    title: violation.help,
    who: 'Bezoekers met een beperking kunnen dit onderdeel moeilijker gebruiken.',
    fix: violation.description,
  };
}

module.exports = { explain, IMPACT_NL };
