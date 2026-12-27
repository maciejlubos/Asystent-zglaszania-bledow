// Raport .md: budowa obiektu zgłoszenia, szablon Markdown, podgląd HTML i pobieranie pliku.
// Plik .md składa kod (nie model), więc szablon i oznaczenia [brak informacji] są zawsze takie same.
window.App = window.App || {};

App.report = (function () {
  var cfg = App.config;

  function pad(n, len) { return String(n).padStart(len || 2, '0'); }

  function formatDate(iso) {
    var d = new Date(iso);
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatDuration(seconds) {
    if (seconds == null) return '–';
    return Math.floor(seconds / 60) + ':' + pad(seconds % 60) + ' min';
  }

  // Kolejny identyfikator klienta K001, K002… (na podstawie zapisanych zgłoszeń).
  function nextClientId() {
    var max = App.storage.getReports().reduce(function (acc, r) {
      var n = parseInt(String(r.clientId || '').replace(/\D/g, ''), 10);
      return isNaN(n) ? acc : Math.max(acc, n);
    }, 0);
    return 'K' + pad(max + 1, 3);
  }

  function missingRequired(fields) {
    return cfg.reportFields.filter(function (f) { return f.required && !fields[f.key]; });
  }

  /**
   * Buduje obiekt zgłoszenia ze stanu rozmowy.
   * data: { state, project, clientId, finishedAt (ms) }
   */
  function build(data) {
    var state = data.state;
    var fields = {};
    cfg.reportFields.forEach(function (f) { if (state.fields[f.key]) fields[f.key] = state.fields[f.key]; });
    var missing = missingRequired(fields);
    var finishedAt = data.finishedAt || Date.now();

    var report = {
      createdAt: new Date(finishedAt).toISOString(),
      clientId: data.clientId,
      projectId: data.project.id,
      projectName: data.project.name,
      module: state.module || cfg.unknownModule,
      priorityAi: state.priority || '',       // propozycja AI
      priority: state.priority || '',         // priorytet ustalony przez kierownika projektu (Etap 5)
      status: missing.length ? 'Wymaga kontaktu' : 'Nowe',
      complete: missing.length === 0,
      fields: fields,
      pii: !!state.pii,
      durationSec: state.startedAt ? Math.round((finishedAt - state.startedAt) / 1000) : null
    };
    report.markdown = toMarkdown(report);
    return report;
  }

  function value(report, key) {
    return report.fields[key] || cfg.missingValue;
  }

  // Szablon raportu – sekcje zgodne z PLAN.md.
  function toMarkdown(report) {
    var missing = missingRequired(report.fields);
    var optionalMissing = cfg.reportFields.filter(function (f) { return !f.required && !report.fields[f.key]; });
    var priorityText = report.priority
      ? report.priority + (report.priority === report.priorityAi ? ' (propozycja AI – do akceptacji KP)' : ' (ustalony przez KP, AI proponowało: ' + (report.priorityAi || '–') + ')')
      : cfg.missingValue;

    var lines = [
      '# Zgłoszenie błędu – ' + report.projectName + ' / ' + report.module,
      '',
      '**Data:** ' + formatDate(report.createdAt) + ' | **Klient:** ' + report.clientId + ' | **Czas rozmowy:** ' + formatDuration(report.durationSec),
      '',
      '**Priorytet:** ' + priorityText,
      '',
      '**Status:** ' + (report.complete ? '✅ kompletne' : '⚠️ wymaga kontaktu z klientem'),
      '',
      '## Opis problemu',
      value(report, 'opis'),
      '',
      '## Kroki do odtworzenia',
      value(report, 'kroki'),
      '',
      '## Oczekiwane vs. faktyczne zachowanie',
      '- **Oczekiwane:** ' + value(report, 'oczekiwane'),
      '- **Faktyczne:** ' + value(report, 'faktyczne'),
      '',
      '## Częstotliwość',
      value(report, 'czestotliwosc'),
      '',
      '## Środowisko (urządzenie, system, przeglądarka)',
      value(report, 'srodowisko'),
      '',
      '## Czy wcześniej działało / od kiedy',
      '- **Wcześniej działało:** ' + value(report, 'wczesniej_dzialalo'),
      '- **Od kiedy nie działa:** ' + value(report, 'od_kiedy'),
      '',
      '## Załączniki (opis zrzutu ekranu)',
      value(report, 'zalaczniki'),
      '',
      '## Brakujące informacje'
    ];

    if (!missing.length && !optionalMissing.length) {
      lines.push('Brak – zgłoszenie kompletne.');
    } else {
      missing.forEach(function (f) { lines.push('- ' + f.label + ' (wymagane)'); });
      optionalMissing.forEach(function (f) { lines.push('- ' + f.label); });
    }

    if (report.pii) {
      lines.push('', '## Uwagi', '- W rozmowie klient podał dane osobowe – nie zostały przeniesione do raportu.');
    }

    lines.push('', '---', '*Raport wygenerowany przez Asystenta zgłoszeń błędów. Priorytet zatwierdza kierownik projektu.*');
    return lines.join('\n') + '\n';
  }

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Prosty podgląd Markdown – obsługuje tylko elementy używane w szablonie raportu.
  function toHtml(markdown) {
    var html = [];
    var inList = false;
    function closeList() { if (inList) { html.push('</ul>'); inList = false; } }
    function inline(text) {
      return escapeHtml(text)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/\[brak informacji\]/g, '<span class="missing">[brak informacji]</span>');
    }

    markdown.split('\n').forEach(function (line) {
      if (/^# /.test(line)) { closeList(); html.push('<h1>' + inline(line.slice(2)) + '</h1>'); }
      else if (/^## /.test(line)) { closeList(); html.push('<h2>' + inline(line.slice(3)) + '</h2>'); }
      else if (/^- /.test(line)) {
        if (!inList) { html.push('<ul>'); inList = true; }
        html.push('<li>' + inline(line.slice(2)) + '</li>');
      }
      else if (line.trim() === '---') { closeList(); html.push('<hr>'); }
      else if (line.trim()) { closeList(); html.push('<p>' + inline(line) + '</p>'); }
      else closeList();
    });
    closeList();
    return html.join('\n');
  }

  // Krótki tytuł zgłoszenia: pierwsze zdanie opisu, a gdy go brak – nazwa modułu.
  function title(report) {
    if (!report.fields) {
      var heading = report.markdown.match(/^#+\s+(.+)$/m);
      return heading ? heading[1].trim() : report.file || 'Zgłoszenie';
    }
    var text = ((report.fields && report.fields.opis) || '').trim();
    var first = text.split(/[.!?](?=\s|$)|\n/)[0].trim();
    if (!first) return 'Zgłoszenie: ' + (report.module || cfg.unknownModule);
    return first.length > 110 ? first.slice(0, 110).replace(/\s+\S*$/, '') + '…' : first;
  }

  // Krótkie podsumowanie na listę: dalszy ciąg opisu, a gdy go brak – co się dzieje i czego oczekuje klient.
  function summary(report) {
    if (!report.fields) {
      return report.markdown.split('\n').filter(function (l) { return l.trim() && !/^(#|---)/.test(l); })
        .slice(0, 3).join(' ').replace(/\*\*/g, '');
    }
    var f = report.fields;
    var opis = (f.opis || '').trim();
    var first = title(report);
    var rest = opis.indexOf(first) === 0 ? opis.slice(first.length).replace(/^[.!?\s]+/, '') : opis;
    return [rest, f.faktyczne !== opis && f.faktyczne, f.oczekiwane && 'Oczekiwane: ' + f.oczekiwane].filter(Boolean).join(' ');
  }

  // Nagłówki dokumentu: [pole, dla klienta, dla kierownika projektu]
  var SECTIONS = [
    ['opis', 'Co nie działa', 'Opis problemu'],
    ['kroki', 'Jak to odtworzyć', 'Kroki do odtworzenia'],
    ['oczekiwane', 'Czego oczekujesz', 'Oczekiwane zachowanie'],
    ['faktyczne', 'Co się dzieje', 'Faktyczne zachowanie'],
    ['czestotliwosc', 'Jak często', 'Częstotliwość'],
    ['srodowisko', 'Na czym', 'Środowisko (urządzenie, system, przeglądarka)'],
    ['wczesniej_dzialalo', 'Czy wcześniej działało', 'Czy wcześniej działało'],
    ['od_kiedy', 'Od kiedy nie działa', 'Od kiedy nie działa'],
    ['zalaczniki', 'Co widać na zrzucie ekranu', 'Załączniki (opis zrzutu ekranu)']
  ];

  // Zgłoszenie jako czytelny dokument na ekranie. audience: 'client' | 'manager'.
  // Puste pola nie mają własnych sekcji – zbiera je lista braków na końcu.
  function toDocument(report, audience) {
    if (!report.fields) return toHtml(report.markdown); // starszy lub obcy import JSON
    var client = audience === 'client';
    function section(heading, body) { return '<section><h2>' + escapeHtml(heading) + '</h2>' + body + '</section>'; }

    var html = SECTIONS.filter(function (s) { return report.fields[s[0]]; }).map(function (s) {
      return section(client ? s[1] : s[2], '<p>' + escapeHtml(report.fields[s[0]]) + '</p>');
    });
    // Brak zrzutu ekranu pokazujemy tylko kierownikowi – klient nie musi go dołączać.
    var missing = SECTIONS.filter(function (s) { return !report.fields[s[0]] && !(client && s[0] === 'zalaczniki'); });
    if (missing.length) {
      html.push(section(client ? 'Czego jeszcze nie wiemy' : 'Brakujące informacje', '<ul>' + missing.map(function (s) {
        var required = cfg.reportFields.some(function (f) { return f.key === s[0] && f.required; });
        return '<li class="miss">' + escapeHtml(client ? s[1] : s[2]) + (required && !client ? ' – wymagane' : '') + '</li>';
      }).join('') + '</ul>'));
    }
    if (report.pii && !client) {
      html.push(section('Uwagi', '<p>W rozmowie klient podał dane osobowe – nie zostały przeniesione do raportu.</p>'));
    }
    return html.join('');
  }

  function fileName(report) {
    if (!report.projectId || !report.clientId) return report.file; // plik wgrany ręcznie
    return 'zgloszenie-' + report.projectId + '-' + report.createdAt.slice(0, 10) + '-' + report.clientId + '.md';
  }

  // Nazwa pliku na serwerze – z id, bo numery klientów (K001…) mogą się powtarzać między przeglądarkami.
  function serverFileName(report) {
    return (fileName(report).replace(/\.md$/, '') + '-' + report.id).replace(/[^A-Za-z0-9-]/g, '-') + '.md';
  }

  // Plik na serwerze = raport + dane dla panelu (status, priorytet, pola) w niewidocznym komentarzu na końcu.
  var META = /\n*<!-- zgl:(\{.*\}) -->\s*$/;

  function toFile(report) {
    var meta = Object.assign({}, report);
    delete meta.markdown;
    delete meta.file;
    // Znaki <, > i - zapisane jako \uXXXX nie zamkną komentarza przed czasem.
    var json = JSON.stringify(meta).replace(/[<>]|--/g, function (s) {
      return s.replace(/./g, function (c) { return '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'); });
    });
    return report.markdown.replace(/\s*$/, '\n') + '\n<!-- zgl:' + json + ' -->\n';
  }

  // Odczytuje plik z serwera. Plik .md bez danych (np. wgrany ręcznie) też trafia na listę.
  function fromFile(file) {
    var match = file.content.match(META);
    var meta = {};
    if (match) {
      try { meta = JSON.parse(match[1]) || {}; } catch (e) { console.warn('Uszkodzone dane w pliku ' + file.name, e); }
    }
    var report = {};
    Object.keys(meta).forEach(function (k) { if (k !== 'fields' && typeof meta[k] !== 'object') report[k] = meta[k]; });
    if (meta.fields && typeof meta.fields === 'object') {
      report.fields = {};
      cfg.reportFields.forEach(function (f) { if (meta.fields[f.key]) report.fields[f.key] = String(meta.fields[f.key]); });
    }
    report.id = String(meta.id || file.name);
    report.file = file.name;
    report.createdAt = isNaN(Date.parse(meta.createdAt)) ? file.modifiedAt : String(meta.createdAt);
    report.status = meta.status || 'Nowe';
    report.markdown = match ? file.content.slice(0, match.index) + '\n' : file.content;
    return report;
  }

  // Pobranie pliku .md – działa także przy otwieraniu aplikacji z pliku (file://).
  function download(report) {
    var blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName(report);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  return {
    build: build, toMarkdown: toMarkdown, toDocument: toDocument, title: title, download: download,
    fileName: fileName, serverFileName: serverFileName, toFile: toFile, fromFile: fromFile, summary: summary, nextClientId: nextClientId, formatDate: formatDate, formatDuration: formatDuration
  };
})();
