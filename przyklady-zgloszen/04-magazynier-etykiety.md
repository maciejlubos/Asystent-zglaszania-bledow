# 04 – Magazynier Pro: puste etykiety wysyłkowe

**Projekt:** Magazynier Pro · **Klient:** K004 · **Rola:** kierownik zmiany w magazynie

## Pierwsza wiadomość
> Drukarka wypluwa puste etykiety, nie możemy wysyłać paczek.

## Co klient wie
- Problem przy pakowaniu na stanowisku nr 2, drukarka etykiet przy tym stanowisku.
- Etykieta wychodzi z drukarki, ale jest całkowicie biała.
- Testowa strona z menu drukarki drukuje się poprawnie.
- Zaczęło się w poniedziałek rano (25.11).
- Dotyczy wszystkich zamówień na tym stanowisku.
- Na stanowisku nr 1 etykiety drukują się dobrze.
- Obecnie przepisują paczki ręcznie na stanowisko nr 1 – wydłuża to wysyłkę.
- Oczekiwanie: etykieta z adresem i kodem kreskowym przewoźnika.

## Czego klient nie wie
- Modelu drukarki.
- Czy drukarki na obu stanowiskach mają te same ustawienia.

## Oczekiwany wynik
- **Moduł:** Wydanie i etykiety (prawdopodobny związek ze zmianą formatu etykiet w v4.1 z 24.11)
- **Proponowany priorytet:** Krytyczny (blokuje wysyłkę na jednym stanowisku)
- **Do podkreślenia w raporcie:** działa na stanowisku 1, nie działa na 2; model drukarki `[brak informacji]`.
