import { useEffect, useState, type FormEvent } from "react";
import { Checklist, type Check } from "./Checklist";
import { TimePanel } from "./tracking";
import { Bold, Heading2, List, SquareCheck, Trash2 } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  type T,
  type User,
  type Workspace,
  type Client,
  billingLabels,
  billingTitle,
  type Doc,
  type Task,
  type Lang,
  languages,
  positionNames,
  positionLabel,
  noPosition,
  teamMemberName,
  api,
  message,
  colors,
  iso,
  statusLabels,
  taskCategories,
  taskOrder,
} from "./model";

export type Actions = {
  t: T;
  data: Workspace;
  user: User;
  busy: boolean;
  lang: Lang;
  save: (url: string, data?: unknown, method?: string) => Promise<void>;
};
const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
const name = (t: T) =>
  t("Imię i nazwisko", "Full name", "Nombre completo", "Name", "Nume");
const body = (t: T) =>
  t("Opis", "Description", "Descripción", "Beschreibung", "Descriere");
const title = (t: T) => t("Tytuł", "Title", "Título", "Titel", "Titlu");
const customer = (t: T) => t("Klient", "Client", "Cliente", "Kunde", "Client");
const edit = (t: T) => t("Edytuj", "Edit", "Editar", "Bearbeiten", "Editează");

export function Remove({ onRemove, t }: { onRemove: () => void; t: T }) {
  const label = t("Usuń", "Delete", "Eliminar", "Löschen", "Șterge");
  return (
    <button
      type="button"
      className="circle danger"
      title={label}
      aria-label={label}
      onClick={() => {
        if (
          confirm(
            t(
              "Czy na pewno usunąć?",
              "Confirm deletion?",
              "¿Eliminar?",
              "Wirklich löschen?",
              "Confirmi ștergerea?",
            ),
          )
        )
          onRemove();
      }}
    >
      <Trash2 size={16} />
    </button>
  );
}
export function Submit({
  t,
  busy,
  remove,
  label,
}: {
  t: T;
  busy: boolean;
  remove?: () => void;
  label?: string;
}) {
  return (
    <div className="row submit">
      {remove && <Remove onRemove={remove} t={t} />}
      <button disabled={busy} className="btn primary">
        {label ?? t("Zapisz", "Save", "Guardar", "Speichern", "Salvează")}
      </button>
    </div>
  );
}
export function AccessForm({
  data,
  save,
  t,
  busy,
  item,
  employeeCompany,
}: Actions & { item?: Workspace["users"][number]; employeeCompany?: string }) {
  const [role, set] = useState<string>(item?.role || "staff");
  const [domains, setDomains] = useState(item?.domains || []);
  const domainTitle = t("Domeny", "Domains", "Dominios", "Domains", "Domenii");
  const [firms, selectFirms] = useState(
    item?.companies || (employeeCompany ? [employeeCompany] : []),
  );
  const firmsChanged =
    item &&
    role === "staff" &&
    (firms.length !== item.companies.length ||
      firms.some((f) => !item.companies.includes(f)));
  const firmTitle = t("Firmy", "Companies", "Empresas", "Firmen", "Companii");
  return (
    <form
      onSubmit={(e) => {
        const f = fields(e);
        if (item && role === "client")
          save("users/domains", { email: item.email, domains }, "PUT");
        else if (item)
          save(
            "users/employee",
            {
              email: item.email,
              position: f.position || null,
              companies: firmsChanged ? firms : undefined,
            },
            "PUT",
          );
        else
          save("users", {
            ...f,
            position: role === "staff" ? f.position || null : undefined,
            companies: role === "staff" ? firms : [],
            domains: role === "client" ? domains : [],
          });
      }}
    >
      {item ? (
        <h2>
          {role === "client"
            ? domainTitle
            : role === "admin"
              ? "Administrator"
              : t(
                  "Pracownik",
                  "Employee",
                  "Empleado",
                  "Mitarbeiter",
                  "Angajat",
                )}{" "}
          · {item.name}
        </h2>
      ) : (
        <>
          {" "}
          <h2>
            {employeeCompany !== undefined
              ? t(
                  "Dodaj pracownika",
                  "Add employee",
                  "Añadir empleado",
                  "Mitarbeiter hinzufügen",
                  "Adaugă angajat",
                )
              : t(
                  "Nadaj dostęp",
                  "Grant access",
                  "Dar acceso",
                  "Zugriff geben",
                  "Acordă acces",
                )}
          </h2>
          <label>
            {name(t)}
            <input name="name" required maxLength={240} />
          </label>
          <label>
            Google e-mail
            <input type="email" name="email" required />
          </label>
          {employeeCompany !== undefined ? (
            <input type="hidden" name="role" value="staff" />
          ) : (
            <label>
              {t(
                "Typ konta",
                "Account type",
                "Tipo de cuenta",
                "Kontotyp",
                "Tipul contului",
              )}
              <select
                name="role"
                value={role}
                onChange={(e) => set(e.target.value)}
              >
                <option value="staff">
                  {t(
                    "Pracownik",
                    "Employee",
                    "Empleado",
                    "Mitarbeiter",
                    "Angajat",
                  )}
                </option>
                <option value="client">{customer(t)}</option>
              </select>
            </label>
          )}
        </>
      )}
      {role !== "client" && (
        <label>
          {positionLabel(t)}
          <select
            name="position"
            aria-label={positionLabel(t)}
            defaultValue={item?.position || ""}
          >
            <option value="">{noPosition(t)}</option>
            {Object.entries(positionNames(t)).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <small className="position-hint">
            {t(
              "Rola opisuje obowiązki. Nie zmienia uprawnień ani dostępu do firm.",
              "This role describes responsibilities. It does not change permissions or company access.",
              "El rol describe las funciones. No cambia los permisos ni el acceso a empresas.",
              "Die Rolle beschreibt die Aufgaben. Rechte und Firmenzugriff bleiben unverändert.",
              "Rolul descrie responsabilitățile. Permisiunile și accesul la firme rămân neschimbate.",
            )}
          </small>
        </label>
      )}
      {role === "staff" && (
        <fieldset className="assign">
          <legend>{firmTitle}</legend>
          {data.companies.map((f) => (
            <label key={f} className="row">
              <input
                type="checkbox"
                checked={firms.includes(f)}
                onChange={() =>
                  selectFirms(
                    firms.includes(f)
                      ? firms.filter((x) => x !== f)
                      : [...firms, f],
                  )
                }
              />
              <i className="firm-dot" data-company={f} />
              {f}
            </label>
          ))}
        </fieldset>
      )}
      {role === "client" && (
        <fieldset className="assign domain-list">
          <legend>{domainTitle}</legend>
          {data.clients.map((c) => (
            <label key={c.id} className="row">
              <input
                type="checkbox"
                checked={domains.includes(c.id)}
                onChange={(e) =>
                  setDomains(
                    e.target.checked
                      ? [...domains, c.id]
                      : domains.filter((id) => id !== c.id),
                  )
                }
              />
              <span>
                {c.domain}
                <small>
                  {c.name} · {c.company}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <Submit
        t={t}
        busy={
          busy ||
          (role === "staff" && !firms.length) ||
          (role === "client" && !domains.length)
        }
      />
    </form>
  );
}
export function ClientForm({
  item: c,
  data,
  companies,
  company,
  user,
  save,
  t,
  busy,
  demo,
}: Actions & {
  item?: Client;
  companies: string[];
  company: string;
  demo: boolean;
}) {
  const [firm, setFirm] = useState(c?.company || company || companies[0]);
  const [onboard, setOnboard] = useState(false);
  const team = data.users.filter(
    (u) => u.role !== "client" && u.companies.includes(firm),
  );
  const contacts = (preferred: "seo" | "account_manager") =>
    [...team]
      .sort(
        (a, b) =>
          Number(b.position === preferred) - Number(a.position === preferred),
      )
      .map((u) => (
        <option key={u.email} value={u.email}>
          {teamMemberName(t, u)}
        </option>
      ));
  return (
    <form
      onSubmit={(e) => {
        const f = fields(e);
        save("clients", {
          ...c,
          ...f,
          manager: f.manager || null,
          specialist: f.specialist || null,
        });
      }}
    >
      <h2>
        {c
          ? edit(t) + " · " + c.name
          : t(
              "Dodaj klienta",
              "Add client",
              "Añadir cliente",
              "Kunde hinzufügen",
              "Adaugă client",
            )}
      </h2>
      <div className="pair">
        <label>
          {customer(t)}
          <input name="name" defaultValue={c?.name} required maxLength={240} />
        </label>
        <label>
          {t("Domena", "Domain", "Dominio", "Domain", "Domeniu")}
          <input
            name="domain"
            defaultValue={c?.domain}
            placeholder="example.com"
            pattern="[^/ ]+"
          />
        </label>
      </div>
      <div className="pair">
        <label>
          {t("Firma", "Company", "Empresa", "Firma", "Companie")}
          <select
            name="company"
            value={firm}
            onChange={(e) => setFirm(e.target.value)}
          >
            {companies.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          {t(
            "Opiekun klienta (Customer Service)",
            "Account manager",
            "Responsable",
            "Kundenbetreuer",
            "Responsabil client",
          )}
          <select
            key={firm}
            name="manager"
            defaultValue={
              c && c.company === firm ? c.manager || "" : user.email
            }
          >
            <option value="">—</option>
            {contacts("account_manager")}
          </select>
        </label>
      </div>
      <label>
        {t(
          "Specjalista SEO",
          "SEO specialist",
          "Especialista SEO",
          "SEO-Spezialist",
          "Specialist SEO",
        )}
        <select
          key={firm}
          name="specialist"
          defaultValue={c?.company === firm ? c.specialist || "" : ""}
        >
          <option value="">—</option>
          {contacts("seo")}
        </select>
      </label>
      <div className="pair">
        <label>
          {t(
            "Osoba kontaktowa",
            "Contact person",
            "Contacto",
            "Kontaktperson",
            "Persoană de contact",
          )}
          <input name="contact" defaultValue={c?.contact} />
        </label>
        <label>
          E-mail
          <input type="email" name="email" defaultValue={c?.email} />
        </label>
      </div>
      <label>
        {t(
          "Język komunikacji",
          "Communication language",
          "Idioma de comunicación",
          "Sprache",
          "Limba de comunicare",
        )}
        <select name="lang" defaultValue={c?.lang}>
          {Object.entries(languages).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        {billingTitle(t)}
        <select name="billing" defaultValue={c?.billing || ""}>
          {Object.entries(billingLabels(t)).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          CMS
          <input
            list="cms-options"
            name="cms"
            defaultValue={c?.cms}
            maxLength={100}
            placeholder="WordPress"
          />
        </label>
        <datalist id="cms-options">
          {[
            "WordPress",
            "PrestaShop",
            "Shopify",
            "Shoper",
            "Magento",
            "Webflow",
            "Drupal",
            "Joomla",
            "Wix",
            "Headless",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
        <label>
          {t(
            "Technologie (po przecinku)",
            "Technologies (comma separated)",
            "Tecnologías (con comas)",
            "Technologien (mit Kommas)",
            "Tehnologii (cu virgule)",
          )}
          <input
            name="technologies"
            defaultValue={c?.technologies}
            maxLength={1000}
            placeholder="WooCommerce, PHP, GA4"
          />
        </label>
      </div>
      <div className="onboard-option">
        <label className="row">
          <input
            type="checkbox"
            checked={onboard}
            onChange={(e) => setOnboard(e.target.checked)}
          />
          {t(
            "Dodaj brakujące zadania startowe",
            "Add missing onboarding tasks",
            "Añadir tareas iniciales pendientes",
            "Fehlende Startaufgaben anlegen",
            "Adaugă sarcini inițiale lipsă",
          )}
        </label>
        <small>
          Onboarding ·{" "}
          {t(
            "4 zadania, 40 punktów",
            "4 tasks, 40 steps",
            "4 tareas, 40 pasos",
            "4 Aufgaben, 40 Schritte",
            "4 sarcini, 40 pași",
          )}
        </small>
        {onboard && (
          <label>
            {t(
              "Termin onboardingu",
              "Onboarding due date",
              "Fecha límite",
              "Frist",
              "Termen",
            )}
            <input
              type="date"
              name="onboarding"
              required
              defaultValue={iso()}
            />
          </label>
        )}
      </div>
      {user.role === "admin" && !demo && (
        <details>
          <summary>Google Search Console · GA4</summary>
          <p>
            {t(
              "Zmiana źródła usuwa poprzednie statystyki. Po zapisie uruchom synchronizację.",
              "Changing sources clears old data. Sync after saving.",
              "Cambiar la fuente borra los datos. Sincroniza después.",
              "Quellenwechsel löscht Daten. Danach synchronisieren.",
              "Schimbarea sursei șterge datele. Sincronizează după salvare.",
            )}
          </p>
          <label>
            Search Console
            <input
              name="gsc"
              defaultValue={c?.gsc}
              placeholder="sc-domain:example.com"
            />
          </label>
          <label>
            GA4 Property ID
            <PropertyPicker value={c?.ga} />
          </label>
        </details>
      )}
      <Submit {...{ t, busy }} />
    </form>
  );
}
function PropertyPicker({ value }: { value?: string }) {
  const [items, set] = useState<{ name: string; id: string }[]>([]),
    [info, status] = useState("");
  return (
    <>
      <input
        list="ga-options"
        name="ga"
        defaultValue={value}
        pattern="[0-9]*"
        placeholder="123456789"
      />
      <datalist id="ga-options">
        {items.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </datalist>
      <button
        className="link"
        type="button"
        disabled={info === "…"}
        onClick={async () => {
          status("…");
          try {
            const list = await api<typeof items>("google/properties");
            set(list);
            status(
              list.length
                ? "Wybierz usługę w polu GA4"
                : "Brak dostępnych usług",
            );
          } catch {
            status("Sprawdź Analytics Admin API i dostęp konta usługi");
          }
        }}
      >
        Pobierz listę usług GA4
      </button>
      <small>{info}</small>
    </>
  );
}
export function Article({ text }: { text: string }) {
  return (
    <div className="prose">
      <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>
        {text}
      </Markdown>
    </div>
  );
}
export function TaskForm({
  t,
  item: k,
  data,
  user,
  save,
  busy,
}: Actions & { item?: Partial<Task> }) {
  const [task, set] = useState({ title: k?.title || "", body: k?.body || "" });
  const member =
    !k?.id && k?.owner
      ? data.users.find((u) => u.email === k.owner)
      : undefined;
  const availableClients = member
    ? data.clients.filter((c) => member.companies.includes(c.company))
    : data.clients;
  const [selectedClient, selectClient] = useState(
    k?.client || data.clients[0]?.id,
  );
  const project = data.clients.find((c) => c.id === selectedClient);
  const firm = project?.company;
  const [assignee, assign] = useState(
    k?.owner || project?.manager || user.email,
  );
  const [status, setStatus] = useState(k?.status || 0);
  const [checks, setChecks] = useState<Check[] | null>(
    k?.totalChecks ? null : [],
  );
  const [dirty, mark] = useState(false);
  const [error, fail] = useState("");
  const [preview, show] = useState(!!k?.id && !!k.body);
  useEffect(() => {
    if (!k?.totalChecks || user.role === "client") return;
    let active = true;
    api<{ checks: Check[]; revision: number }>("tasks/" + k.id + "/plan")
      .then((p) => {
        if (!active) return;
        if (p.revision !== k.planRevision) throw Error("409");
        setChecks(p.checks);
      })
      .catch((e) => {
        if (active) fail(message(t, e));
      });
    return () => {
      active = false;
    };
  }, [k?.id]);
  const eligible = data.users.filter(
    (u) =>
      u.role !== "client" &&
      (u.role === "admin" || u.companies?.includes(firm || "")),
  );
  const original = k?.client === selectedClient && k?.owner;
  const historical = original && !eligible.some((u) => u.email === original);
  if (user.role === "client") return null;
  return (
    <form
      className="task-sheet"
      onSubmit={(e) => {
        const { category, ...f } = fields(e);
        save("tasks", {
          ...k,
          ...f,
          ...task,
          client: +f.client,
          status,
          plan:
            dirty || category !== (k?.category ?? "ongoing")
              ? {
                  category,
                  revision: k?.planRevision ?? 0,
                  checks: dirty ? checks : undefined,
                }
              : undefined,
        });
      }}
    >
      <div className="row task-path">
        <span style={{ background: colors[status] }} />
        {project?.name} /{" "}
        {k?.id
          ? "#" + k.id
          : t(
              "Nowe zadanie",
              "New task",
              "Nueva tarea",
              "Neue Aufgabe",
              "Sarcină nouă",
            )}
      </div>
      <div className="task-layout">
        <div className="task-title">
          {!k?.id && (
            <label>
              {t("Szablon", "Template", "Plantilla", "Vorlage", "Șablon")}
              <select
                defaultValue=""
                onChange={(e) => {
                  const d = data.pages.find((d) => d.id === +e.target.value);
                  set({ title: d?.title || "", body: d?.body || "" });
                }}
              >
                <option value="">—</option>
                {data.pages
                  .filter((d) => d.kind === "template")
                  .map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {k?.id ? (
            <textarea
              rows={1}
              aria-label={title(t)}
              required
              maxLength={240}
              value={task.title}
              onChange={(e) =>
                set({ ...task, title: e.target.value.replace(/[\r\n]+/g, " ") })
              }
            />
          ) : (
            <input
              aria-label={title(t)}
              placeholder={title(t)}
              required
              maxLength={240}
              value={task.title}
              onChange={(e) => set({ ...task, title: e.target.value })}
            />
          )}
        </div>
        <div className="task-sidebar">
          {k?.id && <TimePanel id={k.id} />}
          <div className="task-fields">
            <label>
              {t(
                "Kategoria",
                "Category",
                "Categoría",
                "Kategorie",
                "Categorie",
              )}
              <select name="category" defaultValue={k?.category ?? "ongoing"}>
                {Object.entries(taskCategories(t)).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                {customer(t)}
                <select
                  required
                  name="client"
                  value={selectedClient}
                  onChange={(e) => {
                    const id = +e.target.value;
                    const next = availableClients.find((c) => c.id === id);
                    selectClient(id);
                    assign(
                      member?.email ||
                        (k?.client === id && k.owner) ||
                        next?.manager ||
                        user.email,
                    );
                  }}
                >
                  {availableClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t(
                  "Przypisano do",
                  "Assigned to",
                  "Responsable",
                  "Zuständig",
                  "Responsabil",
                )}
                <select
                  name="owner"
                  value={
                    eligible.some((u) => u.email === assignee) ||
                    assignee === original
                      ? assignee
                      : user.email
                  }
                  onChange={(e) => assign(e.target.value)}
                >
                  {historical && (
                    <option
                      value={original || ""}
                      disabled={original !== assignee}
                    >
                      {original}
                    </option>
                  )}
                  {eligible.map((u) => (
                    <option value={u.email} key={u.email}>
                      {teamMemberName(t, u)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="pair">
              <label>
                Status
                <select
                  name="status"
                  value={status}
                  onChange={(e) => setStatus(+e.target.value)}
                >
                  {taskOrder.map((i) => (
                    <option value={i} key={i}>
                      {statusLabels(t)[i]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Termin", "Due date", "Fecha límite", "Frist", "Termen")}
                <input
                  required
                  name="due"
                  type="date"
                  defaultValue={k?.due || iso()}
                />
              </label>
            </div>
          </div>
        </div>
        <div className="task-body">
          <div className="split">
            <strong>{body(t)}</strong>
            <button
              type="button"
              className="link"
              disabled={!task.body}
              onClick={() => show(!preview)}
            >
              {preview
                ? edit(t)
                : t(
                    "Podgląd",
                    "Preview",
                    "Vista previa",
                    "Vorschau",
                    "Previzualizare",
                  )}
            </button>
          </div>
          {preview ? (
            <Article text={task.body} />
          ) : (
            <textarea
              aria-label={body(t)}
              rows={6}
              maxLength={50000}
              value={task.body}
              onChange={(e) => set({ ...task, body: e.target.value })}
            />
          )}
          <small>
            {t(
              "Zadanie i opis widzi tylko zespół.",
              "Only the team sees this task and description.",
              "Solo el equipo ve esta tarea y su descripción.",
              "Nur das Team sieht die Aufgabe und ihre Beschreibung.",
              "Doar echipa vede sarcina și descrierea.",
            )}
          </small>
          {error && <p className="error">{error}</p>}
          {checks && (
            <Checklist
              t={t}
              checks={checks}
              change={(items) => {
                mark(true);
                setChecks(items);
              }}
            />
          )}
        </div>
      </div>
      <Submit
        {...{ t, busy }}
        remove={
          k?.id ? () => save("tasks/" + k.id, undefined, "DELETE") : undefined
        }
      />
    </form>
  );
}
export function DocForm({
  item: d,
  kind,
  t,
  data,
  save,
  busy,
}: Actions & { item?: Doc; kind: Doc["kind"] }) {
  return (
    <PageEditor
      t={t}
      busy={busy}
      kind={kind}
      item={d}
      folders={data.pages.map((page) => page.folder)}
      submit={(fields) => save("pages", { id: d?.id, kind, ...fields })}
      remove={d ? () => save("pages/" + d.id, undefined, "DELETE") : undefined}
    />
  );
}

type PageFields = Pick<Doc, "title" | "folder" | "body">;

export function PageEditor({
  t,
  busy,
  kind,
  item: d,
  folders,
  domain,
  submit,
  remove,
}: {
  t: T;
  busy: boolean;
  kind: Doc["kind"];
  item?: PageFields;
  folders: string[];
  domain?: string;
  submit: (values: PageFields) => void;
  remove?: () => void;
}) {
  const [text, set] = useState(d?.body || ""),
    [preview, toggle] = useState(false);
  function insert(prefix: string, suffix = "") {
    const el = document.querySelector<HTMLTextAreaElement>("#editor")!;
    const a = el.selectionStart,
      b = el.selectionEnd;
    set(text.slice(0, a) + prefix + text.slice(a, b) + suffix + text.slice(b));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + prefix.length, b + prefix.length);
    });
  }
  return (
    <form
      onSubmit={(e) => {
        const { title, folder } = fields(e);
        submit({ title, folder, body: text });
      }}
    >
      <h2>
        {kind === "doc"
          ? t("Strona", "Page", "Página", "Seite", "Pagină")
          : t("Szablon", "Template", "Plantilla", "Vorlage", "Șablon")}
      </h2>
      {domain && (
        <small>
          {t(
            "Po zapisaniu stronę zobaczą klienci z dostępem do domeny",
            "Saving shares this page with clients who have access to",
            "Al guardar, verán la página los clientes con acceso a",
            "Nach dem Speichern sichtbar für Kunden mit Zugriff auf",
            "După salvare, pagina va fi vizibilă clienților cu acces la",
          )}{" "}
          <strong>{domain}</strong>.
        </small>
      )}
      <div className="pair">
        <label>
          {title(t)}
          <input
            name="title"
            defaultValue={d?.title}
            maxLength={240}
            required
          />
        </label>
        <label>
          Folder
          <input
            required
            name="folder"
            list="folders"
            maxLength={240}
            defaultValue={d?.folder || "SEO"}
          />
          <datalist id="folders">
            {[...new Set(folders)].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
        </label>
      </div>
      <div className="row editor">
        {!preview &&
          [Heading2, Bold, List, SquareCheck].map((Icon, i) => (
            <button
              type="button"
              key={i}
              onClick={() =>
                insert(["## ", "**", "- ", "- [ ] "][i], i === 1 ? "**" : "")
              }
            >
              <Icon size={18} />
            </button>
          ))}
        <button type="button" className="link" onClick={() => toggle(!preview)}>
          {preview
            ? edit(t)
            : t(
                "Podgląd",
                "Preview",
                "Vista previa",
                "Vorschau",
                "Previzualizare",
              )}
        </button>
      </div>
      {preview ? (
        <Article text={text} />
      ) : (
        <textarea
          id="editor"
          maxLength={kind === "doc" ? 100000 : 50000}
          value={text}
          onChange={(e) => set(e.target.value)}
          rows={11}
          placeholder="Markdown"
        />
      )}
      <Submit
        t={t}
        busy={busy || (!!domain && !text.trim())}
        label={
          domain && !d
            ? t(
                "Opublikuj",
                "Publish",
                "Publicar",
                "Veröffentlichen",
                "Publică",
              )
            : undefined
        }
        remove={remove}
      />
    </form>
  );
}
