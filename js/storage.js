// Cały odczyt i zapis danych aplikacji. W wersji produkcyjnej wystarczy
// podmienić ten plik na wywołania backendu – reszta kodu się nie zmienia.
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

  // --- Zgłoszenia ---
  function getReports() {
    return read(KEYS.reports, []);
  }

  function getReport(id) {
    return getReports().find(function (r) { return r.id === id; }) || null;
  }

  function saveReport(report) {
    var reports = getReports();
    if (!report.id) report.id = 'zgl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    var index = reports.findIndex(function (r) { return r.id === report.id; });
    if (index >= 0) reports[index] = report; else reports.unshift(report);
    write(KEYS.reports, reports);
    return report;
  }

  function updateReport(id, changes) {
    var report = getReport(id);
    if (!report) return null;
    return saveReport(Object.assign(report, changes));
  }

  function deleteReport(id) {
    write(KEYS.reports, getReports().filter(function (r) { return r.id !== id; }));
  }

  // --- Trwająca rozmowa ---
  function getDraft() { return read(KEYS.draft, null); }
  function saveDraft(draft) { write(KEYS.draft, draft); }
  function clearDraft() { localStorage.removeItem(KEYS.draft); }

  // --- Eksport / import (przenoszenie zgłoszeń między komputerami) ---
  function exportReports() {
    return JSON.stringify(getReports(), null, 2);
  }

  // Dokleja zgłoszenia z pliku; istniejące o tym samym id są nadpisywane. Zwraca liczbę zaimportowanych.
  function importReports(json) {
    var incoming;
    try { incoming = JSON.parse(json); } catch (e) { throw new Error('Plik nie jest poprawnym plikiem JSON.'); }
    if (!Array.isArray(incoming)) throw new Error('Plik nie zawiera listy zgłoszeń.');
    var valid = incoming.filter(function (r) {
      return r && typeof r === 'object' && r.id && typeof r.markdown === 'string' && r.projectName;
    });
    if (!valid.length) throw new Error('W pliku nie ma poprawnych zgłoszeń.');
    valid.forEach(saveReport);
    return valid.length;
  }

  function clearAll() {
    Object.keys(KEYS).forEach(function (k) { localStorage.removeItem(KEYS[k]); });
  }

  return {
    getSettings: getSettings, saveSettings: saveSettings,
    getReports: getReports, getReport: getReport, saveReport: saveReport,
    updateReport: updateReport, deleteReport: deleteReport,
    getDraft: getDraft, saveDraft: saveDraft, clearDraft: clearDraft,
    exportReports: exportReports, importReports: importReports, clearAll: clearAll
  };
})();
