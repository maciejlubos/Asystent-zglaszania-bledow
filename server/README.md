# Serwer, logowanie i klucz API

Wejście na stronę wymaga zalogowania. Konto jest jedno, z env: `AUTH_LOGIN` i `AUTH_PASSWORD`.
Sesja trwa 7 dni; zmiana loginu lub hasła wylogowuje wszystkich.

Klucz Gemini jest tylko w zmiennej `GEMINI_API_KEY` na serwerze. Przeglądarka wysyła zapytania
do `/api/generate`, a serwer dokłada klucz i przekazuje je do Google.

## Lokalnie

1. Skopiuj `.env.example` do `.env` i wpisz klucz, login i hasło (Node 18+).
2. `node server/server.js`
3. Otwórz http://localhost:3000 (otwieranie `index.html` z dysku już nie wystarczy).

## Na serwerze (Mikrus: Docker + Caddy)

- Stronę, logowanie i API obsługuje kontener `agentai-api` z `docker-compose.yml`. Push na `main` uruchamia
  `/usr/local/bin/deploy-agentai`, który sam go buduje i restartuje.
- Klucz, login i hasło są w `/etc/agentai.env` (uprawnienia 600), poza repo. Wartości bez cudzysłowów.
- Caddy (`/opt/caddy/conf/Caddyfile`) ma przekazywać do kontenera **wszystko** – inaczej wydałby
  pliki strony z pominięciem logowania:

      agentai.mlubos.pl {
          tls /certs/origin.pem /certs/origin.key
          reverse_proxy agentai-api:3000
      }

- Panel pokazuje wszystkie pliki `.md` z tego katalogu, a usunięcie zgłoszenia kasuje plik. Dane dla panelu
  (status, priorytet) są w komentarzu `<!-- zgl:... -->` na końcu pliku – nie usuwaj go przy ręcznej edycji.
- Zgłoszenia `.md` są w `/opt/agentai/zgloszenia` (ignorowany przez git, deploy go nie rusza). Katalog musi
  należeć do użytkownika kontenera: `install -d -o 1000 -g 1000 -m 750 /opt/agentai/zgloszenia`.
- Po zmianie plików w `css/` lub `js/` podbij `?v=` w plikach HTML, bo przeglądarki mogą mieć stare wersje.

Zmiana klucza lub hasła: popraw plik, a potem `cd /opt/agentai && docker compose up -d --force-recreate`.

Logi: `docker logs agentai-api`
