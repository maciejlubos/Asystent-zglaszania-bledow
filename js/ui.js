// Wspólne elementy interfejsu czatu i panelu: ikony, menu boczne, odmiana liczebników.
window.App = window.App || {};

App.ui = (function () {
  var ICONS = {
    chat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
    send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    exit: '<path d="M14 4H6v16h8M10 12h10M16 8l4 4-4 4"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
    // Ikony projektów – klucz to id projektu; nowe projekty dostają ikonę „file”.
    fitplan: '<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7V3h6v4M9 17v4h6v-4M12 10v2l1.5 1"/>',
    'zielony-koszyk': '<path d="M12 20v-8M12 12c0-4 3-6 8-6 0 5-3 7-8 7M12 15c0-3-2.500-5-7-5 0 4 2.500 6 7 6"/>',
    termindoc: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    'magazynier-pro': '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9z"/><path d="m4 7.500 8 4.500 8-4.500M12 12v9"/>'
  };

  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.file) + '</svg>';
  }

  // Wstawia ikony w miejsca oznaczone w HTML: <i data-icon="nazwa"></i>
  function fillIcons() {
    document.querySelectorAll('i[data-icon]').forEach(function (i) { i.outerHTML = icon(i.dataset.icon); });
  }

  // Odmiana: plural(4, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń') → 'zgłoszenia'
  function plural(n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, h = n % 100;
    return d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? few : many;
  }

  var aiReady = null; // null = jeszcze nie wiemy (czekamy na odpowiedź serwera)
  function aiLabel() {
    return aiReady === null ? 'Łączenie…' : aiReady ? 'Asystent aktywny' : 'Asystent niedostępny';
  }

  // page: 'chat' | 'admin'; active: 'start' | 'talk' | 'reports' | 'settings'
  function renderSidebar(page, active) {
    var chat = page === 'chat' ? '' : 'index.html';
    var admin = page === 'admin' ? '' : 'admin.html';
    var draft = App.storage.getDraft();
    var step = draft && draft.step;

    function item(key, href, label, extra) {
      return '<a class="item' + (key === active ? ' on" aria-current="page' : '') + '" href="' + href + '" data-nav="' + key + '">' + label + extra + '</a>';
    }

    document.getElementById('sidebar').innerHTML =
      '<div class="logo"><b>' + icon('pencil') + '</b>Asystent zgłoszeń błędów</div>' +
      '<nav aria-label="Zgłaszanie"><h2>Zgłaszanie</h2>' +
        item('start', chat + '#start', 'Nowe zgłoszenie', icon('plus')) +
        (step === 'chat' || step === 'summary' ? item('talk', chat + '#rozmowa', 'Trwająca rozmowa', icon('chat')) : '') +
        (step === 'done' ? item('talk', chat + '#podsumowanie', 'Zapisane zgłoszenie', icon('check')) : '') +
      '</nav>' +
      '<nav aria-label="Panel kierownika"><h2>Panel kierownika</h2>' +
        item('reports', admin + '#reports', 'Zgłoszenia', '<span class="count">' + (App.storage.reportsLoaded() ? App.storage.getReports().length : '…') + '</span>') +
        item('settings', admin + '#settings', 'Ustawienia', icon('gear')) +
      '</nav>' +
      '<div class="privacy"><strong>Bez haseł i danych osobowych</strong>Zgłoszenie przetwarza AI (Google Gemini).' +
        '<span class="online' + (aiReady ? '' : ' off') + '" id="ai-status">' + aiLabel() + '</span></div>' +
      '<form method="post" action="logout"><button type="submit" class="item logout">Wyloguj się' + icon('exit') + '</button></form>';

    if (aiReady === null) App.gemini.isConfigured().then(function (ok) {
      aiReady = ok;
      var status = document.getElementById('ai-status');
      status.textContent = aiLabel();
      status.classList.toggle('off', !ok);
    });

    // Na telefonie menu jest poziomym paskiem – przewijamy go do aktywnej pozycji.
    var side = document.getElementById('sidebar');
    var on = side.querySelector('.on');
    if (on) side.scrollLeft = on.offsetLeft - 10;
  }

  return { icon: icon, fillIcons: fillIcons, plural: plural, renderSidebar: renderSidebar };
})();
