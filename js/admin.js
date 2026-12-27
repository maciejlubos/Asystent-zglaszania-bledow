// Logika panelu kierownika projektu: zgłoszenia (lista, szczegóły, eksport/import) i ustawienia.
window.App = window.App || {};

(function () {
  var form = document.getElementById('settings-form');
  var keyStatus = document.getElementById('api-key-status');
  var modelInput = document.getElementById('model');
  var maxInput = document.getElementById('max-questions');
  var message = document.getElementById('settings-message');
  var testButton = document.getElementById('btn-test');

  // --- Widoki: #reports i #settings (menu boczne) ---
  function currentTab() { return location.hash === '#settings' ? 'settings' : 'reports'; }

  function showTab() {
    var tab = currentTab();
    document.getElementById('tab-reports').hidden = tab !== 'reports';
    document.getElementById('tab-settings').hidden = tab !== 'settings';
    App.ui.renderSidebar('admin', tab);
  }

  window.addEventListener('hashchange', showTab);

  // Kliknięcie „Zgłoszenia” w menu zawsze wraca do listy, także z otwartych szczegółów.
  document.getElementById('sidebar').addEventListener('click', function (e) {
    var link = e.target.closest('[data-nav="reports"]');
    if (link) { selectedId = null; refresh(); }
  });

  // --- Ustawienia ---
  function showMessage(text, type) {
    message.textContent = text;
    message.className = 'message ' + (type || '');
    message.hidden = false;
  }

  // Lista modeli z config.js; model zapisany wcześniej spoza listy też zostaje do wyboru.
  function fillModelSelect(current) {
    var models = App.config.models.slice();
    if (current && !models.some(function (m) { return m.id === current; })) {
      models.push({ id: current, name: current, price: 'spoza listy' });
    }
    modelInput.innerHTML = '';
    models.forEach(function (m) {
      var option = document.createElement('option');
      option.value = m.id;
      option.textContent = m.name + ' (' + m.price + ')';
      modelInput.appendChild(option);
    });
  }

  function loadSettings() {
    var s = App.storage.getSettings();
    fillModelSelect(s.model);
    modelInput.value = s.model;
    maxInput.value = s.maxQuestions;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var max = parseInt(maxInput.value, 10);
    if (!modelInput.value.trim()) { showMessage('Podaj nazwę modelu.', 'error'); return; }
    if (isNaN(max) || max < 3 || max > 15) { showMessage('Limit pytań musi być liczbą od 3 do 15.', 'error'); return; }

    var changes = { model: modelInput.value.trim(), maxQuestions: max };

    App.storage.saveSettings(changes);
    loadSettings();
    showMessage('Ustawienia zapisane.', 'success');
    App.ui.renderSidebar('admin', 'settings');
  });

  testButton.addEventListener('click', function () {
    var model = modelInput.value.trim();
    testButton.disabled = true;
    showMessage('Łączenie z AI…', '');
    App.gemini.testConnection(model || undefined)
      .then(function () {
        showMessage('✅ Połączenie działa (model: ' + (model || App.storage.getSettings().model) + ').', 'success');
      })
      .catch(function (err) {
        showMessage('❌ ' + err.message + (err.details ? '\nSzczegóły: ' + err.details : ''), 'error');
      })
      .finally(function () { testButton.disabled = false; });
  });

  document.getElementById('btn-clear-reports').addEventListener('click', function () {
    var button = this;
    button.disabled = true;
    showMessage('Sprawdzanie zgłoszeń…', '');
    App.storage.loadReports().then(function () {
      var ids = App.storage.getReports().map(function (r) { return r.id; });
      message.hidden = true;
      if (!confirm('Trwale usunąć z serwera WSZYSTKIE zgłoszenia (' + ids.length + '), także od innych klientów, i trwającą rozmowę z tej przeglądarki? Tego nie da się cofnąć.')) return;
      return Promise.all(ids.map(App.storage.deleteReport)).then(function () {
        App.storage.clearDraft();
        showMessage('Usunięto zgłoszenia: ' + ids.length + '.', 'success');
      });
    }).catch(function (err) {
      showMessage('Nie udało się usunąć wszystkich zgłoszeń. ' + err.message, 'error');
    }).finally(function () {
      button.disabled = false;
      selectedId = null;
      renderReports();
    });
  });

  // ---------- Zgłoszenia ----------
  var $ = function (id) { return document.getElementById(id); };
  var listView = $('reports-list-view');
  var detailView = $('report-detail-view');
  var search = $('reports-search');
  var statusFilter = $('status-filter');
  var detailPriority = $('detail-priority');
  var detailStatus = $('detail-status');
  var detailMessage = $('detail-message');
  var selectedId = null;

  var statusClass = { 'Nowe': 'b', 'Wymaga kontaktu': 'o', 'Zaakceptowane': 'g', 'Przekazane programiście': 'g' };
  var priorityClass = { 'Krytyczny': 'r', 'Wysoki': 'o', 'Średni': 'b', 'Niski': '' };

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  function renderOptions(box, values, selected) {
    box.innerHTML = values.map(function (v) {
      return '<button type="button" class="opt" data-value="' + escapeHtml(v) + '" aria-pressed="' + (v === selected) + '">' + escapeHtml(v) + '</button>';
    }).join('');
  }

  function sortedReports() {
    return App.storage.getReports().slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }

  function pill(text, cls) {
    return text ? '<span class="pill ' + (cls || '') + '">' + escapeHtml(text) + '</span>' : '';
  }

  function matches(report, query) {
    return [App.report.title(report), report.projectName, report.module, report.clientId, report.fields && report.fields.opis]
      .join(' ').toLowerCase().indexOf(query) >= 0;
  }

  function taskHtml(r) {
    var summary = App.report.summary(r);
    return '<button type="button" class="task" data-id="' + escapeHtml(r.id) + '">' +
      '<i class="dot ' + (priorityClass[r.priority] || '') + '"></i>' +
      '<span><strong>' + escapeHtml(App.report.title(r)) + '</strong><small>' +
        escapeHtml([r.projectName || r.file, r.module, r.clientId, App.report.formatDate(r.createdAt)].filter(Boolean).join(' · ')) + '</small>' +
        (summary ? '<em>' + escapeHtml(summary) + '</em>' : '') + '</span>' +
      '<span class="pills">' + pill(r.priority, priorityClass[r.priority]) + pill(r.status, statusClass[r.status]) + '</span></button>';
  }

  var loadError = '';

  // Pobiera aktualną listę plików z serwera.
  function refresh() {
    renderReports();
    return App.storage.loadReports()
      .then(function () { loadError = ''; })
      .catch(function (err) { loadError = err.message; })
      .then(renderReports);
  }

  function renderList() {
    if (loadError || !App.storage.reportsLoaded()) {
      $('reports-count').textContent = 'Zgłoszenia';
      $('reports-waiting').textContent = loadError ? 'Nie udało się ich wczytać.' : 'Wczytywanie…';
      $('reports-groups').innerHTML = '';
      $('reports-empty').hidden = !loadError;
      $('reports-empty').textContent = loadError + ' Kliknij „Zgłoszenia” w menu, aby spróbować ponownie.';
      return;
    }
    var all = sortedReports();
    var status = statusFilter.value;
    var query = search.value.trim().toLowerCase();
    var reports = all.filter(function (r) { return (!status || r.status === status) && (!query || matches(r, query)); });
    var waiting = all.filter(function (r) { return r.status === 'Nowe'; }).length;

    $('reports-count').textContent = all.length ? all.length + ' ' + App.ui.plural(all.length, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń') + '.' : 'Brak zgłoszeń.';
    $('reports-waiting').textContent = !all.length ? 'Pojawią się tu po zatwierdzeniu w czacie.'
      : !waiting ? 'Żadne nie czeka na Twoją decyzję.'
      : waiting + ' ' + App.ui.plural(waiting, 'czeka', 'czekają', 'czeka') + ' na Twoją decyzję.';

    var groups = [
      ['Do decyzji', reports.filter(function (r) { return r.status === 'Nowe'; })],
      ['W toku', reports.filter(function (r) { return r.status !== 'Nowe'; })]
    ];
    $('reports-groups').innerHTML = groups.filter(function (g) { return g[1].length; }).map(function (g) {
      return '<section class="tasks"><h2>' + g[0] + '</h2>' + g[1].map(taskHtml).join('') + '</section>';
    }).join('');
    $('reports-empty').hidden = !all.length || reports.length > 0;
    $('reports-empty').textContent = 'Żadne zgłoszenie nie pasuje do wyszukiwania lub filtra.';
  }

  function showDetailMessage(text, type) {
    detailMessage.textContent = text;
    detailMessage.className = 'message ' + (type || '');
    detailMessage.hidden = !text;
  }

  function renderDetail() {
    var report = App.storage.getReport(selectedId);
    if (!report) { selectedId = null; return renderReports(); }
    renderOptions(detailPriority, App.config.priorities, report.priority);
    renderOptions(detailStatus, App.config.statuses, report.status);
    $('detail-priority-ai').textContent = 'Asystent proponuje: ' + (report.priorityAi || '–');
    $('detail-title').textContent = App.report.title(report);
    $('detail-meta').textContent = ([report.projectName, report.module].filter(Boolean).join(', ') || report.file) + '\n' +
      'Klient ' + (report.clientId || '–') + ', ' + App.report.formatDate(report.createdAt) + ', rozmowa ' + App.report.formatDuration(report.durationSec);
    $('detail-preview').innerHTML = App.report.toDocument(report, 'manager');
  }

  function renderReports() {
    listView.hidden = !!selectedId;
    detailView.hidden = !selectedId;
    if (selectedId) renderDetail(); else renderList();
    App.ui.renderSidebar('admin', currentTab()); // licznik zgłoszeń w menu
  }

  function openReport(id) {
    selectedId = id;
    showDetailMessage('');
    renderReports();
    $('tab-reports').scrollTop = 0;
  }

  // Zmiana priorytetu lub statusu – od razu zapisuje plik .md na serwerze.
  function updateSelected(changes, info) {
    var saved = App.storage.getReport(selectedId);
    if (!saved) return;
    var report = Object.assign({}, saved, changes);
    if (report.fields) report.markdown = App.report.toMarkdown(report); // treści wgranej ręcznie nie zmieniamy
    var id = report.id;
    renderOptions(detailPriority, App.config.priorities, report.priority);
    renderOptions(detailStatus, App.config.statuses, report.status);
    // Kolejna zmiana dopiero po zapisie – inaczej nadpisałaby tę.
    detailView.querySelectorAll('.opt').forEach(function (b) { b.disabled = true; });
    showDetailMessage('Zapisywanie…');
    App.storage.saveReport(report)
      .then(function () { if (selectedId === id) { renderDetail(); showDetailMessage(info, 'success'); } })
      .catch(function (err) {
        if (selectedId === id) { renderDetail(); showDetailMessage('Zmiana nie została zapisana. ' + err.message, 'error'); }
      });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    // Rezerwa dla przeglądarek bez Clipboard API
    var area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    var ok = document.execCommand('copy');
    area.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }

  function downloadFile(name, content, type) {
    var url = URL.createObjectURL(new Blob([content], { type: type }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  statusFilter.innerHTML = '<option value="">Wszystkie statusy</option>' + App.config.statuses.map(function (s) {
    return '<option>' + escapeHtml(s) + '</option>';
  }).join('');
  statusFilter.addEventListener('change', renderList);
  search.addEventListener('input', renderList);

  $('reports-groups').addEventListener('click', function (e) {
    var row = e.target.closest('[data-id]');
    if (row) openReport(row.dataset.id);
  });

  $('btn-back').addEventListener('click', function () { selectedId = null; renderReports(); });

  // Po zapisie przyciski są rysowane od nowa – przywracamy fokus dla obsługi klawiaturą.
  function onOption(box, save) {
    box.addEventListener('click', function (e) {
      var option = e.target.closest('[data-value]');
      if (!option || option.getAttribute('aria-pressed') === 'true') return;
      save(option.dataset.value);
      var selected = box.querySelector('[aria-pressed="true"]');
      if (selected) selected.focus();
    });
  }
  onOption(detailPriority, function (v) { updateSelected({ priority: v }, 'Priorytet zmieniony na: ' + v + '.'); });
  onOption(detailStatus, function (v) { updateSelected({ status: v }, 'Status zmieniony na: ' + v + '.'); });

  $('btn-detail-download').addEventListener('click', function () {
    var report = App.storage.getReport(selectedId);
    if (report) App.report.download(report);
  });

  $('btn-detail-copy').addEventListener('click', function () {
    var report = App.storage.getReport(selectedId);
    if (!report) return;
    copyText(report.markdown)
      .then(function () { showDetailMessage('Raport skopiowany do schowka.', 'success'); })
      .catch(function () { showDetailMessage('Nie udało się skopiować – użyj „Pobierz .md”.', 'error'); });
  });

  $('btn-detail-delete').addEventListener('click', function () {
    var report = App.storage.getReport(selectedId);
    if (!report || !confirm('Usunąć zgłoszenie: ' + App.report.title(report) + '? Plik zostanie trwale usunięty z serwera.')) return;
    var button = this;
    button.disabled = true;
    App.storage.deleteReport(report.id)
      .then(function () { if (selectedId === report.id) selectedId = null; renderReports(); })
      .catch(function (err) { showDetailMessage('Nie udało się usunąć zgłoszenia. ' + err.message, 'error'); })
      .finally(function () { button.disabled = false; });
  });

  $('btn-export').addEventListener('click', function () {
    var count = App.storage.getReports().length;
    if (!count) { alert('Brak zgłoszeń do eksportu.'); return; }
    downloadFile('zgloszenia-' + new Date().toISOString().slice(0, 10) + '.json', App.storage.exportReports(), 'application/json');
  });

  $('btn-import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function () {
    var file = this.files[0];
    this.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      App.storage.importReports(reader.result)
        .then(function (count) { alert('Zaimportowano zgłoszenia: ' + count + '.'); })
        .catch(function (err) { alert('Nie udało się zaimportować pliku: ' + err.message); })
        .then(renderReports);
    };
    reader.readAsText(file, 'utf-8');
  });

  // Powrót do karty – mogły dojść nowe zgłoszenia.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refresh();
  });

  App.ui.fillIcons();
  loadSettings();
  App.gemini.isConfigured().then(function (ok) {
    keyStatus.textContent = ok ? 'Klucz jest ustawiony na serwerze.' : 'Brak klucza na serwerze albo serwer nie odpowiada.';
  });
  refresh();
  showTab();
})();
