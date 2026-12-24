// PLIK WYGENEROWANY przez tools/build-projects.ps1 z folderu projects/ - nie edytuj recznie.
window.App = window.App || {};
App.projects = [
    {
        "id":  "fitplan",
        "name":  "FitPlan",
        "type":  "aplikacja mobilna",
        "modules":  [
                        {
                            "name":  "Logowanie i konto",
                            "description":  "rejestracja e-mailem, logowanie przez Google/Apple, reset hasła."
                        },
                        {
                            "name":  "Plan treningowy",
                            "description":  "generowanie planu, kalendarz treningów, lista ćwiczeń z filmami instruktażowymi."
                        },
                        {
                            "name":  "Dziennik treningu",
                            "description":  "zapis serii, powtórzeń i ciężaru, stoper przerw."
                        },
                        {
                            "name":  "Dieta",
                            "description":  "dziennik posiłków, skaner kodów kreskowych produktów, liczenie kalorii i makro."
                        },
                        {
                            "name":  "Synchronizacja z zegarkiem",
                            "description":  "import tętna, kroków i spalonych kalorii."
                        },
                        {
                            "name":  "Powiadomienia",
                            "description":  "przypomnienia o treningu i posiłkach."
                        },
                        {
                            "name":  "Subskrypcja Premium",
                            "description":  "zakup w aplikacji, odnowienia, przywracanie zakupów."
                        },
                        {
                            "name":  "Panel trenera",
                            "description":  "lista podopiecznych, przypisywanie planów, wiadomości."
                        }
                    ],
        "markdown":  "# FitPlan\n\n## Opis\nAplikacja mobilna do planowania treningów i diety. Użytkownik dostaje plan treningowy dopasowany do celu (redukcja, masa, kondycja), zapisuje wykonane ćwiczenia i posiłki, a dane z zegarka sportowego synchronizują się automatycznie. Model subskrypcyjny: wersja darmowa i Premium.\n\n## Użytkownicy\n- Osoby trenujące amatorsko, w większości korzystające z telefonu w trakcie treningu.\n- Trenerzy personalni (konto Trener), którzy przypisują plany swoim podopiecznym.\n\n## Platformy\n- Android 10+ i iOS 15+ (aplikacja ze sklepu Google Play / App Store).\n- Brak wersji przeglądarkowej.\n- Zegarki: Garmin, Wear OS, Apple Watch (przez Apple Health).\n\n## Moduły\n- **Logowanie i konto** – rejestracja e-mailem, logowanie przez Google/Apple, reset hasła.\n- **Plan treningowy** – generowanie planu, kalendarz treningów, lista ćwiczeń z filmami instruktażowymi.\n- **Dziennik treningu** – zapis serii, powtórzeń i ciężaru, stoper przerw.\n- **Dieta** – dziennik posiłków, skaner kodów kreskowych produktów, liczenie kalorii i makro.\n- **Synchronizacja z zegarkiem** – import tętna, kroków i spalonych kalorii.\n- **Powiadomienia** – przypomnienia o treningu i posiłkach.\n- **Subskrypcja Premium** – zakup w aplikacji, odnowienia, przywracanie zakupów.\n- **Panel trenera** – lista podopiecznych, przypisywanie planów, wiadomości.\n\n## Ostatnie wdrożenia\n- v3.2.0 – 18.11.2026: nowy skaner kodów kreskowych, zmiana ekranu dziennika diety.\n- v3.1.4 – 28.10.2026: poprawki synchronizacji z Garmin.\n\n## Wskazówki do wywiadu\n- Zawsze ustal: system (Android/iOS), wersję aplikacji (Ustawienia → O aplikacji), model telefonu.\n- Synchronizacja: jaki zegarek, czy dane są widoczne w aplikacji producenta zegarka, kiedy ostatnio się zsynchronizowały.\n- Subskrypcja: czy płatność została pobrana, w którym sklepie kupiono, czy pomogło „Przywróć zakupy”.\n- Powiadomienia: czy są włączone w ustawieniach telefonu, czy telefon ma tryb oszczędzania baterii.\n- Skaner: jaki produkt (kod kreskowy), czy problem dotyczy wszystkich produktów czy jednego."
    },
    {
        "id":  "magazynier-pro",
        "name":  "Magazynier Pro",
        "type":  "system magazynowy (B2B)",
        "modules":  [
                        {
                            "name":  "Przyjęcie dostawy",
                            "description":  "skanowanie towaru z dostawy, porównanie z zamówieniem do dostawcy."
                        },
                        {
                            "name":  "Rozmieszczenie",
                            "description":  "przypisanie towaru do lokalizacji na regale."
                        },
                        {
                            "name":  "Kompletacja zamówień",
                            "description":  "lista do zebrania, ścieżka po magazynie, skanowanie zebranych pozycji."
                        },
                        {
                            "name":  "Wydanie i etykiety",
                            "description":  "pakowanie, druk etykiet wysyłkowych."
                        },
                        {
                            "name":  "Inwentaryzacja",
                            "description":  "spis z natury, korekty stanów."
                        },
                        {
                            "name":  "Stany magazynowe",
                            "description":  "podgląd ilości i lokalizacji, alerty niskiego stanu."
                        },
                        {
                            "name":  "Raporty i eksport",
                            "description":  "raporty dzienne, eksport do Excela."
                        },
                        {
                            "name":  "Import zamówień",
                            "description":  "nocna synchronizacja z systemem księgowym."
                        }
                    ],
        "markdown":  "# Magazynier Pro\n\n## Opis\nSystem do zarządzania magazynem dla firmy dystrybucyjnej. Pracownicy przyjmują dostawy, rozmieszczają towar na regałach i kompletują zamówienia, skanując kody kreskowe ręcznymi terminalami. Kierownik magazynu ogląda stany i raporty w przeglądarce, a dane o zamówieniach są importowane z systemu księgowego.\n\n## Użytkownicy\n- Magazynierzy pracujący na ręcznych terminalach ze skanerem (Android).\n- Kierownik magazynu i biuro (przeglądarka na komputerze).\n\n## Platformy\n- Aplikacja na terminale Android ze skanerem kodów (Zebra, Honeywell).\n- Panel WWW: Chrome lub Edge.\n- Drukarki etykiet podłączone przez sieć.\n- Integracja: nocny import zamówień z systemu księgowego (plik CSV), eksport raportów do Excela.\n\n## Moduły\n- **Przyjęcie dostawy** – skanowanie towaru z dostawy, porównanie z zamówieniem do dostawcy.\n- **Rozmieszczenie** – przypisanie towaru do lokalizacji na regale.\n- **Kompletacja zamówień** – lista do zebrania, ścieżka po magazynie, skanowanie zebranych pozycji.\n- **Wydanie i etykiety** – pakowanie, druk etykiet wysyłkowych.\n- **Inwentaryzacja** – spis z natury, korekty stanów.\n- **Stany magazynowe** – podgląd ilości i lokalizacji, alerty niskiego stanu.\n- **Raporty i eksport** – raporty dzienne, eksport do Excela.\n- **Import zamówień** – nocna synchronizacja z systemem księgowym.\n\n## Ostatnie wdrożenia\n- v4.1 – 24.11.2026: nowa ścieżka kompletacji, zmiana formatu etykiet.\n- v4.0 – 03.11.2026: aktualizacja aplikacji na terminale do nowej wersji Androida.\n\n## Wskazówki do wywiadu\n- Zawsze ustal: czy problem jest na terminalu czy w panelu WWW, model terminala, numer magazynu/strefy.\n- Skanowanie: jaki kod (numer towaru/EAN), czy inne kody skanują się poprawnie, jaki komunikat pokazał terminal.\n- Stany: którego towaru dotyczy rozbieżność, ilość w systemie vs. na regale, ostatnia operacja na tym towarze.\n- Etykiety i druk: która drukarka, czy drukuje coś innego, czy etykieta jest pusta czy z błędną treścią.\n- Import i raporty: data importu/raportu, czy brakuje wszystkich danych czy części, numer zamówienia z systemu księgowego."
    },
    {
        "id":  "termindoc",
        "name":  "TerminDoc",
        "type":  "system rezerwacji wizyt",
        "modules":  [
                        {
                            "name":  "Wyszukiwarka terminów",
                            "description":  "wybór placówki, specjalizacji, lekarza i daty."
                        },
                        {
                            "name":  "Rezerwacja wizyty",
                            "description":  "formularz danych pacjenta, potwierdzenie rezerwacji."
                        },
                        {
                            "name":  "Konto pacjenta",
                            "description":  "lista wizyt, odwoływanie i przekładanie terminów."
                        },
                        {
                            "name":  "Przypomnienia SMS i e-mail",
                            "description":  "wysyłka 24 h przed wizytą, link do odwołania."
                        },
                        {
                            "name":  "Panel recepcji",
                            "description":  "grafik dnia, rejestracja pacjenta na miejscu, oznaczanie obecności."
                        },
                        {
                            "name":  "Grafiki lekarzy",
                            "description":  "ustalanie godzin przyjęć, urlopy, blokowanie terminów."
                        },
                        {
                            "name":  "Raporty",
                            "description":  "liczba wizyt, nieobecności pacjentów, obłożenie lekarzy."
                        }
                    ],
        "markdown":  "# TerminDoc\n\n## Opis\nSystem rezerwacji wizyt dla sieci prywatnych przychodni. Pacjenci umawiają się online na wizyty u lekarzy i na badania, dostają przypomnienia SMS i mogą odwołać termin. Recepcja zarządza grafikiem lekarzy i obsługuje pacjentów przy okienku.\n\n## Użytkownicy\n- Pacjenci rezerwujący wizyty przez stronę WWW.\n- Pracownicy recepcji (panel recepcji, praca na komputerach stacjonarnych w przychodni).\n- Lekarze przeglądający swój grafik dnia.\n\n## Platformy\n- Strona WWW dla pacjentów (komputer i telefon).\n- Panel recepcji: przeglądarka Chrome lub Edge na komputerach w przychodni.\n- Bramka SMS do wysyłki przypomnień.\n\n## Moduły\n- **Wyszukiwarka terminów** – wybór placówki, specjalizacji, lekarza i daty.\n- **Rezerwacja wizyty** – formularz danych pacjenta, potwierdzenie rezerwacji.\n- **Konto pacjenta** – lista wizyt, odwoływanie i przekładanie terminów.\n- **Przypomnienia SMS i e-mail** – wysyłka 24 h przed wizytą, link do odwołania.\n- **Panel recepcji** – grafik dnia, rejestracja pacjenta na miejscu, oznaczanie obecności.\n- **Grafiki lekarzy** – ustalanie godzin przyjęć, urlopy, blokowanie terminów.\n- **Raporty** – liczba wizyt, nieobecności pacjentów, obłożenie lekarzy.\n\n## Ostatnie wdrożenia\n- v5.3 – 14.11.2026: nowy kalendarz w wyszukiwarce terminów, zmiana dostawcy bramki SMS.\n- v5.2 – 21.10.2026: przekładanie wizyt przez pacjenta bez dzwonienia do recepcji.\n\n## Wskazówki do wywiadu\n- Zawsze ustal: kto zgłasza (pacjent, recepcja, lekarz), placówkę, urządzenie i przeglądarkę.\n- Rezerwacje: lekarz/specjalizacja, data i godzina terminu, na którym etapie rezerwacja się nie udała.\n- Przypomnienia: czy problem dotyczy jednego pacjenta czy wielu, czy SMS nie przyszedł wcale czy z błędną treścią/godziną.\n- Grafiki: którego lekarza i jakiego dnia dotyczy problem, czy termin jest widoczny w panelu recepcji, a niewidoczny dla pacjenta (lub odwrotnie).\n- Dane medyczne i osobowe: nie prosić o PESEL ani dane pacjentów – wystarczy data, godzina i placówka."
    },
    {
        "id":  "zielony-koszyk",
        "name":  "ZielonyKoszyk",
        "type":  "sklep internetowy",
        "modules":  [
                        {
                            "name":  "Katalog i wyszukiwarka",
                            "description":  "kategorie, filtry, wyszukiwanie po nazwie, karta produktu."
                        },
                        {
                            "name":  "Koszyk",
                            "description":  "dodawanie produktów, zmiana ilości, zapamiętywanie koszyka."
                        },
                        {
                            "name":  "Kody rabatowe",
                            "description":  "kody procentowe i kwotowe, promocje sezonowe."
                        },
                        {
                            "name":  "Płatności",
                            "description":  "szybkie przelewy, BLIK, karta, płatność przy odbiorze."
                        },
                        {
                            "name":  "Dostawa",
                            "description":  "kurier, paczkomaty (wybór punktu na mapie), koszt dostawy zależny od wagi."
                        },
                        {
                            "name":  "Konto klienta",
                            "description":  "historia zamówień, adresy, faktury do pobrania."
                        },
                        {
                            "name":  "Panel administracyjny",
                            "description":  "dodawanie produktów, stany magazynowe, zmiana statusu zamówień."
                        },
                        {
                            "name":  "Powiadomienia e-mail",
                            "description":  "potwierdzenie zamówienia, wysyłki, faktura."
                        }
                    ],
        "markdown":  "# ZielonyKoszyk\n\n## Opis\nSklep internetowy z artykułami ogrodniczymi: nasiona, sadzonki, narzędzia, nawozy. Klient przegląda katalog, dodaje produkty do koszyka, płaci online i wybiera dostawę kurierem lub do paczkomatu. Właściciel sklepu zarządza produktami i zamówieniami w panelu administracyjnym.\n\n## Użytkownicy\n- Klienci sklepu (głównie osoby prywatne, często starsze, robiące zakupy z telefonu).\n- Pracownicy sklepu obsługujący zamówienia w panelu administracyjnym.\n\n## Platformy\n- Strona WWW responsywna (komputer i telefon).\n- Obsługiwane przeglądarki: Chrome, Edge, Firefox, Safari (dwie ostatnie wersje).\n\n## Moduły\n- **Katalog i wyszukiwarka** – kategorie, filtry, wyszukiwanie po nazwie, karta produktu.\n- **Koszyk** – dodawanie produktów, zmiana ilości, zapamiętywanie koszyka.\n- **Kody rabatowe** – kody procentowe i kwotowe, promocje sezonowe.\n- **Płatności** – szybkie przelewy, BLIK, karta, płatność przy odbiorze.\n- **Dostawa** – kurier, paczkomaty (wybór punktu na mapie), koszt dostawy zależny od wagi.\n- **Konto klienta** – historia zamówień, adresy, faktury do pobrania.\n- **Panel administracyjny** – dodawanie produktów, stany magazynowe, zmiana statusu zamówień.\n- **Powiadomienia e-mail** – potwierdzenie zamówienia, wysyłki, faktura.\n\n## Ostatnie wdrożenia\n- v2.8 – 20.11.2026: nowa mapa wyboru paczkomatu, przebudowa strony koszyka.\n- v2.7 – 30.10.2026: dodanie płatności BLIK.\n\n## Wskazówki do wywiadu\n- Zawsze ustal: urządzenie (komputer/telefon), przeglądarkę, czy klient był zalogowany.\n- Zamówienia i płatności: numer zamówienia, metoda płatności, czy pieniądze zostały pobrane, jaki komunikat się pojawił.\n- Kody rabatowe: dokładna treść kodu, jakie produkty były w koszyku, jaka była wartość koszyka.\n- Dostawa: wybrany sposób dostawy, kod pocztowy lub punkt odbioru.\n- Panel administracyjny: którą operację wykonywał pracownik i na jakim produkcie/zamówieniu."
    }
];
