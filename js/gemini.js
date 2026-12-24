// Komunikacja z Google Gemini (klucz z Google AI Studio).
// App.gemini.generate() – jedno zapytanie do modelu; App.gemini.testConnection() – test z panelu.
window.App = window.App || {};

App.gemini = (function () {
  var API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var TIMEOUT_MS = 30000;
  var RETRIES = 2; // dodatkowe próby przy przeciążeniu serwera (po 2 s i 4 s)

  function GeminiError(message, code, details) {
    var err = new Error(message);
    err.name = 'GeminiError';
    err.code = code;
    err.details = details || ''; // techniczny opis błędu od Google (do panelu i konsoli)
    return err;
  }

  // Zamienia odpowiedź błędu API na komunikat zrozumiały dla użytkownika.
  function toFriendlyError(status, body, model) {
    var apiMessage = (body && body.error && body.error.message) || '';
    var apiStatus = (body && body.error && body.error.status) || '';
    console.warn('Gemini API – HTTP ' + status, apiStatus, apiMessage);
    var err = mapError(status, apiMessage, model);
    err.details = 'HTTP ' + status + (apiStatus ? ' ' + apiStatus : '') + (apiMessage ? ': ' + apiMessage : '');
    return err;
  }

  function mapError(status, apiMessage, model) {
    if (status === 400 && /api key/i.test(apiMessage)) return GeminiError('Klucz API jest nieprawidłowy. Sprawdź go w panelu → Ustawienia.', 'invalid_key');
    if (status === 401 || status === 403) return GeminiError('Klucz API jest nieprawidłowy albo nie ma dostępu do Gemini.', 'invalid_key');
    if (status === 404) return GeminiError('Nie ma modelu „' + model + '”. Sprawdź nazwę modelu w panelu → Ustawienia.', 'model_not_found');
    if (status === 429) return GeminiError('Przekroczono limit zapytań do AI. Spróbuj ponownie za chwilę.', 'rate_limit');
    if (status === 503) return GeminiError('Model „' + model + '” jest chwilowo przeciążony. Spróbuj ponownie za chwilę albo wybierz inny model w panelu → Ustawienia.', 'server');
    if (status >= 500) return GeminiError('Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.', 'server');
    return GeminiError('Błąd zapytania do AI (' + status + '): ' + apiMessage, 'other');
  }

  // Zamienia wiadomości aplikacji na format Gemini.
  // message: { role: 'user' | 'model', text: '...', image?: { mimeType, data (base64) } }
  function toContents(messages) {
    return messages.map(function (m) {
      var parts = [];
      if (m.image) parts.push({ inlineData: { mimeType: m.image.mimeType, data: m.image.data } });
      if (m.text) parts.push({ text: m.text });
      return { role: m.role === 'model' ? 'model' : 'user', parts: parts };
    });
  }

  /**
   * Wysyła zapytanie do Gemini.
   * options.system   – instrukcja systemowa (tekst)
   * options.messages – historia rozmowy
   * options.schema   – opcjonalny schemat JSON; wtedy wynik ma pole json
   * options.apiKey / options.model – opcjonalnie zamiast zapisanych ustawień
   * Zwraca { text, json }.
   */
  function generate(options) {
    var settings = App.storage.getSettings();
    var apiKey = (options.apiKey || settings.apiKey || '').trim();
    var model = (options.model || settings.model || '').trim();

    if (!apiKey) return Promise.reject(GeminiError('Brak klucza API. Wpisz go w panelu → Ustawienia.', 'no_key'));
    if (!model) return Promise.reject(GeminiError('Brak nazwy modelu. Uzupełnij ją w panelu → Ustawienia.', 'no_model'));

    var body = { contents: toContents(options.messages || []) };
    if (options.system) body.systemInstruction = { parts: [{ text: options.system }] };
    if (options.schema) {
      body.generationConfig = { responseMimeType: 'application/json', responseSchema: options.schema };
    }

    // Przeciążenie serwera (HTTP 5xx) jest zwykle chwilowe – ponawiamy automatycznie.
    function attempt(retriesLeft, delayMs) {
      return requestOnce(apiKey, model, body, options).catch(function (err) {
        if (err.code !== 'server' || retriesLeft === 0) throw err;
        console.warn('Gemini: ponawiam za ' + delayMs + ' ms (pozostało prób: ' + retriesLeft + ')');
        return new Promise(function (resolve) { setTimeout(resolve, delayMs); })
          .then(function () { return attempt(retriesLeft - 1, delayMs * 2); });
      });
    }
    return attempt(RETRIES, 2000);
  }

  function requestOnce(apiKey, model, body, options) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

    return fetch(API_URL + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: controller.signal
    })
      .catch(function (err) {
        if (err.name === 'AbortError') throw GeminiError('AI nie odpowiedziało w ciągu 30 sekund. Spróbuj ponownie.', 'timeout');
        throw GeminiError('Brak połączenia z internetem albo usługa AI jest niedostępna.', 'network');
      })
      .then(function (response) {
        return response.json().catch(function () { return null; }).then(function (data) {
          if (!response.ok) throw toFriendlyError(response.status, data, model);
          return data;
        });
      })
      .then(function (data) {
        if (data.promptFeedback && data.promptFeedback.blockReason) {
          throw GeminiError('AI odrzuciło wiadomość (filtr bezpieczeństwa). Spróbuj opisać problem inaczej.', 'blocked');
        }
        var candidate = data.candidates && data.candidates[0];
        var parts = (candidate && candidate.content && candidate.content.parts) || [];
        var text = parts.map(function (p) { return p.text || ''; }).join('').trim();
        if (!text) throw GeminiError('AI zwróciło pustą odpowiedź. Spróbuj ponownie.', 'empty');

        var result = { text: text, json: null };
        if (options.schema) {
          try { result.json = JSON.parse(text); }
          catch (e) { throw GeminiError('AI zwróciło odpowiedź w złym formacie.', 'bad_json'); }
        }
        return result;
      })
      .finally(function () { clearTimeout(timer); });
  }

  // Krótkie zapytanie testowe z panelu. Może użyć klucza wpisanego, ale jeszcze niezapisanego.
  function testConnection(apiKey, model) {
    return generate({
      apiKey: apiKey,
      model: model,
      messages: [{ role: 'user', text: 'Odpowiedz jednym słowem: OK' }]
    });
  }

  return { generate: generate, testConnection: testConnection };
})();
