# Asystent zgłoszeń błędów

Klient opisuje błąd w rozmowie z AI (Google Gemini), a kierownik projektu dostaje gotowy raport `.md`.

- **Czat** (`index.html`) – wybór projektu, krótki wywiad, podsumowanie do zatwierdzenia.
- **Panel** (`admin.html`) – lista zgłoszeń, priorytet, status, eksport, ustawienia AI.

Front to czysty HTML/CSS/JS, serwer to Node bez zależności npm.

## Uruchomienie lokalne

Wymaga Node 18+.

1. Skopiuj `.env.example` do `.env` i uzupełnij `GEMINI_API_KEY`, `AUTH_LOGIN` i `AUTH_PASSWORD`.
2. `node server/server.js`
3. Otwórz http://localhost:3000

## Gdzie co jest

| Ścieżka | Zawartość |
|---|---|
| `js/config.js` | modele AI, pola raportu, prompt wywiadu |
| `projects/` | opisy projektów dla AI |
| `server/` | logowanie, pośrednik do Gemini, zapis zgłoszeń |
| `zgloszenia/` | zapisane zgłoszenia (poza gitem) |

Po zmianie w `projects/` uruchom:

```
powershell -ExecutionPolicy Bypass -File tools\build-projects.ps1
```
