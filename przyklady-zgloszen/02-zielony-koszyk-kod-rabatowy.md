# 02 – ZielonyKoszyk: kod rabatowy nie działa

**Projekt:** ZielonyKoszyk · **Klient:** K002 · **Rola:** klientka sklepu

## Pierwsza wiadomość
> Kod rabatowy nie działa. Wpisuję i nic.

## Co klient wie
- Kod: `JESIEN15` (z newslettera, 15% rabatu).
- Urządzenie: telefon iPhone, przeglądarka Safari.
- Była zalogowana na swoje konto.
- W koszyku: sekator i dwa worki nawozu, razem około 180 zł.
- Po wpisaniu kodu i kliknięciu „Zastosuj” strona się odświeża, cena się nie zmienia, nie ma żadnego komunikatu.
- Tydzień wcześniej inny kod zadziałał bez problemu.
- Oczekiwanie: cena niższa o 15% przed płatnością.

## Czego klient nie wie
- Czy kod ma datę ważności lub minimalną wartość zamówienia.
- Czy na komputerze działałoby tak samo (nie próbowała).

## Oczekiwany wynik
- **Moduł:** Kody rabatowe (możliwy związek z przebudową koszyka w v2.8)
- **Proponowany priorytet:** Średni (klient może kupić bez rabatu, ale sklep traci sprzedaż i zaufanie)
- **Do podkreślenia w raporcie:** brak komunikatu błędu; warunki kodu `[brak informacji]` – do sprawdzenia po stronie sklepu.
