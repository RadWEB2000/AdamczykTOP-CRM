import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { asDate, type Lang, type T } from "./model";

// Add each new release at the top. The first entry drives both the footer and unread marker.
const releases = [
  {
    version: "2.0.7",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Powiadomienia o terminach wyczyścisz jednym przyciskiem. Zadania zostają bez zmian, a powiadomienie wróci w dniu terminu lub po jego zmianie.",
        "Clear deadline notifications with one button. Tasks stay unchanged, and a notification returns on the due date or when the date changes.",
        "Borra las notificaciones de plazos con un botón. Las tareas no cambian y el aviso vuelve el día del plazo o si cambia la fecha.",
        "Lösche Fristbenachrichtigungen mit einem Klick. Aufgaben bleiben unverändert, und der Hinweis kehrt am Fälligkeitstag oder bei geändertem Datum zurück.",
        "Șterge notificările de termen cu un singur buton. Sarcinile rămân neschimbate, iar notificarea revine în ziua termenului sau dacă data se schimbă.",
      ),
    ],
  },
  {
    version: "2.0.6",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Po otwarciu wyszukiwarki możesz od razu pisać. Tak samo działa tytuł nowego spotkania i wydarzenia.",
        "Start typing as soon as search opens. The title of a new meeting or event works the same way.",
        "Escribe en cuanto se abra la búsqueda. El título de una nueva reunión o evento funciona igual.",
        "Nach dem Öffnen der Suche kannst du sofort tippen. Das gilt auch für den Titel neuer Besprechungen und Termine.",
        "Poți scrie imediat ce se deschide căutarea. La fel funcționează și titlul unei întâlniri sau al unui eveniment nou.",
      ),
    ],
  },
  {
    version: "2.0.5",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Skróty klawiszowe nie pojawiają się już po najechaniu na pozycje w menu bocznym. Pełną listę znajdziesz w Pomocy.",
        "Keyboard shortcuts no longer appear when hovering over sidebar items. See Help for the full list.",
        "Los atajos ya no aparecen al pasar el cursor por el menú lateral. La lista completa está en Ayuda.",
        "Tastenkürzel erscheinen nicht mehr beim Überfahren des Seitenmenüs. Die vollständige Liste steht in der Hilfe.",
        "Comenzile rapide nu mai apar la trecerea cursorului peste meniul lateral. Lista completă este în Ajutor.",
      ),
    ],
  },
  {
    version: "2.0.4",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Grupy w menu bocznym, poza Menu głównym, zwiniesz i rozwiniesz kliknięciem w nazwę. Panel zapamięta Twój układ w tej przeglądarce.",
        "Click a sidebar group name to collapse or expand it. The main menu always stays open. Your layout is remembered in this browser.",
        "Haz clic en el nombre de un grupo del menú lateral para contraerlo o expandirlo. El menú principal siempre queda abierto. Tu vista se recuerda en este navegador.",
        "Klicke im Seitenmenü auf einen Gruppennamen, um die Gruppe ein- oder auszuklappen. Das Hauptmenü bleibt immer offen. Deine Ansicht wird in diesem Browser gespeichert.",
        "Apasă pe numele unui grup din meniul lateral pentru a-l restrânge sau extinde. Meniul principal rămâne mereu deschis. Aranjarea este reținută în acest browser.",
      ),
    ],
  },
  {
    version: "2.0.3",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Nowe zadanie, spotkanie i wydarzenie utworzysz z klawiatury: Alt (Windows) lub ⌥ (macOS) i N, S albo W. Skróty widać też w menu Utwórz.",
        "Create a task, meeting or event from the keyboard with Alt (Windows) or ⌥ (macOS) and N, S or W. The Create menu shows the shortcuts too.",
        "Crea una tarea, reunión o evento con Alt (Windows) o ⌥ (macOS) y N, S o W. El menú Crear también muestra los atajos.",
        "Aufgabe, Besprechung oder Termin erstellst du mit Alt (Windows) oder ⌥ (macOS) und N, S oder W. Das Menü Erstellen zeigt die Kürzel ebenfalls.",
        "Creează o sarcină, o întâlnire sau un eveniment cu Alt (Windows) sau ⌥ (macOS) și N, S sau W. Meniul Creează arată și comenzile rapide.",
      ),
    ],
  },
  {
    version: "2.0.2",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Menu boczne ma nowe grupy, a obok wersji są ustawienia, dostępy i pomoc. Strony otworzysz też z klawiatury: Alt (Windows) lub ⌥ (macOS) i cyfra. Pełną listę skrótów pokaże klawisz ?.",
        "The sidebar has new groups, with settings, access and help next to the version. Open pages from the keyboard with Alt (Windows) or ⌥ (macOS) and a digit. Press ? for all shortcuts.",
        "El menú lateral tiene nuevos grupos, con ajustes, accesos y ayuda junto a la versión. Abre páginas con Alt (Windows) o ⌥ (macOS) y un número. Pulsa ? para ver todos los atajos.",
        "Das Seitenmenü hat neue Gruppen, Einstellungen, Zugänge und Hilfe stehen neben der Version. Seiten öffnest du mit Alt (Windows) oder ⌥ (macOS) und einer Ziffer. Mit ? siehst du alle Kürzel.",
        "Meniul lateral are grupuri noi, iar setările, accesul și ajutorul sunt lângă versiune. Deschide paginile cu Alt (Windows) sau ⌥ (macOS) și o cifră. Apasă ? pentru toate comenzile.",
      ),
    ],
  },
  {
    version: "2.0.1",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Listę klientów posortujesz, klikając nagłówek kolumny. Drugie kliknięcie odwraca kolejność.",
        "Sort the client list by clicking a column header. Click again to reverse the order.",
        "Ordena la lista de clientes haciendo clic en un encabezado. Otro clic invierte el orden.",
        "Sortiere die Kundenliste per Klick auf eine Spaltenüberschrift. Ein zweiter Klick kehrt die Reihenfolge um.",
        "Sortează lista de clienți apăsând pe antetul unei coloane. Încă un clic inversează ordinea.",
      ),
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-24",
    changes: (t: T) => [
      t(
        "Lista klientów pokazuje logo strony, specjalistę, opiekuna, kolor płatności i postęp zadań w miesiącu. Status płatności zmienisz w edycji klienta.",
        "The client list shows the site logo, specialist, account manager, payment colour and monthly task progress. Change the payment status when editing a client.",
        "La lista de clientes muestra el logo, el especialista, el gestor, el color de pago y el progreso mensual. El estado de pago se cambia al editar el cliente.",
        "Die Kundenliste zeigt Logo, Spezialist, Kundenbetreuer, Zahlungsfarbe und Monatsfortschritt. Den Zahlungsstatus änderst du beim Bearbeiten des Kunden.",
        "Lista de clienți arată sigla, specialistul, responsabilul, culoarea plăților și progresul lunii. Starea plăților se schimbă la editarea clientului.",
      ),
    ],
  },
  {
    version: "1.1.2",
    date: "2026-12-23",
    changes: (t: T) => [
      t(
        "W Dostępach możesz przypisać i filtrować role w zespole. Rolę zobaczysz też przy wyborze opiekuna, specjalisty SEO i wykonawcy zadania.",
        "Assign and filter team roles in Access. Roles also appear when selecting a manager, SEO specialist or task owner.",
        "Asigna y filtra roles en Accesos. También aparecen al elegir gestor, especialista SEO o responsable de una tarea.",
        "Unter Zugänge kannst du Teamrollen zuweisen und filtern. Rollen erscheinen auch bei der Auswahl von Ansprechpartnern und Aufgabenverantwortlichen.",
        "Atribuie și filtrează rolurile echipei în Acces. Rolurile apar și la alegerea responsabilului, specialistului SEO sau executantului unei sarcini.",
      ),
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-23",
    changes: (t: T) => [
      t(
        "W zakładce Panel klienta → Baza wiedzy możesz publikować poradniki dla wybranej domeny. Wewnętrzna baza zespołu pozostaje prywatna.",
        "Publish guides for a domain in Client portal → Knowledge base. The team library stays private.",
        "Publica guías para cada dominio en Portal del cliente → Base de conocimiento. La biblioteca interna sigue siendo privada.",
        "Unter Kundenportal → Wissensdatenbank veröffentlichst du Anleitungen für die gewählte Domain. Die interne Wissensdatenbank bleibt privat.",
        "Publică ghiduri pentru domeniul selectat în Portal client → Bază de cunoștințe. Biblioteca internă rămâne privată.",
      ),
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-23",
    changes: (t: T) => [
      t(
        "W Dostępach przypiszesz klientowi kilka domen. W Panelu klienta opublikujesz opis miesiąca i zbierzesz zgody na zmiany. Teksty do akceptacji wybierzesz w Planie treści.",
        "Assign domains in Access. Publish monthly updates and request approvals in the client portal. Share drafts from the content plan.",
        "Asigna dominios en Accesos. Publica resúmenes y solicita aprobaciones en el portal. Comparte textos desde el plan.",
        "Unter Zugänge lassen sich mehrere Domains zuweisen. Im Kundenportal teilst du Monatsberichte und holst Freigaben ein. Texte teilst du über den Redaktionsplan.",
        "Alocă domenii în Acces. Publică rezumate și solicită aprobări în portalul clientului. Distribuie texte din plan.",
      ),
      t(
        "W przeglądzie projektu znajdziesz osobne czaty z klientem i zespołem. Zadania są wewnętrzne.",
        "Project overview now has separate team and client chats. Tasks are internal.",
        "El resumen separa el chat interno del chat con el cliente. Las tareas son internas.",
        "Die Übersicht trennt den Teamchat vom Kundenchat. Aufgaben bleiben intern.",
        "În prezentare, chatul echipei este separat de cel cu clientul. Sarcinile sunt interne.",
      ),
    ],
  },
  {
    version: "1.0.5",
    date: "2026-12-22",
    changes: (t: T) => [
      t(
        "Na karcie klienta znajdziesz zakładkę „Zadania” z liczbą zadań i listą dla tego klienta.",
        "The Tasks tab on each client page shows the task count and list for that client.",
        "La pestaña Tareas de cada cliente muestra el número y la lista de sus tareas.",
        "Der Reiter „Aufgaben“ im Kundenprofil zeigt die Anzahl und die Liste der Aufgaben dieses Kunden.",
        "Fila Sarcini din profilul clientului afișează numărul și lista sarcinilor acestuia.",
      ),
    ],
  },
  {
    version: "1.0.4",
    date: "2026-12-22",
    changes: (t: T) => [
      t(
        "W modułach Content i Linki zewnętrzne wybierzesz klientów według firmy. Każdy moduł ma teraz siedem statusów.",
        "Filter clients by company in Content and Backlinks. Each module now has seven statuses.",
        "Filtra los clientes por empresa en Contenido y Enlaces externos. Cada módulo tiene ahora siete estados.",
        "In Content und Backlinks lassen sich Kunden nach Firma filtern. Jedes Modul hat jetzt sieben Statusoptionen.",
        "Filtrează clienții după firmă în Conținut și Linkuri externe. Fiecare modul are acum șapte stări.",
      ),
    ],
  },
  {
    version: "1.0.3",
    date: "2026-12-22",
    changes: (t: T) => [
      t(
        "Loga firm pojawiają się w filtrze na górnym pasku i w tabeli klientów.",
        "Company logos appear in the top bar filter and the client table.",
        "Los logotipos de las empresas aparecen en el filtro de la barra superior y en la tabla de clientes.",
        "Firmenlogos erscheinen im Filter der oberen Leiste und in der Kundentabelle.",
        "Siglele firmelor apar în filtrul din bara de sus și în tabelul de clienți.",
      ),
    ],
  },
  {
    version: "1.0.2",
    date: "2026-12-22",
    changes: (t: T) => [
      t(
        "Na kartach zadań widać logo firmy. Termin, skrócone nazwisko wykonawcy i czas pracy mieszczą się w jednym wierszu.",
        "Task cards show the company logo, with the due date, abbreviated assignee name and tracked time in one row.",
        "Las tarjetas muestran el logo de la empresa y una fila con la fecha, el nombre abreviado del responsable y el tiempo registrado.",
        "Aufgabenkarten zeigen das Firmenlogo sowie Frist, Kurzname und Arbeitszeit in einer Zeile.",
        "Cardurile afișează sigla firmei, iar termenul, numele prescurtat și timpul lucrat apar pe un singur rând.",
      ),
    ],
  },
  {
    version: "1.0.1",
    date: "2026-12-22",
    changes: (t: T) => [
      t(
        "Karty na tablicy pokazują łączny czas pracy. Zespół uruchamia licznik po otwarciu zadania.",
        "Board cards show total time worked. The team starts the timer in task details.",
        "Las tarjetas muestran el tiempo total. El equipo inicia el cronómetro al abrir la tarea.",
        "Die Karten zeigen die gesamte Arbeitszeit. Das Team startet den Timer in den Aufgabendetails.",
        "Cardurile afișează timpul total de lucru. Echipa pornește cronometrul din detaliile sarcinii.",
      ),
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-22",
    changes: (t: T, external: boolean) => [
      t(
        "Na karcie klienta widać CMS i technologie strony.",
        "The client page shows the CMS and website technologies.",
        "La ficha del cliente muestra el CMS y las tecnologías del sitio.",
        "Das Kundenprofil zeigt CMS und Website-Technologien.",
        "Profilul clientului afișează CMS-ul și tehnologiile site-ului.",
      ),
      t(
        "W zadaniach klienta sprawdzisz postęp wdrożenia i pakietu miesięcznego.",
        "Client tasks show onboarding and monthly package progress.",
        "Las tareas muestran el progreso inicial y del paquete mensual.",
        "Kundenaufgaben zeigen den Fortschritt beim Onboarding und im Monatspaket.",
        "Sarcinile arată progresul inițial și al pachetului lunar.",
      ),
      t(
        "Plan treści i optymalizacje podstron można filtrować według miesiąca i statusu.",
        "Filter content and page optimizations by month and status.",
        "Filtra contenidos y optimizaciones por mes y estado.",
        "Inhalte und Seitenoptimierungen lassen sich nach Monat und Status filtern.",
        "Filtrează conținutul și optimizările după lună și stare.",
      ),
      ...(external
        ? []
        : [
            t(
              "Tablica ma szersze kolumny. Po otwarciu zadania możesz uruchomić licznik i odznaczać punkty listy kontrolnej.",
              "The board has wider columns. Open a task to start the timer and check off items.",
              "El tablero tiene columnas más anchas. Abre una tarea para iniciar el cronómetro y marcar pasos.",
              "Das Board hat breitere Spalten. In der Aufgabe kannst du den Timer starten und Punkte abhaken.",
              "Panoul are coloane mai late. Deschide o sarcină pentru a porni cronometrul și a bifa pașii.",
            ),
            t(
              "Nowe zadania trafiają do opiekuna klienta. Wykonawcę możesz zmienić w zadaniu.",
              "New tasks go to the account manager. You can reassign them in task details.",
              "Las tareas se asignan al responsable del cliente. Puedes reasignarlas en los detalles.",
              "Neue Aufgaben gehen an den Kundenbetreuer. Du kannst sie in der Aufgabe neu zuweisen.",
              "Sarcinile noi revin responsabilului de client. Le poți realoca în detalii.",
            ),
            t(
              "W formularzu klienta możesz dodać 4 zadania startowe z 40 punktami.",
              "The client form can create 4 onboarding tasks with 40 steps.",
              "El formulario del cliente permite crear 4 tareas iniciales con 40 pasos.",
              "Im Kundenformular kannst du 4 Startaufgaben mit 40 Schritten anlegen.",
              "Formularul clientului permite crearea a 4 sarcini inițiale cu 40 de pași.",
            ),
            t(
              "Analityka zbiera pomiary z sześciu źródeł. W linkach zewnętrznych sprawdzisz, ile zostało z budżetu.",
              "Record metrics from six sources in Analytics. Backlinks show your remaining budget.",
              "Registra métricas de seis fuentes en Analítica. Consulta el presupuesto restante en Enlaces externos.",
              "Erfasse Kennzahlen aus sechs Quellen in Analysen. Backlinks zeigen das Restbudget.",
              "Înregistrează date din șase surse în Analiză. Linkurile externe arată bugetul rămas.",
            ),
          ]),
    ],
  },
];

const current = releases[0].version;
const heading = (t: T) =>
  t(
    "Lista zmian",
    "Changelog",
    "Historial de cambios",
    "Änderungsverlauf",
    "Istoric modificări",
  );
const versionLabel = (t: T) =>
  t("Wersja", "Version", "Versión", "Version", "Versiune");

export function VersionButton({
  t,
  email,
  open,
}: {
  t: T;
  email: string;
  open: () => void;
}) {
  const key = "crm.releases.seen." + email;
  const [unread, setUnread] = useState(
    () => localStorage.getItem(key) !== current,
  );
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null)
        setUnread(localStorage.getItem(key) !== current);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  const label =
    versionLabel(t) +
    " " +
    current +
    " · " +
    heading(t) +
    (unread
      ? " · " +
        t("Nowości", "What's new", "Novedades", "Neuigkeiten", "Noutăți")
      : "");
  return (
    <button
      className="version-button"
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      onClick={() => {
        open();
        setUnread(false);
        localStorage.setItem(key, current);
      }}
    >
      <History aria-hidden="true" />
      {unread && <i aria-hidden="true" />}
    </button>
  );
}

export function Changelog({
  t,
  lang,
  external,
}: {
  t: T;
  lang: Lang;
  external: boolean;
}) {
  return (
    <div className="changelog">
      <h2>{heading(t)}</h2>
      {releases.map(({ version, date, changes }) => (
        <section key={version}>
          <div className="split">
            <h3>
              {versionLabel(t)} {version}
            </h3>
            <time dateTime={date}>
              {asDate(date).toLocaleDateString(lang, { dateStyle: "long" })}
            </time>
          </div>
          <ul>
            {changes(t, external).map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
