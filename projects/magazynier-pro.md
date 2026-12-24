---
id: magazynier-pro
nazwa: Magazynier Pro
typ: system magazynowy (B2B)
---

# Magazynier Pro

## Opis
System do zarządzania magazynem dla firmy dystrybucyjnej. Pracownicy przyjmują dostawy, rozmieszczają towar na regałach i kompletują zamówienia, skanując kody kreskowe ręcznymi terminalami. Kierownik magazynu ogląda stany i raporty w przeglądarce, a dane o zamówieniach są importowane z systemu księgowego.

## Użytkownicy
- Magazynierzy pracujący na ręcznych terminalach ze skanerem (Android).
- Kierownik magazynu i biuro (przeglądarka na komputerze).

## Platformy
- Aplikacja na terminale Android ze skanerem kodów (Zebra, Honeywell).
- Panel WWW: Chrome lub Edge.
- Drukarki etykiet podłączone przez sieć.
- Integracja: nocny import zamówień z systemu księgowego (plik CSV), eksport raportów do Excela.

## Moduły
- **Przyjęcie dostawy** – skanowanie towaru z dostawy, porównanie z zamówieniem do dostawcy.
- **Rozmieszczenie** – przypisanie towaru do lokalizacji na regale.
- **Kompletacja zamówień** – lista do zebrania, ścieżka po magazynie, skanowanie zebranych pozycji.
- **Wydanie i etykiety** – pakowanie, druk etykiet wysyłkowych.
- **Inwentaryzacja** – spis z natury, korekty stanów.
- **Stany magazynowe** – podgląd ilości i lokalizacji, alerty niskiego stanu.
- **Raporty i eksport** – raporty dzienne, eksport do Excela.
- **Import zamówień** – nocna synchronizacja z systemem księgowym.

## Ostatnie wdrożenia
- v4.1 – 24.11.2026: nowa ścieżka kompletacji, zmiana formatu etykiet.
- v4.0 – 03.11.2026: aktualizacja aplikacji na terminale do nowej wersji Androida.

## Wskazówki do wywiadu
- Zawsze ustal: czy problem jest na terminalu czy w panelu WWW, model terminala, numer magazynu/strefy.
- Skanowanie: jaki kod (numer towaru/EAN), czy inne kody skanują się poprawnie, jaki komunikat pokazał terminal.
- Stany: którego towaru dotyczy rozbieżność, ilość w systemie vs. na regale, ostatnia operacja na tym towarze.
- Etykiety i druk: która drukarka, czy drukuje coś innego, czy etykieta jest pusta czy z błędną treścią.
- Import i raporty: data importu/raportu, czy brakuje wszystkich danych czy części, numer zamówienia z systemu księgowego.
