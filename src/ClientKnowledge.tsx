import { useEffect, useState } from "react";
import { BookOpen, FileText, Folder, Pencil, Plus } from "lucide-react";
import { api, message, type T, type Client, type Doc } from "./model";
import { Dialog } from "./Dialog";
import { Article, PageEditor } from "./forms";
import { useRequest } from "./projects";

type Link = Pick<Doc, "id" | "title" | "folder">;
type Page = Link & { body: string; revision: number };

export function ClientKnowledge({
  client,
  external,
  t,
}: {
  client: Client;
  external: boolean;
  t: T;
}) {
  const path = "portal/" + client.id + "/knowledge";
  const [pages, setPages] = useState<Link[]>();
  const [selected, select] = useState<number>();
  const [page, show] = useState<Page>();
  const [editor, edit] = useState<Page | "new">();
  const [version, refresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const { busy, run, error, fail } = useRequest(t);
  const active = pages?.find((p) => p.id === selected)?.id ?? pages?.[0]?.id;

  useEffect(() => {
    let current = true;
    setLoadError("");
    api<Link[]>(path)
      .then((rows) => {
        if (current) setPages(rows);
      })
      .catch((e) => {
        if (current) setLoadError(message(t, e));
      });
    return () => {
      current = false;
    };
  }, [path, version]);

  useEffect(() => {
    if (!active) return;
    let current = true;
    setLoadError("");
    api<Page>(path + "/" + active)
      .then((row) => {
        if (current) show(row);
      })
      .catch((e) => {
        if (current) setLoadError(message(t, e));
      });
    return () => {
      current = false;
    };
  }, [path, active]);

  function close() {
    edit(undefined);
    fail("");
  }
  function reload(id?: number) {
    close();
    select(id);
    setPages(undefined);
    show(undefined);
    refresh((v) => v + 1);
  }

  if (!pages)
    return loadError ? (
      <p role="alert">{loadError}</p>
    ) : (
      <div className="loading" />
    );
  const existing = editor === "new" ? undefined : editor;
  const add = t(
    "Nowa strona",
    "New page",
    "Nueva página",
    "Neue Seite",
    "Pagină nouă",
  );
  const folders = [...new Set(pages.map((row) => row.folder))];
  return (
    <div className="client-knowledge">
      {!external && (
        <div className="split">
          <strong>
            {t(
              "Materiały dla klienta",
              "Client resources",
              "Recursos del cliente",
              "Kundenunterlagen",
              "Materiale pentru client",
            )}{" "}
            · {client.domain}
          </strong>
          <button className="btn primary" onClick={() => edit("new")}>
            <Plus size={16} />
            {add}
          </button>
        </div>
      )}
      {!pages.length ? (
        <section className="card knowledge-empty">
          <BookOpen size={28} />
          <h2>
            {t(
              "Brak opublikowanych materiałów",
              "No published resources",
              "No hay materiales publicados",
              "Keine veröffentlichten Inhalte",
              "Nu există materiale publicate",
            )}
          </h2>
          <small>{client.domain}</small>
        </section>
      ) : (
        <div className="library">
          <section className="card knowledge-index">
            {folders.map((folder) => (
              <div key={folder}>
                <h4 className="row">
                  <Folder size={15} />
                  {folder}
                </h4>
                {pages
                  .filter((p) => p.folder === folder)
                  .map((p) => (
                    <button
                      type="button"
                      className={"result" + (active === p.id ? " active" : "")}
                      key={p.id}
                      aria-current={active === p.id ? "page" : undefined}
                      onClick={() => select(p.id)}
                    >
                      <FileText size={17} />
                      {p.title}
                    </button>
                  ))}
              </div>
            ))}
          </section>
          <section className="card article">
            {loadError ? (
              <p role="alert">{loadError}</p>
            ) : page && page.id === active ? (
              <>
                <div className="split">
                  <h2>{page.title}</h2>
                  {!external && (
                    <button
                      className="circle"
                      aria-label={t(
                        "Edytuj",
                        "Edit",
                        "Editar",
                        "Bearbeiten",
                        "Editează",
                      )}
                      onClick={() => edit(page)}
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                </div>
                <Article text={page.body} />
              </>
            ) : (
              <div className="loading" />
            )}
          </section>
        </div>
      )}
      {!external && editor && (
        <Dialog
          close={() => {
            if (!busy) close();
          }}
        >
          <PageEditor
            t={t}
            kind="doc"
            item={existing}
            folders={folders}
            busy={busy}
            domain={client.domain}
            submit={(values) =>
              run(async () => {
                if (existing) {
                  await api(
                    path + "/" + existing.id,
                    { ...values, revision: existing.revision },
                    "PUT",
                  );
                  reload(existing.id);
                } else reload(await api<number>(path, values));
              })
            }
            remove={
              existing
                ? () =>
                    run(async () => {
                      await api(
                        path +
                          "/" +
                          existing.id +
                          "?revision=" +
                          existing.revision,
                        undefined,
                        "DELETE",
                      );
                      reload();
                    })
                : undefined
            }
          />
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </div>
  );
}
