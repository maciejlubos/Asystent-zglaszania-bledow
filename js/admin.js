// Logika panelu kierownika projektu: zgłoszenia (lista, szczegóły, eksport/import) i ustawienia.
window.App = window.App || {};

(function () {
  var form = document.getElementById('settings-form');
  var keyInput = document.getElementById('api-key');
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
    if (link) { selectedId = null; renderReports(); }
  });

  // --- Ustawienia ---
  function maskKey(key) {
    return key.length <= 8 ? '••••' : key.slice(0, 4) + '…' + key.slice(-4);
  }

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

  // Pole klucza zawsze zostaje puste – zapisany klucz pokazujemy tylko jako maskę.
  function loadSettings() {
    var s = App.storage.getSettings();
    fillModelSelect(s.model);
    keyInput.value = '';
    keyStatus.textContent = s.apiKey ? 'Zapisany klucz: ' + maskKey(s.apiKey) + ' (wpisz nowy, aby go zmienić)' : 'Brak zapisanego klucza.';
    modelInput.value = s.model;
    maxInput.value = s.maxQuestions;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var max = parseInt(maxInput.value, 10);
    if (!modelInput.value.trim()) { showMessage('Podaj nazwę modelu.', 'error'); return; }
    if (isNaN(max) || max < 3 || max > 15) { showMessage('Limit pytań musi być liczbą od 3 do 15.', 'error'); return; }

    var changes = { model: modelInput.value.trim(), maxQuestions: max };
    var newKey = keyInput.value.trim();
    if (newKey) changes.apiKey = newKey; // puste pole = zostaw dotychczasowy klucz

    App.storage.saveSettings(changes);
    loadSettings();
    showMessage('Ustawienia zapisane.', 'success');
    App.ui.renderSidebar('admin', 'settings');
  });

  document.getElementById('btn-clear-key').addEventListener('click', function () {
    if (!App.storage.getSettings().apiKey) { showMessage('Brak zapisanego klucza.', ''); return; }
    if (!confirm('Usunąć zapisany klucz API z tej przeglądarki?')) return;
    App.storage.saveSettings({ apiKey: '' });
    loadSettings();
    showMessage('Klucz usunięty.', 'success');
    App.ui.renderSidebar('admin', 'settings');
  });

  // Test używa klucza wpisanego w polu (jeśli jest), w przeciwnym razie zapisanego.
  testButton.addEventListener('click', function () {
    var model = modelInput.value.trim();
    testButton.disabled = true;
    showMessage('Łączenie z AI…', '');
    App.gemini.testConnection(keyInput.value.trim() || undefined, model || undefined)
      .then(function () {
        showMessage('✅ Połączenie działa (model: ' + (model || App.storage.getSettings().model) + ').', 'success');
      })
      .catch(function (err) {
        showMessage('❌ ' + err.message + (err.details ? '\nSzczegóły: ' + err.details : ''), 'error');
      })
      .finally(function () { testButton.disabled = false; });
  });

  document.getElementById('btn-clear-reports').addEventListener('click', function () {
    var count = App.storage.getReports().length;
    if (!confirm('Usunąć wszystkie zgłoszenia (' + count + ') i trwającą rozmowę z tej przeglądarki? Tego nie da się cofnąć.')) return;
    App.storage.getReports().forEach(function (r) { App.storage.deleteReport(r.id); });
    App.storage.clearDraft();
    selectedId = null;
    renderReports();
    showMessage('Usunięto zgłoszenia: ' + count + '.', 'success');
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
    return '<button type="button" class="task" data-id="' + escapeHtml(r.id) + '">' +
      '<i class="dot ' + (priorityClass[r.priority] || '') + '"></i>' +
      '<span><strong>' + escapeHtml(App.report.title(r)) + '</strong><small>' +
        escapeHtml([r.projectName, r.module, r.clientId, App.report.formatDate(r.createdAt)].filter(Boolean).join(' · ')) + '</small></span>' +
      '<span class="pills">' + pill(r.priority, priorityClass[r.priority]) + pill(r.status, statusClass[r.status]) + '</span></button>';
  }

  function renderList() {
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
    $('detail-meta').textContent = [report.projectName, report.module].filter(Boolean).join(', ') + '\n' +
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

  // Zmiana priorytetu lub statusu – zapis od razu, raport .md generowany na nowo.
  function updateSelected(changes, info) {
    var report = App.storage.getReport(selectedId);
    if (!report) return;
    Object.assign(report, changes);
    report.markdown = App.report.toMarkdown(report);
    App.storage.saveReport(report);
    renderDetail();
    showDetailMessage(info, 'success');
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
    if (!report || !confirm('Usunąć zgłoszenie ' + report.clientId + ' (' + report.projectName + ')? Tego nie da się cofnąć.')) return;
    App.storage.deleteReport(selectedId);
    selectedId = null;
    renderReports();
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
      try {
        var count = App.storage.importReports(reader.result);
        renderReports();
        alert('Zaimportowano zgłoszenia: ' + count + '.');
      } catch (err) {
        alert('Nie udało się zaimportować pliku: ' + err.message);
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  // Zgłoszenie zatwierdzone w czacie w innej karcie – odśwież listę.
  window.addEventListener('storage', function (e) {
    if (e.key === null || e.key.indexOf('zgl_') === 0) renderReports();
  });

  App.ui.fillIcons();
  loadSettings();
  renderReports();
  showTab();
})();
