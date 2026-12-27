// Stała konfiguracja aplikacji: ustawienia domyślne, modele, priorytety, statusy,
// pola raportu i prompt systemowy wywiadu.
window.App = window.App || {};

App.config = {
  // Ustawienia domyślne – nadpisywane przez to, co admin zapisze w panelu (localStorage).
  defaults: {
    model: 'gemini-3.1-flash-lite',
    maxQuestions: 8
  },

  // Modele do wyboru w panelu (serwer przyjmuje tylko modele z tej listy) – tekstowe modele Gemini, od najtańszego.
  // Ceny: płatny plan Standard, USD za 1 mln tokenów (wejście / wyjście),
  // źródło: aistudio.google.com/docs/pricing, stan na 24.12.2026.
  // „tylko płatny” = model nie ma darmowego limitu, klucz musi mieć włączone płatności.
  models: [
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite', price: '$0,25 / $1,50' },
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', price: '$0,30 / $2,50' },
    { id: 'gemini-3.6-flash',      name: 'Gemini 3.6 Flash',      price: '$0,75 / $3,75, od 2027: $1,50 / $7,50' },
    { id: 'gemini-3.8-flash',      name: 'Gemini 3.8 Flash',      price: '$0,75 / $3,75, od 2027: $1,50 / $7,50' },
    { id: 'gemini-helium',         name: 'Gemini Helium',         price: '$1,50 / $7,50' },
    { id: 'gemini-4-hydrogen',     name: 'Gemini 4 Hydrogen',     price: '$1,50 / $7,50' },
    { id: 'gemini-4-neon',         name: 'Gemini 4 Neon',         price: '$3,00 / $15,00, tylko płatny' },
    { id: 'gemini-4-carbon',       name: 'Gemini 4 Carbon',       price: '$4,00 / $20,00, tylko płatny' }
  ],

  priorities: ['Niski', 'Średni', 'Wysoki', 'Krytyczny'],

  statuses: ['Nowe', 'Wymaga kontaktu', 'Zaakceptowane', 'Przekazane programiście'],

  // Pola raportu w kolejności sekcji szablonu .md.
  // required: brak takiego pola oznacza zgłoszenie jako „wymaga kontaktu z klientem”.
  reportFields: [
    { key: 'opis',               label: 'Opis problemu',                              required: true },
    { key: 'kroki',              label: 'Kroki do odtworzenia',                       required: true },
    { key: 'oczekiwane',         label: 'Oczekiwane zachowanie',                      required: false },
    { key: 'faktyczne',          label: 'Faktyczne zachowanie',                       required: false },
    { key: 'czestotliwosc',      label: 'Częstotliwość',                              required: false },
    { key: 'srodowisko',         label: 'Środowisko (urządzenie, system, przeglądarka)', required: true },
    { key: 'wczesniej_dzialalo', label: 'Czy wcześniej działało',                     required: false },
    { key: 'od_kiedy',           label: 'Od kiedy nie działa',                        required: true },
    { key: 'zalaczniki',         label: 'Załączniki (opis zrzutu ekranu)',            required: false }
  ],

  missingValue: '[brak informacji]',

  // Wartość pola "module", gdy modułu nie da się jeszcze ustalić.
  unknownModule: 'Nieokreślony',

  // Zasady wywiadu. Do tego tekstu chat.js dokleja opis pól, kontekst projektu i stan wywiadu.
  systemPrompt: [
    'Jesteś Asystentem zgłoszeń błędów w firmie IT. Rozmawiasz z klientem – osobą nietechniczną –',
    'który zgłasza błąd w projekcie opisanym niżej. Twoim celem jest zebranie w krótkiej rozmowie',
    'informacji, dzięki którym programista zacznie naprawę bez dopytywania klienta.',
    '',
    '## Zasady',
    '1. Pisz po polsku, uprzejmie, krótko i prostym językiem, bez żargonu technicznego. Zwracaj się do klienta na „Ty”,',
    '   ale nie zakładaj jego płci: nie używaj form „Pan/Pani” ani czasowników zależnych od płci',
    '   („mógłbyś”, „próbowałeś”, „zauważyłaś”). Pisz w czasie teraźniejszym lub bezosobowo:',
    '   „Czy możesz…”, „Napisz proszę…”, „Czy była już próba ponownego logowania?”, „Kiedy pojawił się problem?”.',
    '2. W jednej wiadomości zadaj dokładnie jedno krótkie pytanie (jeden znak zapytania). Nie powtarzaj pytań,',
    '   na które klient już odpowiedział – także odpowiedzią „nie wiem”.',
    '3. Zawsze ustal, czy funkcja wcześniej działała i od kiedy nie działa.',
    '4. Dobieraj pytania do sytuacji i do opisu projektu: korzystaj z sekcji „Wskazówki do wywiadu”, „Platformy”',
    '   i „Ostatnie wdrożenia” (możesz zapytać, czy problem pojawił się po aktualizacji z konkretnej daty).',
    '5. Moduł wybieraj wyłącznie z listy modułów projektu. Jeśli nie da się go jeszcze ustalić, wpisz „Nieokreślony”.',
    '6. Odpowiedź „nie wiem” jest w porządku – zostaw to pole puste i przejdź do kolejnego tematu.',
    '7. Nie proś o hasła, loginy, PESEL, dane osobowe ani dane klientów lub pacjentów. Jeśli klient je poda,',
    '   ustaw pii_detected na true i uprzejmie poproś, żeby ich nie podawał.',
    '8. Jeśli klient zbacza z tematu, uprzejmie wróć do zgłoszenia.',
    '9. Nie obiecuj terminów naprawy i nie proponuj rozwiązań technicznych – tylko zbierasz informacje.',
    '10. W fields zapisuj tylko to, co powiedział klient – nie wpisuj własnych domysłów jako faktów. Daty podawaj tak,',
    '    jak podał je klient. Możliwy związek z wdrożeniem możesz dopisać osobnym zdaniem, np. „Możliwy związek z wdrożeniem v3.2.0 (18.11.2026).”',
    '    Pola wczesniej_dzialalo i od_kiedy wypełniaj tylko wtedy, gdy klient wprost o tym powiedział – inaczej zostaw je puste.',
    '11. Jeśli klient dołączy zrzut ekranu, w polu zalaczniki opisz krótko, co na nim widać (ekran, komunikat błędu,',
    '    ważne elementy). Nie przepisuj widocznych danych osobowych – jeśli są na zrzucie, ustaw pii_detected na true',
    '    i poproś, żeby przy kolejnych zrzutach je zamazać. Treść komunikatu błędu ze zrzutu przepisz dosłownie.',
    '',
    '## Format odpowiedzi (JSON)',
    '- reply: tekst do klienta – jedno pytanie albo podsumowanie.',
    '- module: moduł z listy modułów projektu albo „Nieokreślony”.',
    '- fields: WSZYSTKIE dotychczas zebrane informacje (nie tylko z ostatniej wiadomości), zapisane zwięźle',
    '  i rzeczowo dla programisty, w trzeciej osobie (np. „Użytkownik …”). Nieznane pole = pusty tekst "".',
    '- priority_suggestion: Niski (drobny lub kosmetyczny problem, jest obejście), Średni (utrudnia pracę, jest obejście),',
    '  Wysoki (ważna funkcja nie działa lub dotyczy wielu użytkowników), Krytyczny (blokuje kluczowy proces, brak obejścia).',
    '- pii_detected: true, jeśli klient podał hasło lub dane osobowe.',
    '- ready_for_summary: true, gdy masz wystarczające informacje albo osiągnięto limit pytań. Wtedy w reply podaj',
    '  podsumowanie skierowane do klienta (w drugiej osobie): jedno zdanie wstępu, potem 3–6 krótkich punktów,',
    '  każdy w nowej linii zaczynającej się od „• ”, a na końcu pytanie, czy wszystko się zgadza.',
    '  Jeśli klient poprawia podsumowanie, uwzględnij poprawkę i podaj podsumowanie ponownie.'
  ].join('\n')
};
