import type { Lang, T } from "./model";

export type Section = { heading: string; body: string };
export type OfferContent = {
  author: string;
  sections: Section[];
  subject?: string;
  email?: string;
};

export function startingSections(t: T): Section[] {
  return [
    {
      heading: t(
        "Cel współpracy",
        "Our goal",
        "Objetivo",
        "Unser Ziel",
        "Obiectiv",
      ),
      body: t(
        "Zależy nam, by z Google trafiało do Państwa więcej osób gotowych do zakupu lub rozmowy. Wspólnie wybierzemy najważniejsze produkty i usługi oraz ustalimy, jak mierzyć liczbę zamówień lub zapytań.",
        "We want people searching Google for your products or services to land on the right page. We’ll focus on searches that lead to enquiries or sales.",
        "Queremos que las personas que buscan sus productos o servicios en Google lleguen a la página adecuada. Nos centraremos en las búsquedas que generan contactos o ventas.",
        "Wer Ihre Produkte oder Leistungen bei Google sucht, soll direkt auf die passende Seite gelangen. Wir konzentrieren uns auf Suchanfragen, die zu Anfragen oder Käufen führen.",
        "Vrem ca persoanele care vă caută produsele sau serviciile pe Google să ajungă direct la pagina potrivită. Ne vom concentra pe căutările care duc la solicitări sau vânzări.",
      ),
    },
    {
      heading: t(
        "Od czego zaczniemy",
        "First steps",
        "Primeros pasos",
        "Erste Schritte",
        "Primii pași",
      ),
      body: t(
        "Sprawdzimy, na jakie pytania klientów strona już odpowiada w Google i które podstrony trudno znaleźć. Po audycie otrzymają Państwo listę poprawek z uzasadnieniem i kolejnością wdrożenia.",
        "We’ll check which pages appear on Google and where visitors leave. The audit will give you a prioritised list of changes.",
        "Revisaremos qué páginas aparecen en Google y dónde se van los visitantes. Tras la auditoría recibirá una lista de cambios por orden de prioridad.",
        "Wir prüfen, welche Seiten Google anzeigt und wo Besucher abspringen. Nach dem Audit erhalten Sie eine priorisierte Liste der Änderungen.",
        "Verificăm ce pagini apar în Google și unde pleacă vizitatorii. După audit, primiți o listă de modificări în ordinea priorității.",
      ),
    },
    {
      heading: t(
        "Kolejne miesiące",
        "Ongoing work",
        "Próximos meses",
        "Folgemonate",
        "Lunile următoare",
      ),
      body: t(
        "Zaczniemy od podstron, które często pojawiają się w Google, ale rzadko przyciągają klientów. Poprawimy tytuły, opisy i linki wewnętrzne. Co miesiąc pokażemy, jak zmieniła się liczba wejść z Google i co warto zrobić dalej.",
        "Each month we’ll select pages to improve and tailor their content to customers’ questions. Our report will cover completed work, Google traffic and next month’s plan.",
        "Cada mes elegiremos páginas y adaptaremos el contenido a las preguntas de los clientes. El informe incluirá el trabajo realizado, el tráfico de Google y el plan del mes siguiente.",
        "Jeden Monat passen wir ausgewählte Seiten an die Fragen Ihrer Kunden an. Im Bericht zeigen wir umgesetzte Maßnahmen, Zugriffe aus Google und den Plan für den nächsten Monat.",
        "În fiecare lună alegem pagini și adaptăm conținutul la întrebările clienților. Raportul va include activitățile realizate, traficul din Google și planul pentru luna următoare.",
      ),
    },
  ];
}

export function extraSections(t: T): Section[] {
  return [
    {
      heading: t(
        "Priorytety dla sklepu",
        "Store priorities",
        "Prioridades de la tienda",
        "Shop-Prioritäten",
        "Prioritățile magazinului",
      ),
      body: t(
        "Proponujemy zacząć od kategorii z dostępnymi produktami i największym potencjałem sprzedaży. Porównamy zapytania klientów z nazwami kategorii, uzupełnimy opisy i ułatwimy przejście z poradników do konkretnych produktów.",
        "We suggest starting with in-stock categories with the best sales potential. We’ll compare search terms with category names, improve descriptions and link guides to relevant products.",
        "Proponemos empezar por las categorías con existencias y mayor potencial de venta. Compararemos las búsquedas con los nombres de las categorías, mejoraremos las descripciones y enlazaremos las guías con los productos.",
        "Wir empfehlen verfügbare Produkte mit hohem Umsatzpotenzial. Wir vergleichen Suchanfragen mit Kategorienamen, ergänzen Beschreibungen und verlinken Ratgeber mit passenden Produkten.",
        "Propunem să începem cu categoriile cu produse în stoc și potențial de vânzare. Comparăm căutările cu numele categoriilor, completăm descrierile și adăugăm linkuri din ghiduri către produse.",
      ),
    },
    {
      heading: t(
        "Jak zmierzymy efekty",
        "Measuring results",
        "Medición de resultados",
        "Erfolgsmessung",
        "Măsurarea rezultatelor",
      ),
      body: t(
        "W Google Search Console sprawdzimy, jak często klienci widzą i klikają wyniki prowadzące do wybranych podstron. Jeśli sklep rejestruje transakcje w GA4, porównamy też liczbę zamówień i przychody z bezpłatnych wyników wyszukiwania.",
        "Google Search Console will show impressions and clicks for selected pages. If the store tracks transactions in GA4, we’ll also compare orders and revenue from organic search.",
        "Mediremos impresiones y clics en Google Search Console. Si la tienda registra transacciones en GA4, compararemos también los pedidos e ingresos de la búsqueda orgánica.",
        "In Google Search Console prüfen wir Impressionen und Klicks. Wenn der Shop Transaktionen in GA4 erfasst, vergleichen wir auch Bestellungen und Umsatz aus der organischen Suche.",
        "În Google Search Console urmărim afișările și clicurile. Dacă magazinul înregistrează tranzacții în GA4, comparăm și comenzile și veniturile din căutarea organică.",
      ),
    },
    {
      heading: t(
        "Następny krok",
        "Next step",
        "Próximo paso",
        "Nächster Schritt",
        "Pasul următor",
      ),
      body: t(
        "Prosimy o wskazanie dwóch lub trzech najważniejszych obszarów oferty. Na spotkaniu wybierzemy pierwsze podstrony do analizy, ustalimy termin rozpoczęcia prac i podzielimy zadania między zespoły.",
        "Please name two or three priority areas. At our meeting we’ll select the first pages to review, agree a start date and assign responsibilities.",
        "Indiquen dos o tres prioridades. En la reunión elegiremos las primeras páginas que analizaremos, fijaremos la fecha de inicio y repartiremos las tareas.",
        "Bitte nennen Sie zwei bis drei Schwerpunkte. Im Gespräch wählen wir die ersten Seiten für die Analyse aus und klären Starttermin und Aufgabenverteilung.",
        "Vă rugăm să indicați două sau trei priorități. La întâlnire vom alege primele pagini pentru analiză și vom stabili data de începere și responsabilitățile.",
      ),
    },
  ];
}

// The ranges are internal PLN guidance. Only a price entered by the author is quoted.
export const packages = [
  { name: "No 1", budget: "800–900", chars: 5000, pages: 4 },
  { name: "No 2", budget: "901–1 500", chars: 10000, pages: 6 },
  { name: "No 3", budget: "2 500", chars: 20000, pages: 10 },
  { name: "No Up+", budget: "2 500+" },
  { name: "No Custom", budget: "" },
  { name: "No 1 E-com", budget: "2 100–3 500", chars: 10000, pages: 6 },
  { name: "No 2 E-com", budget: "3 500–4 500", chars: 20000, pages: 10 },
  { name: "No Up+ E-com", budget: "4 500+" },
];

export function packageDescription(
  p: (typeof packages)[number],
  lang: Lang,
  t: T,
) {
  if (!p.chars) return "";
  const chars = p.chars.toLocaleString(lang);
  return t(
    `Co miesiąc przygotujemy ${chars} znaków treści i zoptymalizujemy ${p.pages} podstron.`,
    `Each month we’ll write ${chars} characters of content and optimise ${p.pages} pages.`,
    `Cada mes redactaremos ${chars} caracteres de contenido y optimizaremos ${p.pages} páginas.`,
    `Monatlich erstellen wir ${chars} Zeichen Text und optimieren ${p.pages} Seiten.`,
    `Lunar vom scrie ${chars} de caractere de conținut și vom optimiza ${p.pages} pagini.`,
  );
}

export type Proposal = {
  company: string;
  title: string;
  recipient: string;
  domain: string;
  author: string;
  validity: string;
  sections: Section[];
  scope: string;
  items: {
    name: string;
    description: string;
    detail: string;
    amount: string;
  }[];
  totals: { period: string; label: string; amount: string }[];
  tax: string;
  terms: string;
  notes: string;
};

export function emailTemplate(p: Proposal, t: T) {
  const target = p.domain || p.recipient;
  const costs = p.totals
    .map((row) => row.label + " · " + row.amount)
    .join("\n");
  return {
    subject: [p.title, target].filter(Boolean).join(" – "),
    email: [
      t("Dzień dobry,", "Hello,", "Buenos días,", "Guten Tag,", "Bună ziua,"),
      t(
        `w załączniku przesyłam ofertę współpracy SEO${target ? " dla " + target : ""}. W dokumencie znajdą Państwo proponowany zakres prac i wycenę.`,
        `Please find the SEO proposal${target ? " for " + target : ""} attached. It covers the proposed work and pricing.`,
        `Adjunto la propuesta SEO${target ? " para " + target : ""} con el alcance del trabajo y el presupuesto.`,
        `Anbei erhalten Sie das SEO-Angebot${target ? " für " + target : ""} mit Leistungsumfang und Preisen.`,
        `Vă trimit în anexă oferta SEO${target ? " pentru " + target : ""}, cu serviciile propuse și prețurile aferente.`,
      ),
      [costs, p.tax, p.validity].join("\n"),
      t(
        "Które produkty lub usługi są teraz dla Państwa najważniejsze? Chętnie omówię priorytety podczas krótkiej rozmowy. Proszę o propozycję dogodnego terminu.",
        "Which products or services matter most to you right now? Please suggest a convenient time for a short call to discuss priorities.",
        "¿Qué productos o servicios son prioritarios? ¿Cuándo le vendría bien una breve llamada para comentarlos?",
        "Welche Produkte oder Leistungen haben für Sie derzeit Priorität? Wann hätten Sie Zeit für ein kurzes Gespräch?",
        "Ce produse sau servicii au prioritate? Când am putea discuta pe scurt despre ele?",
      ),
      [
        t(
          "Pozdrawiam,",
          "Best regards,",
          "Un saludo,",
          "Viele Grüße",
          "Cu stimă,",
        ),
        p.author,
        p.company,
      ]
        .filter(Boolean)
        .join("\n"),
    ].join("\n\n"),
  };
}
