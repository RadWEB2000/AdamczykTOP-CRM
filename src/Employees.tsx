import { useState } from "react";
import {
  CalendarClock,
  ChevronRight,
  CircleCheck,
  ListTodo,
  Mail,
  Pencil,
  Plus,
  Search,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import {
  colors,
  dayLabel,
  iso,
  isDone,
  noPosition,
  positionLabel,
  positionNames,
  roleName,
  statusLabels,
  type Client,
  type Lang,
  type T,
  type Task,
  type Workspace,
} from "./model";
import { CompanyLogo } from "./Brand";
import "./employees.css";

type Member = Workspace["users"][number];
type Props = {
  title: string;
  t: T;
  lang: Lang;
  users: Member[];
  company: string;
  me: string;
  projects: Client[];
  tasks: Task[];
  newTask: string;
  openTask: (task: Partial<Task>) => void;
  navigate: (path: string) => void;
  edit?: (item?: Member) => void;
};

function Avatar({ member }: { member: Member }) {
  const names = (member.name || member.email).trim().split(/\s+/);
  const initials =
    names[0][0] + (names.length > 1 ? names[names.length - 1][0] : "");
  return (
    <span
      aria-hidden="true"
      className="employee-avatar"
      data-position={member.position}
    >
      {initials.toUpperCase()}
    </span>
  );
}

export function Employees({
  title,
  t,
  lang,
  users,
  company,
  me,
  projects,
  tasks,
  newTask,
  openTask,
  navigate,
  edit,
}: Props) {
  const [query, search] = useState("");
  const [role, filter] = useState("");
  const [selected, select] = useState(me);
  const positions = positionNames(t);
  const roleText = (member: Member) =>
    member.position ? positions[member.position] : noPosition(t);
  const needle = query.trim().toLocaleLowerCase(lang);
  const people = users
    .filter(
      (u) =>
        u.role !== "client" &&
        (!company || u.companies.includes(company)) &&
        (!role || (u.position || "none") === role) &&
        [u.name, u.email, roleText(u)].some((value) =>
          value.toLocaleLowerCase(lang).includes(needle),
        ),
    )
    .sort(
      (a, b) =>
        Number(b.email === me) - Number(a.email === me) ||
        a.name.localeCompare(b.name, lang),
    );
  const person = people.find((u) => u.email === selected) || people[0];
  const find = t(
    "Imię, nazwisko lub e-mail",
    "Search by name or email",
    "Buscar por nombre o correo",
    "Name oder E-Mail suchen",
    "Caută după nume sau e-mail",
  );
  return (
    <>
      <header className="employees-heading">
        <h1>{title}</h1>
        {edit && (
          <button className="btn primary" onClick={() => edit()}>
            <UserRoundPlus size={18} />
            {t(
              "Dodaj pracownika",
              "Add employee",
              "Añadir empleado",
              "Mitarbeiter hinzufügen",
              "Adaugă angajat",
            )}
          </button>
        )}
      </header>
      <div className="employees">
        <section className="card employee-directory">
          <h2>
            {t("Zespół", "Team", "Equipo", "Team", "Echipă")}{" "}
            <em>{people.length}</em>
          </h2>
          <div className="employee-filters">
            <div>
              <Search size={16} />
              <input
                type="search"
                aria-label={find}
                placeholder={find}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <select
              aria-label={positionLabel(t)}
              value={role}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">
                {t(
                  "Wszystkie role",
                  "All roles",
                  "Todos los roles",
                  "Alle Rollen",
                  "Toate rolurile",
                )}
              </option>
              {Object.entries(positions).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
              <option value="none">{noPosition(t)}</option>
            </select>
          </div>
          <div className="employee-list">
            {people.map((member) => (
              <button
                key={member.email}
                aria-pressed={member === person}
                onClick={() => select(member.email)}
              >
                <Avatar member={member} />
                <span className="grow">
                  <strong>{member.name}</strong>
                  <small>{roleText(member)}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </section>
        {person ? (
          <Profile
            key={person.email}
            {...{
              person,
              t,
              lang,
              projects,
              tasks,
              newTask,
              openTask,
              navigate,
              edit,
            }}
          />
        ) : (
          <section className="card empty">
            <p>
              {t(
                "Nie znaleziono pracowników.",
                "No employees found.",
                "No se encontraron empleados.",
                "Keine Mitarbeiter gefunden.",
                "Niciun angajat găsit.",
              )}
            </p>
            {(query || role) && (
              <button
                className="link"
                onClick={() => {
                  search("");
                  filter("");
                }}
              >
                {t(
                  "Wyczyść filtry",
                  "Clear filters",
                  "Borrar filtros",
                  "Filter löschen",
                  "Resetează filtrele",
                )}
              </button>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function Profile({
  person,
  t,
  lang,
  projects,
  tasks,
  newTask,
  openTask,
  navigate,
  edit,
}: Omit<Props, "users" | "me" | "title" | "company"> & { person: Member }) {
  const [view, setView] = useState<"open" | "overdue" | "done" | "clients">(
    "open",
  );
  const [limit, setLimit] = useState(10);
  const today = iso();
  const clients = projects.filter(
    (c) => c.manager === person.email || c.specialist === person.email,
  );
  const first =
    clients[0] || projects.find((c) => person.companies.includes(c.company));
  const projectNames = new Map(projects.map((c) => [c.id, c.name]));
  const assigned = tasks.filter((task) => task.owner === person.email);
  const active = assigned.filter((task) => !isDone(task.status));
  const late = active.filter((task) => task.due < today);
  const finished = assigned.filter((task) => isDone(task.status)).reverse();
  const labels = statusLabels(t);
  const groups = [
    [
      "open",
      t("Otwarte", "Open", "Abiertas", "Offen", "Deschise"),
      ListTodo,
      active,
    ],
    [
      "overdue",
      t("Po terminie", "Overdue", "Vencidas", "Überfällig", "Întârziate"),
      CalendarClock,
      late,
    ],
    [
      "done",
      t("Ukończone", "Done", "Finalizadas", "Erledigt", "Finalizate"),
      CircleCheck,
      finished,
    ],
    [
      "clients",
      t("Klienci", "Clients", "Clientes", "Kunden", "Clienți"),
      UsersRound,
      clients,
    ],
  ] as const;
  const items = view === "open" ? active : view === "overdue" ? late : finished;
  const count = view === "clients" ? clients.length : items.length;
  const roles = positionNames(t);
  const editLabel = t("Edytuj", "Edit", "Editar", "Bearbeiten", "Editează");
  return (
    <section className="card employee-profile">
      <div className="employee-info">
        <Avatar member={person} />
        <div className="grow">
          <h2>{person.name}</h2>
          <div className="row">
            <span className="position" data-position={person.position}>
              {person.position ? roles[person.position] : noPosition(t)}
            </span>
            <small>{roleName(t, person.role)}</small>
          </div>
        </div>
        {edit && (
          <button
            className="circle"
            aria-label={editLabel + " · " + person.name}
            title={editLabel}
            onClick={() => edit(person)}
          >
            <Pencil size={16} />
          </button>
        )}
      </div>
      <div className="employee-contact">
        <a
          href={
            "mailto:" + encodeURIComponent(person.email).replace("%40", "@")
          }
        >
          <Mail size={16} />
          {person.email}
        </a>
        <div className="employee-firms">
          {person.companies.map((f) => (
            <span key={f}>
              <i className="firm-dot" data-company={f} />
              {f}
            </span>
          ))}
        </div>
      </div>
      <div className="employee-metrics">
        {groups.map(([key, label, Icon, rows]) => (
          <button
            key={key}
            data-view={key}
            aria-pressed={view === key}
            onClick={() => {
              setView(key);
              setLimit(10);
            }}
          >
            <span>
              <Icon size={16} />
              {label}
            </span>
            <b>{rows.length}</b>
          </button>
        ))}
      </div>
      <div className="split employee-subhead">
        <h3>
          {view === "clients"
            ? t(
                "Przypisani klienci",
                "Assigned clients",
                "Clientes asignados",
                "Zugewiesene Kunden",
                "Clienți alocați",
              )
            : t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini")}
        </h3>
        {view !== "clients" && first && (
          <button
            className="link"
            onClick={() => openTask({ owner: person.email, client: first.id })}
          >
            <Plus size={16} />
            {newTask}
          </button>
        )}
      </div>
      {view === "clients"
        ? clients.slice(0, limit).map((c) => (
            <button
              className="employee-row"
              key={c.id}
              onClick={() => navigate("client/" + c.id)}
            >
              <CompanyLogo compact company={c.company} />
              <span className="grow">
                <strong>{c.name}</strong>
                <small>{c.domain}</small>
              </span>
              <span>
                {[
                  c.manager === person.email && roles.account_manager,
                  c.specialist === person.email && roles.seo,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <ChevronRight size={15} />
            </button>
          ))
        : items.slice(0, limit).map((task) => (
            <button
              className="employee-row employee-task"
              key={task.id}
              onClick={() => openTask(task)}
            >
              <i style={{ background: colors[task.status] }} />
              <span className="grow">
                <strong>{task.title}</strong>
                <small>
                  {projectNames.get(task.client)} · {labels[task.status]}
                </small>
              </span>
              <time
                dateTime={task.due}
                className={
                  task.due < today && !isDone(task.status) ? "late" : ""
                }
              >
                {task.due.slice(0, 4) === today.slice(0, 4)
                  ? dayLabel(task.due, lang)
                  : task.due}
              </time>
              <ChevronRight size={15} />
            </button>
          ))}
      {!count && (
        <p className="empty">
          {view === "clients"
            ? t(
                "Brak przypisanych klientów.",
                "No assigned clients.",
                "Sin clientes asignados.",
                "Keine zugewiesenen Kunden.",
                "Niciun client alocat.",
              )
            : t(
                "Brak zadań w tym widoku.",
                "No tasks in this view.",
                "No hay tareas en esta vista.",
                "Keine Aufgaben in dieser Ansicht.",
                "Nu sunt sarcini în această vizualizare.",
              )}
        </p>
      )}
      {count > limit && (
        <button
          className="link employee-more"
          onClick={() => setLimit(limit + 10)}
        >
          {t(
            "Pokaż więcej",
            "Show more",
            "Mostrar más",
            "Mehr anzeigen",
            "Arată mai multe",
          )}{" "}
          ({count - limit})
        </button>
      )}
    </section>
  );
}
