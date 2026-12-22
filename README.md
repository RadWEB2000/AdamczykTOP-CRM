# Adamczyk.TOP CRM

Panel SEO w React i TypeScript z API FastAPI. Serwer udostępnia gotową aplikację z katalogu `dist`. Nawigacja korzysta z fragmentów adresu URL, więc odświeżanie widoku nie wymaga dodatkowych reguł przekierowania.

## Demo lokalne

W tym katalogu z przygotowanym środowiskiem uruchom w PowerShellu `./demo.ps1`. Otwórz [panel](http://127.0.0.1:8000). Jeśli już działa, wystarczy otworzyć adres. Serwer zajmuje port 8000 do przerwania przez Ctrl+C. Skrypt buduje brakujący katalog dist. Po zmianach we frontendzie wykonaj ponownie `npm.cmd run build`.

Pierwsze wejście w demo otwiera konto administratora. Kliknij profil w prawym górnym rogu i wybierz **Wyloguj się**, aby przejść na konto pracownika albo klienta. Klient demonstracyjny jest przypisany do Nordic Home. Dane demonstracyjne są syntetyczne. Zmiany pozostają w pliku `demo.sqlite`. Nie wpisuj tu prawdziwych danych klientów. Każdy z dostępem do serwera demo może wybrać rolę administratora.

## Przygotowanie od zera

Projekt sprawdzono na Windows z Pythonem 3.13, Node.js 24 i Chrome. Z katalogu projektu uruchom polecenia w PowerShellu.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\demo.ps1
```

Przy pracy nad frontendem pozostaw serwer FastAPI na porcie 8000 i w drugim terminalu uruchom `npm.cmd run dev`. Vite kieruje zapytania do API na port 8000.

## Dostęp i role

- Administrator zarządza adresami Google w zakładce **Dostępy**. Nadanie dostępu nie wysyła wiadomości. Usunięcie konta kończy jego sesje i przenosi zadania na administratora.
- W **Dostępach** administrator zaznacza co najmniej jedną firmę przy dodawaniu pracownika. Ikona ołówka pozwala później zmienić przypisanie. Starsze konta pracowników przy pierwszym uruchomieniu zachowują wszystkie trzy firmy. Po zmianie dostęp jest sprawdzany przy kolejnych żądaniach API. Odśwież otwartą kartę, aby uaktualnić wcześniej pobrane dane.
- Pracownik widzi klientów, raporty, komentarze i zadania przypisanych firm. Baza wiedzy i szablony są wspólne dla zespołu. Usunięcie dostępu do firmy zachowuje wcześniejsze przypisania zadań. W razie potrzeby administrator może zmienić wykonawcę.
- Firma w górnym pasku i filtr firmy na tablicy zadań są zsynchronizowane. Dla jednej firmy panel wybiera ją automatycznie. **Tylko moje** ogranicza widok do zadań zalogowanego użytkownika we wszystkich statusach. Można łączyć ten tryb z wyborem firmy i klienta. Wybrana firma i tryb są pamiętane osobno dla każdego konta w przeglądarce.
- Klient widzi jeden projekt, statystyki, osobę kontaktową, status i pełny opis każdego zadania w tym projekcie. Może czytać i publikować komentarze projektu. Zapisy wewnętrzne zespołu trzymaj w bazie wiedzy.
- Język interfejsu zmienia się w ustawieniach i zapisuje lokalnie w przeglądarce. Język kontaktu wybiera się w formularzu klienta. Treści wpisane przez użytkowników są wyświetlane w oryginale.
- Ctrl+K otwiera wyszukiwanie. Kliknięcie karty wskaźnika zmienia wykres. W Kanbanie przeciągnij kartę do innej kolumny lub zmień jej status w edytorze. Baza wiedzy obsługuje foldery, strony Markdown i podgląd formatowania.

## Opiekun, technologie i onboarding

W formularzu klienta wybierz **Opiekuna klienta** spośród osób mających dostęp do firmy. Nowy klient domyślnie otrzymuje jako opiekuna osobę, która go dodaje. Zadania trafiają do opiekuna lub, przy braku opiekuna, do osoby tworzącej zadanie. Można je ręcznie przydzielić komuś innemu. Zmiana opiekuna pozostawia przypisania wcześniejszych zadań. Odebranie dostępu do firmy usuwa daną osobę z pola opiekuna.

Wpisz CMS i technologie oddzielone przecinkami. Ikony z podpisami są widoczne na karcie projektu także dla klienta. Dane uzupełnia zespół.

Opcja **Dodaj brakujące zadania startowe** i wybrany termin tworzą cztery zadania z 40 punktami obejmującymi organizację współpracy, narzędzia Google, pozostałe narzędzia oraz audyty i analizy. Ponowne użycie pomija istniejące zadania startowe o tych samych tytułach. W szczegółach zadania rozwiń status punktu, aby dodać datę, link i komentarz. Zapisz zmiany przyciskiem **Zapisz**. Treść listy kontrolnej i czas pracy są wewnętrzne. Postęp zadań startowych na karcie klienta zależy od statusów czterech zadań.

## Wersja panelu i lista zmian

Numer wersji na dole menu otwiera listę zmian. Czerwona kropka znika po otwarciu listy i wraca po wczytaniu nowego wydania. Przeglądarka zapamiętuje odczyt osobno dla każdego konta i synchronizuje go między kartami.

Przy wydaniu nowej wersji dodaj wpis na początku tablicy `releases` w `src/releases.tsx`. Podaj nowy numer, datę i zmiany w językach panelu. Pierwszy wpis określa wersję w menu. Opisy funkcji wewnętrznych pokazuj tylko zespołowi.

## Kanban

Kolejność etapów to **Zaplanowane → Do zlecenia → W trakcie → Do akceptacji → Do poprawy → Zrealizowane → Zamknięte**. Każdą kartę można przenieść bezpośrednio do wybranej kolumny. W formularzu zadania dostępna jest ta sama lista statusów. Przyciski w kolumnie tworzą zadanie na danym etapie.

Strzałki przy filtrach przewijają tablicę w poziomie. Możesz też przesuwać ją na ekranie dotykowym. Kliknięcie statusu na wykresie otwiera jego kolumnę, a opcja „Wszystkie statusy” przywraca pełną tablicę.

Zrealizowane i zamknięte zadania wliczają się do postępu klienta. Oba statusy są pomijane na liście otwartych zadań i w przypomnieniach. Zaznaczenie pola przy zadaniu na pulpicie oznacza je jako zrealizowane. Poprzednie statusy „Do zrobienia” i „Ukończone” zachowują swoje identyfikatory jako „Zaplanowane” i „Zrealizowane”.

Na karcie klienta w sekcji **Zadania** zespół i klient widzą postęp zadań **Startowych** za cały okres współpracy oraz **Pakietu miesięcznego** według terminu zadania. Domyślnie wybrany jest bieżący miesiąc. Można też wybrać inny miesiąc, w którym są zadania pakietowe. Kliknij podsumowanie, aby zobaczyć zadania z danej grupy, a następnie **Pokaż wszystkie**, aby wrócić do pełnej listy.

Zespół ustawia **Kategorię** w formularzu zadania. Starsze zadania bez kategorii są traktowane jako **Bieżące**. Podobnie jak **Dodatkowe** pozostają na liście i na wykresie statusów, ale nie wpływają na te dwa podsumowania.

## Czas pracy

Administrator i pracownicy uruchamiają licznik po otwarciu zapisanego zadania. Karta na tablicy pokazuje łączny czas pracy zespołu, w tym trwające sesje. Górny pasek pokazuje czas Twojej bieżącej sesji i pozwala ją zatrzymać z dowolnego widoku. Klienci nie mają dostępu do pomiarów ani historii.

Każde konto może mieć jeden aktywny licznik. Uruchomienie kolejnego zapisuje poprzednią sesję. Pomiar trwa po zamknięciu przeglądarki i wylogowaniu. Przeniesienie zadania do „Zrealizowane” lub „Zamknięte” zatrzymuje wszystkie jego liczniki. Usunięcie zadania usuwa również jego historię czasu.

W szczegółach zadania wybierz „Dodaj czas”, aby wpisać minuty lub czas w formacie `GG:MM` albo `GG:MM:SS`. „Historia” pokazuje sumy według osób oraz poszczególne sesje. Każdy może poprawiać i usuwać wyłącznie własne zakończone wpisy.

## Strefa SEO

Sekcja SEO w bocznym menu jest przeznaczona dla administratora i pracowników. Uwzględnia firmę wybraną na górnym pasku i uprawnienia zalogowanego użytkownika.

W modułach **Content** i **Linki zewnętrzne** zakładki firm działają tak samo jak na tablicy zadań. Wybór firmy zawęża wyniki i listę klientów w formularzu. Po wybraniu „Wszystkie firmy” klienci są pogrupowani według firmy.

Każdy z tych modułów ma siedem statusów. Filtr „Wszystkie” pokazuje wpisy na każdym etapie. Starsze wpisy są uwzględniane w licznikach i filtrach według poniższych zasad.

| Moduł | Poprzedni status | Obecny status |
| --- | --- | --- |
| Content | Pomysł, Brief | Zaplanowane |
| Content | Zlecono | W pisaniu |
| Content | Czeka na publikację | Napisane |
| Content | Do aktualizacji, Do poprawki | Do poprawy |
| Linki zewnętrzne | Zamówiono, Pisanie tekstu | W realizacji |
| Linki zewnętrzne | Napisano, Czeka na publikację | Do publikacji |
| Linki zewnętrzne | Usunięto | Utracone |
| Oba moduły | Odrzucono | Odrzucone |

Odczyt zachowuje oryginalny status w bazie. Zapis edytowanego wpisu utrwala wybrany status z nowej listy.

- **Content** łączy plany treści klientów w jednej liście. Wybierz klienta, status albo wpisz frazę. Kliknij tytuł, aby edytować treść, lub nazwę klienta, by otworzyć jego plan. W obu widokach pracujesz na tych samych wpisach.
- **Linki zewnętrzne** na karcie klienta i w menu SEO współdzielą dane. Przy planowaniu wystarczy nazwa portalu i docelowa podstrona. Publikacja wymaga URL wydawcy. Zespół może podać platformę, miesiąc, termin, dokument, linkowania, anchor, rel i komentarz. Reszta to budżet pomniejszony o koszt. Pusty koszt oznacza zero, pusty budżet wyłącza pozycję z sumy. Kwoty w formularzu są w PLN, a API używa całkowitych groszy. Suma obejmuje wszystkie strony wyników zgodne z filtrami. Rejestr nie sprawdza automatycznie publikacji.
- **Analityka** pozwala zespołowi wpisywać pomiary z Google Search Console, Google Analytics, Semrush, Senuto, Ahrefs i Brand24. Jeden wpis obejmuje wszystkie źródła dla wybranego dnia. Kliknij datę, aby uzupełnić dane. Procenty wpisuj w skali 0–100, czas w sekundach. Pomiary ręczne są niezależne od synchronizacji Google i wykresów w przeglądzie.
- **Plan treści** generuje polski brief i notatkę na podstawie pól oraz etapu publikacji. W **Podstronach** porównasz stan obecny z propozycją i skopiujesz notatkę wdrożeniową. Oba widoki mają liczniki znaków dla metadanych i filtr miesiąca planu niezależny od daty publikacji.
- **Narzędzia SEO** zawierają orientacyjny podgląd wyniku wyszukiwania z licznikami znaków, usuwanie powtarzających się fraz i sortowanie listy. Dane w tych dwóch narzędziach są robocze i pozostają w widoku do czasu jego zamknięcia. Możesz skopiować wynik. Skróty po prawej są wspólne z kartą wybranego klienta.

### Generator ofert

Wybierz **SEO → Generator ofert** (`/#offers`). Administrator i pracownicy widzą oferty przypisanych firm. Filtr na górnym pasku zawęża listę klientów i zapisanych ofert. Wybierz klienta z CRM albo wpisz odbiorcę i domenę ręcznie. Generator zachowuje kopię tych danych na potrzeby oferty. Zapisanie oferty nie tworzy klienta w bazie i nie udostępnia jej odbiorcy.

- Wybierz walutę (PLN, EUR lub USD) i termin ważności. Domyślnie jest to 14 dni. Zmiana waluty nie przelicza kursów.
- Dodaj usługi z listy albo własne pozycje, określ ilość, cenę jednostkową netto i sposób rozliczenia. Podgląd osobno sumuje opłaty jednorazowe i miesięczne. Możesz dopisać warunki współpracy.
- **Zapisz** utrwala ofertę. W **Zapisane** wyszukaj ją po tytule, nazwie lub domenie. Możesz ją poprawić, usunąć albo użyć **Utwórz kopię** i zapisać osobną wersję.
- **Drukuj / PDF** otwiera okno drukowania z samą ofertą. Wybierz zapis do PDF i wyłącz nagłówki i stopki przeglądarki. Wydruk korzysta z bieżącego języka interfejsu. Wpisane treści pozostają w języku autora.

## Karta klienta

- **Przegląd** zawiera dwa niezależne wykresy. W Google Search Console można wybierać kliknięcia, wyświetlenia, CTR i pozycję. W GA4 dostępne są sesje i kluczowe zdarzenia. Kliknij kafelki, aby przełączyć serie. Każda ma własną skalę. Mniejsza liczba pozycji jest wyżej. Przy trzech lub czterech seriach wartości odczytasz po wskazaniu dnia albo po ustawieniu fokusu na wykresie i naciśnięciu strzałki. Procent pod każdą wartością porównuje wynik z poprzednim okresem.
- Ołówek przy **Szybkich linkach** pozwala przypisać konkretne projekty w Senuto, Ahrefs, Semrush, Google Drive, Search Console, Google Analytics, Tag Manager i Bing Webmaster Tools. Wpisz pełny adres HTTPS z domeny danej usługi. Wyczyszczenie pola przywraca adres domyślny. Konfiguracja integracji Google i linki są niezależne. Linki widzi też klient, więc wybieraj zasoby odpowiednie dla projektu.
- **Plan treści** przechowuje tytuły, frazy, terminy publikacji, docelowe adresy, odnośniki do dokumentów oraz brief lub tekst. Etapy obejmują planowanie, pisanie, napisany tekst, akceptację i publikację. Status można zmienić w edycji wpisu. Lista umożliwia wyszukiwanie i filtrowanie.
- **Podstrony** dodaje się ręcznie, do 500 wierszy w jednej operacji. Wklejaj pełne adresy z domeny projektu lub ścieżki zaczynające się od ukośnika. System pomija duplikaty oraz fragmenty po znaku #. Jeden błędny adres wstrzymuje zapis całej paczki. Po wybraniu wiersza uzupełnij proponowane meta title i meta description, dodaj własne pozycje, odhacz wykonane prace i wybierz **Zapisz**. Każda podstrona ma osobne komentarze, które wysyła się niezależnie od zapisu listy zmian.
- Pracownicy przypisani do firmy i administrator zarządzają wpisami. Klient widzi także szkice, briefy, listy optymalizacji i komentarze we własnym projekcie. Może dodać komentarz do podstrony. Usunięcie podstrony z CRM usuwa jej lokalne komentarze. CRM nie wprowadza zmian na stronie WWW.

### Podgląd raportów SEO

Na karcie klienta w **Przeglądzie** sekcja **Raport SEO** otwiera raport za najnowszy zapisany miesiąc. Lista pozwala przejść do archiwum. Możesz powiększyć raport lub otworzyć go w nowej karcie. Miesiąc raportu jest niezależny od zakresu wykresów GSC i GA4.

1. W Google Data Studio (Looker Studio) skonfiguruj dostęp dla klienta i [włącz osadzanie raportu](https://docs.cloud.google.com/data-studio/embed-a-report). Przy prywatnym raporcie odbiorca musi być zalogowany do odpowiedniego konta Google.
2. Jako administrator lub pracownik przypisany do firmy kliknij **+** w sekcji **Raport SEO**, wybierz miesiąc i wklej adres do osadzenia, np. `https://lookerstudio.google.com/embed/reporting/ID/page/STRONA`. Wklej tylko URL. Po zapisaniu klient od razu zobaczy podgląd.
3. Na miesiąc przypada jeden link. Ołówek umożliwia zmianę miesiąca, poprawienie adresu i usunięcie wpisu z CRM. CRM przechowuje linki, więc zmiany w źródłowym raporcie będą widoczne też w archiwum. Dla historycznych wyników ustal okres w samym raporcie lub dodawaj osobne raporty dla kolejnych miesięcy.

Wyłącznie w trybie demo, zanim dodasz pierwszy link, CRM pokazuje przykładowe raporty za maksymalnie trzy ostatnie pełne miesiące z danymi demonstracyjnymi.

## Prawdziwe konta i dane

1. Zatrzymaj demonstrację. Skopiuj `.env.example` do `.env` tylko wtedy, gdy taki plik jeszcze nie istnieje. Ustaw `CRM_DEMO=0` również w środowisku procesu. Zmienne środowiskowe mają pierwszeństwo przed plikiem. Nie udostępniaj trybu demo przez publiczny serwer ani reverse proxy.
2. Przygotuj pustą bazę PostgreSQL. Podaj jej adres `postgresql+psycopg://...` w `DATABASE_URL`. Przy starcie aplikacja dodaje brakujące kolumny profilu i planowania SEO, a przy pierwszym uruchomieniu tworzy tabele i zakłada konto z `ADMIN_EMAIL`. Zmiana zmiennej nie usuwa poprzedniego administratora. Bez zmiennej DATABASE_URL serwer korzysta z lokalnej bazy `crm.sqlite`.
3. Skonfiguruj klienta OAuth typu Web w Google Cloud z originem HTTPS domeny CRM. Wpisz jego publiczne ID w `GOOGLE_CLIENT_ID`. Backend [weryfikuje token Google](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), wymaga potwierdzonego adresu oraz zgodności z listą. Po pierwszym logowaniu konto jest powiązane z identyfikatorem Google sub. Sesja wygasa po 12 godzinach. W trybie właściwym cookie wymaga HTTPS.
4. Włącz Search Console API i Analytics Data API. Ustaw `GOOGLE_APPLICATION_CREDENTIALS` na pełną ścieżkę do pliku JSON konta usługi poza katalogiem aplikacji i poza repozytorium. Daj temu kontu dostęp do odczytu tylko wymaganych usług w Search Console i GA4. Klucza nie wprowadzaj do przeglądarki.
5. Uruchom serwer za reverse proxy z TLS. Przekazuj ścieżki strony i API do tego samego serwera. Do produkcji przygotuj kopie zapasowe i zarządzanie migracjami schematu.

```powershell
$env:CRM_DEMO = '0'
.\.venv\Scripts\python.exe -m uvicorn server.main:app --host 127.0.0.1 --port 8000
```

### Raporty

W edycji klienta administrator może skonfigurować [Search Console](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) przez `sc-domain:example.com` lub dokładny prefiks `https://www.example.com/` oraz [GA4](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport) przez numeryczny identyfikator usługi. Zmiana źródeł czyści lokalne statystyki tego klienta. Po zapisie wybierz **Synchronizuj** na karcie kontaktu. Przycisk importuje 180 dni do wczoraj. W demo integracje są wyłączone.

Do aktualizacji wszystkich skonfigurowanych klientów można użyć Harmonogramu zadań Windows lub crona. Ustaw katalog roboczy na katalog projektu i uruchamiaj `.venv\Scripts\python.exe -m server.sync`. Pierwszy import pobiera 180 dni. Kolejne pobierają co najmniej 7 dni, żeby uwzględnić korekty Google. Opcja `--full` ponawia import 180 dni. Zadania cyklicznego nie zainstalowano. Błąd pojedynczego projektu powoduje niezerowy kod wyjścia, a jego dotychczasowe dane pozostają w bazie.

Wykres porównuje ostatnie 7, 30 lub 90 pełnych dni kalendarzowych z poprzednim okresem. CTR wynika z sum kliknięć i wyświetleń, a średnia pozycja jest ważona wyświetleniami. GA4 pokazuje sesje i kluczowe zdarzenia ze wszystkich kanałów. Dni bez odpowiedzi w raporcie oraz brakujące źródło przy częściowej konfiguracji są traktowane jak zero. Przy ocenie ostatnich dni uwzględnij opóźnienie raportowania Google.

## Skala i zakres

Baza przechowuje jeden rekord na klienta i dzień. Widok raportowy agreguje rekordy w SQL, z ograniczeniem do dwóch okresów. Nie są przechowywane surowe wiersze zapytań i adresów URL. Import CLI przetwarza klientów kolejno. Przed zwiększeniem skali warto zmierzyć czas importu i zapytań na reprezentatywnej próbce, wprowadzić kolejkę prac i paginację. Lista klientów, zadania oraz dokumenty dostępne użytkownikowi są obecnie pobierane razem. Komentarze są pobierane przy otwarciu projektu. Testów obciążeniowych ani testu na produkcyjnym PostgreSQL nie wykonano.

Własne narzędzia SEO pozostają na kolejny etap. Za ruch interfejsu odpowiadają GSAP i Lenis z uwzględnieniem ograniczenia animacji w systemie. Znak i fonty pochodzą z lokalnego projektu strony firmowej.

## Testy

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd test
```

Testy API używają pamięciowej bazy SQLite oraz symulowanych odpowiedzi Google. Testy Playwright wymagają osobnego demo na 127.0.0.1:8000 (lub pod adresem z CRM_TEST_URL), oryginalnego zestawu przykładowych klientów i zainstalowanego Chrome. Tworzą i usuwają próbne zadanie oraz stronę bazy wiedzy. Zrzuty ekranu trafiają do `test-results`.
