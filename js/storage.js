// Cały odczyt i zapis danych aplikacji: zgłoszenia są w plikach .md na serwerze,
// a ustawienia i trwająca rozmowa w przeglądarce (localStorage).
window.App = window.App || {};

App.storage = (function () {
  var KEYS = { settings: 'zgl_settings', reports: 'zgl_reports', draft: 'zgl_draft' };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      console.warn('Nie udało się odczytać ' + key, e);
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // Starsze wersje trzymały tu klucz API – usuwamy go z przeglądarki.
  var saved = read(KEYS.settings, null);
  if (saved && 'apiKey' in saved) {
    delete saved.apiKey;
    write(KEYS.settings, saved);
  }

  // --- Ustawienia ---
  function getSettings() {
    return Object.assign({}, App.config.defaults, read(KEYS.settings, {}));
  }

  function saveSettings(changes) {
    write(KEYS.settings, Object.assign(read(KEYS.settings, {}), changes));
  }

  // --- Zgłoszenia (pliki .md na serwerze) ---
  var reports = [];    // ostatnio pobrana lista
  var loaded = false;

  // Operacje idą po kolei, żeby starszy zapis lub odczyt nie nadpisał nowszego.
  var queue = Promise.resolve();
  function enqueue(task) {
    var result = queue.then(task);
    queue = result.catch(function () {});
    return result;
  }

  function api(method, name, body) {
    return fetch('api/reports' + (name ? '/' + name : ''), {
      method: method, body: body, signal: AbortSignal.timeout(15000),
      headers: body ? { 'Content-Type': 'text/markdown; charset=utf-8' } : {}
    }).catch(function () {
      throw new Error('Brak połączenia z serwerem.');
    }).then(function (response) {
      if (response.status === 401) {
        location.href = 'login';
        throw new Error('Sesja wygasła. Zaloguj się ponownie.');
      }
      return response.json().catch(function () { return null; }).then(function (data) {
        if (!response.ok || !data) throw new Error('Wystąpił błąd serwera.');
        return data;
      });
    });
  }

  function getReports() { return reports; }
  function reportsLoaded() { return loaded; }

  function getReport(id) {
    return reports.find(function (r) { return r.id === id; }) || null;
  }

  function newReportId() {
    return 'zgl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function fetchReports() {
    return api('GET').then(function (data) {
      var ids = {};
      reports = data.reports.map(function (file) {
        var report = App.report.fromFile(file);
        if (ids[report.id]) report.id = report.file; // skopiowany plik z tym samym id
        ids[report.id] = true;
        return report;
      });
      loaded = true;
    });
  }

  function putReport(report) {
    if (!report.id) report.id = newReportId();
    var existing = getReport(report.id);
    report.file = existing ? existing.file : App.report.serverFileName(report);
    return api('PUT', report.file, App.report.toFile(report)).then(function () {
      var index = reports.findIndex(function (r) { return r.id === report.id; });
      if (index >= 0) reports[index] = report; else reports.unshift(report);
      return report;
    });
  }

  // Starsze wersje trzymały zgłoszenia w przeglądarce – przenosimy je na serwer, każde usuwając dopiero po zapisie.
  function migrateLocal() {
    var old = read(KEYS.reports, null);
    if (!Array.isArray(old) || !old.length) return Promise.resolve();
    var report = old[0];
    var valid = isReport(report);
    return (valid && !getReport(report.id) ? putReport(Object.assign({}, report)) : Promise.resolve()).then(function () {
      if (!valid) console.warn('Pominięto niepoprawne zgłoszenie z przeglądarki', report);
      write(KEYS.reports, old.slice(1));
      return migrateLocal();
    });
  }

  function loadReports() {
    return enqueue(function () {
      return fetchReports().then(function () {
        return migrateLocal().catch(function (err) { console.warn('Nie przeniesiono starszych zgłoszeń:', err); });
      });
    });
  }

  // Kopia chroni przed zmianą obiektu, zanim zapis się powiedzie.
  function saveReport(report) {
    var copy = Object.assign({}, report);
    return enqueue(function () { return putReport(copy); });
  }

  function deleteReport(id) {
    return enqueue(function () {
      var report = getReport(id);
      if (!report) return;
      return api('DELETE', report.file).then(function () {
        reports = reports.filter(function (r) { return r.id !== id; });
      });
    });
  }

  // --- Trwająca rozmowa ---
  function getDraft() { return read(KEYS.draft, null); }
  function saveDraft(draft) { write(KEYS.draft, draft); }
  function clearDraft() { localStorage.removeItem(KEYS.draft); }

  // --- Eksport / import (kopia zapasowa zgłoszeń) ---
  function exportReports() {
    return JSON.stringify(getReports(), null, 2);
  }

  function isReport(r) {
    return !!(r && typeof r === 'object' && typeof r.id === 'string' && r.id && typeof r.markdown === 'string' &&
      r.projectId && r.projectName && typeof r.createdAt === 'string');
  }

  // Zapisuje na serwerze zgłoszenia z pliku JSON; istniejące o tym samym id są nadpisywane. Zwraca liczbę zaimportowanych.
  function importReports(json) {
    var incoming;
    try { incoming = JSON.parse(json); } catch (e) { return Promise.reject(new Error('Plik nie jest poprawnym plikiem JSON.')); }
    if (!Array.isArray(incoming)) return Promise.reject(new Error('Plik nie zawiera listy zgłoszeń.'));
    var valid = incoming.filter(isReport);
    if (!valid.length) return Promise.reject(new Error('W pliku nie ma poprawnych zgłoszeń.'));
    return Promise.all(valid.map(saveReport)).then(function () { return valid.length; });
  }

  return {
    getSettings: getSettings, saveSettings: saveSettings,
    loadReports: loadReports, reportsLoaded: reportsLoaded, getReports: getReports, getReport: getReport,
    newReportId: newReportId, saveReport: saveReport, deleteReport: deleteReport,
    getDraft: getDraft, saveDraft: saveDraft, clearDraft: clearDraft,
    exportReports: exportReports, importReports: importReports
  };
})();
