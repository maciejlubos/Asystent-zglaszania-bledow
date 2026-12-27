// Logika czatu klienta: start (projekt i zgoda) → wywiad z AI → podsumowanie → zatwierdzony raport.
window.App = window.App || {};

(function () {
  var cfg = App.config;
  var $ = function (id) { return document.getElementById(id); };

  var el = {
    viewStart: $('view-start'), viewTalk: $('view-talk'), viewSummary: $('view-summary'),
    draftCard: $('draft-card'), draftInfo: $('draft-info'), projects: $('projects'),
    consentCheck: $('consent-check'), btnStart: $('btn-start'), startHint: $('start-hint'),
    title: $('chat-title'), counter: $('question-counter'), dots: $('question-dots'),
    messages: $('messages'), list: $('messages-list'), composer: $('composer'), input: $('message-input'), btnSend: $('btn-send'),
    summaryTitle: $('summary-title'), summarySubtitle: $('summary-subtitle'), summaryNote: $('summary-note'),
    preview: $('report-preview'), btnApprove: $('btn-approve'), btnDownload: $('btn-download'),
    btnEdit: $('btn-edit'), btnEditLabel: $('btn-edit-label'), btnNew: $('btn-new'),
    btnAttach: $('btn-attach'), fileInput: $('file-input'), attachment: $('attachment'),
    attachmentImg: $('attachment-img'), btnRemoveAttachment: $('btn-remove-attachment'),
    piiNotice: $('pii-notice')
  };

  var state;           // stan rozmowy – zapisywany jako draft w localStorage
  var busy = false;    // trwa zapytanie do AI (nie zapisujemy)
  var saving = false;  // trwa zapis zgłoszenia na serwerze (nie zapisujemy)
  var saveError = '';  // ostatni błąd zapisu zgłoszenia
  var chosenId = '';   // projekt zaznaczony na ekranie startowym (jeszcze bez rozmowy)

  // Zrzuty ekranu trzymamy tylko w pamięci (localStorage ma ok. 5 MB) – w historii zostaje znacznik hasImage.
  var pendingImage = null; // dołączony, jeszcze niewysłany
  var sendingImage = null; // wysłany z ostatnią wiadomością, czeka na odpowiedź (potrzebny przy ponowieniu)
  var MAX_IMAGE_SIDE = 1600;

  function newState(consent) {
    return {
      step: 'start',     // start | chat | summary | done
      consent: !!consent,
      projectId: '',
      messages: [],      // { role: 'user' | 'model', text, local? } – local = tylko w UI, nie idzie do AI
      fields: {},
      module: cfg.unknownModule,
      priority: '',
      pii: false,
      questionCount: 0,
      startedAt: null,
      error: '',         // ostatni błąd zapytania – pokazujemy przycisk „Spróbuj ponownie”
      reportId: ''       // id zapisanego zgłoszenia po zatwierdzeniu
    };
  }

  function save() { App.storage.saveDraft(state); }

  function getProject() {
    return App.projects.find(function (p) { return p.id === state.projectId; }) || null;
  }

  function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  // ---------- Zapytanie do AI ----------

  function buildSchema(project) {
    var fieldProps = {};
    cfg.reportFields.forEach(function (f) { fieldProps[f.key] = { type: 'STRING', description: f.label }; });
    var modules = project.modules.map(function (m) { return m.name; }).concat(cfg.unknownModule);
    return {
      type: 'OBJECT',
      properties: {
        reply: { type: 'STRING' },
        module: { type: 'STRING', format: 'enum', enum: modules },
        fields: { type: 'OBJECT', properties: fieldProps, required: Object.keys(fieldProps) },
        priority_suggestion: { type: 'STRING', format: 'enum', enum: cfg.priorities },
        pii_detected: { type: 'BOOLEAN' },
        ready_for_summary: { type: 'BOOLEAN' }
      },
      required: ['reply', 'module', 'fields', 'priority_suggestion', 'pii_detected', 'ready_for_summary']
    };
  }

  function missingRequired() {
    return cfg.reportFields.filter(function (f) { return f.required && !state.fields[f.key]; });
  }

  function buildSystem(project, maxQuestions, forceSummary) {
    var fieldList = cfg.reportFields.map(function (f) { return '- ' + f.key + ': ' + f.label; }).join('\n');
    var status = [
      'Dzisiejsza data: ' + new Date().toLocaleDateString('pl-PL') + '.',
      'Zadane pytania: ' + state.questionCount + ' z ' + maxQuestions + '.'
    ];
    if (state.step === 'summary') {
      status.push('Trwa podsumowanie. Klient może je poprawić – uwzględnij poprawkę, ustaw ready_for_summary na true i podaj podsumowanie ponownie.');
    } else if (forceSummary) {
      status.push('Osiągnięto limit pytań. NIE zadawaj kolejnych pytań: ustaw ready_for_summary na true i podaj podsumowanie.');
    } else {
      var missing = missingRequired().map(function (f) { return f.label; });
      status.push('Brakujące pola wymagane: ' + (missing.length ? missing.join(', ') : 'brak') + '.');
    }
    return cfg.systemPrompt +
      '\n\n## Pola raportu (klucze obiektu fields)\n' + fieldList +
      '\n\n## Kontekst projektu\n' + project.markdown +
      '\n\n## Stan wywiadu\n' + status.join('\n');
  }

  function requestModel() {
    var project = getProject();
    var settings = App.storage.getSettings();
    var forceSummary = state.step === 'chat' && state.questionCount >= settings.maxQuestions;
    var history = state.messages.filter(function (m) { return !m.local; });
    var last = history[history.length - 1];
    if (sendingImage && last && last.role === 'user') {
      history[history.length - 1] = Object.assign({}, last, { image: sendingImage });
    }
    var request = {
      system: buildSystem(project, settings.maxQuestions, forceSummary),
      messages: history,
      schema: buildSchema(project)
    };

    busy = true;
    state.error = '';
    saveError = '';
    var current = state; // odpowiedź na porzuconą rozmowę ignorujemy
    render();

    // Zła odpowiedź JSON – ponawiamy jeden raz.
    return App.gemini.generate(request)
      .catch(function (err) {
        if (err.code === 'bad_json') return App.gemini.generate(request);
        throw err;
      })
      .then(function (result) {
        if (state !== current) return;
        sendingImage = null;
        handleResponse(result.json, forceSummary);
      })
      .catch(function (err) {
        if (state !== current) return;
        console.warn('Błąd zapytania do AI:', err.details || err);
        state.error = err.message;
      })
      .finally(function () {
        if (state !== current) return;
        busy = false;
        save();
        // Gotowe (lub poprawione) podsumowanie pokazujemy od razu jako dokument.
        if (state.step === 'summary' && !state.error && getView() === 'rozmowa') { go('podsumowanie'); return; }
        render();
        if (getView() === 'rozmowa') el.input.focus();
      });
  }

  function handleResponse(json, forceSummary) {
    var incoming = json.fields || {};
    cfg.reportFields.forEach(function (f) {
      var value = (incoming[f.key] || '').trim();
      if (value) state.fields[f.key] = value;
    });
    if (json.module) state.module = json.module;
    if (json.priority_suggestion) state.priority = json.priority_suggestion;
    if (json.pii_detected) { state.pii = true; state.piiNotice = true; }

    if (state.step === 'chat') {
      // Limit pytań pilnuje kod: po limicie przechodzimy do podsumowania niezależnie od modelu.
      if (json.ready_for_summary || forceSummary) state.step = 'summary';
      else state.questionCount++;
    }
    // Punkty podsumowania („• ”) zawsze w osobnych liniach, nawet jeśli model zapisze je w jednej.
    var reply = (json.reply || '').replace(/\s*•\s*/g, '\n• ').trim();
    state.messages.push({ role: 'model', text: reply });
  }

  // ---------- Akcje użytkownika ----------

  function startChat() {
    if (!chosenId || !el.consentCheck.checked) return;
    var unfinished = (state.step === 'chat' || state.step === 'summary') && state.messages.length > 1;
    if (unfinished && !confirm('Rozpocząć nowe zgłoszenie? Trwająca rozmowa zostanie usunięta.')) return;

    state = newState(true);
    state.projectId = chosenId;
    busy = false;
    saveError = '';
    sendingImage = null;
    setAttachment(null);
    el.input.value = '';
    autosize();
    chosenId = '';

    state.step = 'chat';
    state.startedAt = Date.now();
    state.messages = [{
      role: 'model', local: true,
      text: 'Opisz własnymi słowami, co się stało. Jeśli masz zrzut ekranu, możesz go dołączyć ' +
            '(spinacz obok pola wiadomości albo Ctrl+V).'
    }];
    save();
    go('rozmowa');
    el.input.focus();
  }

  // Wstępne sprawdzenie po stronie przeglądarki – zanim dane trafią do AI.
  var SENSITIVE_PATTERNS = [
    { name: 'numer PESEL', re: /(^|\D)\d{11}(?!\d)/ },
    { name: 'numer karty płatniczej', re: /(^|\D)(\d[ -]?){15,18}\d(?!\d)/ },
    { name: 'hasło', re: /(hasł[oa]|password|passw?)\s*[:=]/i },
    { name: 'adres e-mail', re: /[\w.+-]+@[\w-]+\.[\w.-]+/ }
  ];

  function detectSensitive(text) {
    return SENSITIVE_PATTERNS.filter(function (p) { return p.re.test(text); }).map(function (p) { return p.name; });
  }

  function sendMessage(text) {
    text = text.trim();
    if ((!text && !pendingImage) || busy || saving) return;
    if (!text) text = 'Załączam zrzut ekranu.';

    var found = detectSensitive(text);
    if (found.length && !confirm(
      'Wiadomość wygląda, jakby zawierała: ' + found.join(', ') + '.\n\n' +
      'Te dane nie są potrzebne do zgłoszenia. Kliknij „Anuluj”, żeby je usunąć, albo „OK”, żeby wysłać mimo to.')) {
      el.input.focus();
      return;
    }

    state.messages.push({ role: 'user', text: text, hasImage: !!pendingImage });
    sendingImage = pendingImage;
    setAttachment(null);
    state.piiNotice = false;
    el.input.value = '';
    autosize();
    save();
    requestModel();
  }

  // ---------- Zrzuty ekranu ----------

  // Wczytuje obraz i zmniejsza go do max 1600 px (JPEG), żeby zapytanie było lekkie.
  function readImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error('Obsługiwane są obrazy PNG, JPG i WebP.'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error('Plik jest za duży (maks. 15 MB).'));
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Nie udało się wczytać pliku.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Nie udało się odczytać obrazu.')); };
        img.onload = function () {
          var scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolve({ mimeType: 'image/jpeg', data: dataUrl.split(',')[1], preview: dataUrl });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function setAttachment(image) {
    pendingImage = image ? { mimeType: image.mimeType, data: image.data } : null;
    el.attachment.hidden = !image;
    el.attachmentImg.src = image ? image.preview : '';
  }

  function attachFile(file) {
    if (busy || !(state.step === 'chat' || state.step === 'summary')) return;
    readImage(file)
      .then(function (image) { setAttachment(image); el.input.focus(); })
      .catch(function (err) { alert(err.message); });
  }

  function autosize() {
    el.input.style.height = '';
    if (el.input.value) el.input.style.height = Math.min(el.input.scrollHeight, 140) + 'px';
  }

  // Zatwierdzenie podsumowania: plik .md trafia na serwer i dopiero wtedy zgłoszenie jest zapisane.
  function approve() {
    if (state.step !== 'summary' || busy || saving) return;
    var current = state;
    var project = getProject();
    if (!state.reportId) state.reportId = App.storage.newReportId(); // przy ponowieniu ten sam plik
    var finishedAt = Date.now();
    var report;
    saving = true;
    saveError = '';
    save();
    render();

    // Świeża lista jest potrzebna do nadania kolejnego numeru klienta.
    App.storage.loadReports()
      .then(function () {
        var existing = App.storage.getReport(current.reportId); // zapisane, ale odpowiedź serwera nie dotarła
        report = App.report.build({
          state: current,
          project: project,
          clientId: existing ? existing.clientId : App.report.nextClientId(),
          finishedAt: finishedAt
        });
        report.id = current.reportId;
        return App.storage.saveReport(report);
      })
      .then(function () {
        if (state !== current) return;
        state.step = 'done';
        state.messages.push({
          role: 'model', local: true,
          text: 'Dziękuję! Zgłoszenie zostało zapisane i trafi do kierownika projektu.' +
                (report.complete ? '' : ' Może się z Tobą skontaktować, bo części informacji zabrakło.')
        });
        save();
      })
      .catch(function (err) {
        console.warn('Zapis zgłoszenia:', err);
        if (state === current) saveError = err.message;
      })
      .finally(function () {
        saving = false;
        render();
        if (state === current && state.step === 'done') el.viewSummary.scrollTop = 0;
      });
  }

  function downloadReport() {
    var report = state.reportId && App.storage.getReport(state.reportId);
    if (report) App.report.download(report);
  }

  // ---------- Widoki ----------
  // Widok wynika z adresu: #start, #rozmowa, #podsumowanie – działa więc też przycisk „Wstecz”.

  function inChat() { return state.step === 'chat' || state.step === 'summary' || state.step === 'done'; }

  function getView() {
    if (!inChat() || !getProject()) return 'start';
    var hash = location.hash.slice(1);
    if (hash === 'start' || hash === 'rozmowa' || hash === 'podsumowanie') return hash;
    return state.step === 'chat' ? 'rozmowa' : 'podsumowanie';
  }

  function go(view) {
    if (location.hash.slice(1) !== view) location.hash = view;
    render();
  }

  // ---------- Renderowanie ----------

  function renderStart() {
    el.projects.innerHTML = App.projects.map(function (p) {
      return '<button type="button" class="project" data-id="' + escapeHtml(p.id) + '" aria-pressed="' + (p.id === chosenId) + '">' +
        '<strong>' + App.ui.icon(p.id) + escapeHtml(p.name) + '</strong><span>' + escapeHtml(p.type || '') + '</span></button>';
    }).join('');

    var project = getProject();
    var unfinished = project && (state.step === 'chat' || state.step === 'summary');
    el.draftCard.hidden = !unfinished;
    if (unfinished) {
      el.draftInfo.textContent = project.name + ', ' +
        (state.step === 'summary' ? 'czeka na zatwierdzenie' : counterText().toLowerCase());
    }
    updateStartButton();
  }

  function updateStartButton() {
    el.btnStart.disabled = !chosenId || !el.consentCheck.checked;
    el.startHint.textContent = !chosenId ? 'Wybierz projekt, żeby rozpocząć.'
      : !el.consentCheck.checked ? 'Zaznacz zgodę, żeby rozpocząć.' : '';
  }

  function counterText() {
    if (state.step === 'done') return 'Zgłoszenie zapisane';
    if (state.step === 'summary') return 'Podsumowanie';
    if (!state.questionCount) return 'Opis problemu';
    return 'Pytanie ' + state.questionCount + ' z najwyżej ' + App.storage.getSettings().maxQuestions;
  }

  function knownHtml() {
    var f = state.fields;
    var facts = [
      ['Moduł', state.module === cfg.unknownModule ? '' : state.module],
      ['Kroki', f.kroki],
      ['Co się dzieje', f.faktyczne || f.opis],
      ['Oczekiwanie', f.oczekiwane],
      ['Urządzenie i przeglądarka', f.srodowisko],
      ['Od kiedy', f.od_kiedy]
    ];
    if (!facts.some(function (x) { return x[1]; })) return '';
    return '<section class="known"><header><h2>Co już wiemy</h2><a class="link" href="#podsumowanie">Zobacz całe zgłoszenie</a></header><dl class="facts">' +
      facts.map(function (x) {
        return '<div><dt>' + x[0] + '</dt><dd' + (x[1] ? '>' + escapeHtml(x[1]) : ' class="no">Jeszcze nie wiemy') + '</dd></div>';
      }).join('') + '</dl></section>';
  }

  function renderMessages() {
    var waiting = state.step === 'chat' && !busy && !state.error; // czekamy na odpowiedź klienta
    var last = state.messages.length - 1;
    var lastUser = -1;
    state.messages.forEach(function (m, i) { if (m.role === 'user') lastUser = i; });

    var html = state.messages.map(function (m, i) {
      if (m.role === 'user') {
        return '<div class="me">' + escapeHtml(m.text) +
          (m.hasImage ? '<div class="shot">' + App.ui.icon('file') + 'Zrzut ekranu</div>' : '') + '</div>' +
          (i === lastUser && state.step === 'chat' ? knownHtml() : '');
      }
      // Bieżące pytanie jest większe; długich odpowiedzi nie powiększamy.
      var now = waiting && i === last && !m.local && m.text.length <= 220;
      return '<p class="bot' + (now ? ' now' : '') + '">' + escapeHtml(m.text) + '</p>';
    }).join('');

    if (busy) html += '<p class="bot typing">Asystent pisze</p>';
    if (state.error && !busy) {
      html += '<div class="failed" role="alert">' + escapeHtml(state.error) +
              '<button class="btn ghost" id="btn-retry">Spróbuj ponownie</button></div>';
    }
    if (waiting && state.questionCount > 0) html += '<button type="button" class="chip" id="btn-dont-know">Nie wiem</button>';
    if (state.step === 'summary' && !busy && !state.error) {
      html += '<p class="hint">Napisz, co poprawić, albo <a class="link" href="#podsumowanie">wróć do podsumowania</a>.</p>';
    }
    if (state.step === 'done') html += '<p><a class="link" href="#podsumowanie">Zobacz zapisane zgłoszenie</a></p>';

    el.list.innerHTML = html;
    el.messages.scrollTop = el.messages.scrollHeight;
  }

  function renderTalk() {
    var max = App.storage.getSettings().maxQuestions;
    el.title.textContent = getProject().name;
    el.counter.textContent = counterText();
    var filled = state.step === 'chat' ? state.questionCount : max;
    var dots = '';
    for (var i = 0; i < max; i++) dots += '<i' + (i < filled ? ' class="d"' : '') + '></i>';
    el.dots.innerHTML = dots;

    var canWrite = state.step !== 'done' && !busy && !saving && !state.error;
    el.input.disabled = !canWrite;
    el.btnSend.disabled = !canWrite;
    el.btnAttach.disabled = !canWrite;
    el.composer.hidden = state.step === 'done';
    el.piiNotice.hidden = !(state.piiNotice && state.step !== 'done');
    if (state.step === 'done') setAttachment(null);
    renderMessages();
  }

  // Dokument zgłoszenia: w trakcie rozmowy budowany na bieżąco, po zatwierdzeniu – zapisany.
  function renderSummary() {
    var done = state.step === 'done';
    var ready = state.step === 'summary';
    var report = done
      ? App.storage.getReport(state.reportId)
      : App.report.build({ state: state, project: getProject(), clientId: App.report.nextClientId() });

    el.summaryTitle.textContent = done ? 'Dziękujemy!' : ready ? 'Prawie gotowe.' : 'Tyle już wiemy.';
    el.summarySubtitle.textContent = done ? 'Zgłoszenie jest zapisane.' : ready ? 'Czy wszystko się zgadza?' : 'Zgłoszenie jeszcze powstaje.';
    el.preview.innerHTML = report ? App.report.toDocument(report, 'client') : '<p>' + (App.storage.reportsLoaded() ? 'Nie znaleziono zapisanego zgłoszenia. Mogło zostać usunięte w panelu.' : 'Wczytywanie zgłoszenia…') + '</p>';

    var note = '';
    if (done && report) note = 'Zgłoszenie trafi do kierownika projektu.' + (report.complete ? '' : ' Może się z Tobą skontaktować, bo części informacji zabrakło.');
    else if (ready && state.error) note = 'Ostatnia poprawka nie dotarła do asystenta. Wróć do rozmowy i spróbuj ponownie.';
    else if (ready && busy) note = 'Asystent wprowadza poprawkę…';
    else if (ready && saving) note = 'Zapisywanie zgłoszenia…';
    else if (ready && saveError) note = 'Zgłoszenie nie zostało zapisane. ' + saveError + ' Kliknij „Zatwierdź zgłoszenie”, aby spróbować ponownie.';
    el.summaryNote.textContent = note;
    el.summaryNote.className = 'message' + (done ? ' success' : state.error || saveError ? ' error' : '');
    el.summaryNote.hidden = !note;

    el.btnApprove.hidden = !ready;
    el.btnApprove.disabled = busy || saving || !!state.error;
    el.btnDownload.hidden = !(done && report);
    el.btnEdit.hidden = done;
    el.btnEditLabel.textContent = ready ? 'Popraw coś' : 'Wróć do rozmowy';
    el.btnNew.hidden = !done;
  }

  function render() {
    var view = getView();
    el.viewStart.hidden = view !== 'start';
    el.viewTalk.hidden = view !== 'rozmowa';
    el.viewSummary.hidden = view !== 'podsumowanie';
    App.ui.renderSidebar('chat', view === 'start' ? 'start' : 'talk');

    if (view === 'start') renderStart();
    else if (view === 'rozmowa') renderTalk();
    else renderSummary();
  }

  // ---------- Start ----------

  function init() {
    App.ui.fillIcons();
    if (!Array.isArray(App.projects) || App.projects.length === 0) {
      App.projects = [];
      el.projects.insertAdjacentHTML('beforebegin', '<p class="notice" style="margin-top:30px">Brak danych projektów – uruchom tools/build-projects.ps1</p>');
    }

    el.projects.addEventListener('click', function (e) {
      var card = e.target.closest('[data-id]');
      if (!card) return;
      chosenId = card.dataset.id;
      el.projects.querySelectorAll('[data-id]').forEach(function (c) { c.setAttribute('aria-pressed', c === card); });
      updateStartButton();
    });
    el.consentCheck.addEventListener('change', updateStartButton);
    el.btnStart.addEventListener('click', startChat);
    el.btnApprove.addEventListener('click', approve);
    el.btnDownload.addEventListener('click', downloadReport);
    el.list.addEventListener('click', function (e) {
      if (e.target.id === 'btn-retry') requestModel();
      if (e.target.id === 'btn-dont-know') sendMessage('Nie wiem');
    });
    window.addEventListener('hashchange', function () {
      render();
      if (getView() !== 'rozmowa') document.querySelector('.screen:not([hidden])').scrollTop = 0;
    });
    el.composer.addEventListener('submit', function (e) { e.preventDefault(); sendMessage(el.input.value); });
    el.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(el.input.value); }
    });
    el.input.addEventListener('input', autosize);

    // Zrzut ekranu: przycisk, wklejanie (Ctrl+V) i przeciągnięcie pliku na czat.
    el.btnAttach.addEventListener('click', function () { el.fileInput.click(); });
    el.fileInput.addEventListener('change', function () {
      attachFile(this.files[0]);
      this.value = '';
    });
    el.btnRemoveAttachment.addEventListener('click', function () { setAttachment(null); });
    el.input.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image/') === 0) { e.preventDefault(); attachFile(items[i].getAsFile()); return; }
      }
    });
    el.viewTalk.addEventListener('dragover', function (e) { e.preventDefault(); el.messages.classList.add('dragging'); });
    el.viewTalk.addEventListener('dragleave', function () { el.messages.classList.remove('dragging'); });
    el.viewTalk.addEventListener('drop', function (e) {
      e.preventDefault();
      el.messages.classList.remove('dragging');
      if (e.dataTransfer.files[0]) attachFile(e.dataTransfer.files[0]);
    });

    // Przywrócenie trwającej rozmowy po odświeżeniu strony.
    state = App.storage.getDraft() || newState(false);
    if (state.projectId && !getProject()) state = newState(state.consent); // projekt usunięty z listy
    el.consentCheck.checked = !!state.consent;
    render();
    App.storage.loadReports().then(render).catch(function (err) { console.warn('Lista zgłoszeń:', err); });
  }

  init();
})();
