import { api, type Session } from "./model";
import { grants, identity } from "./GoogleAgenda";

const services = {
  calendar: ["www", "calendar.events"],
  chat: [
    "chat",
    "chat.spaces.readonly chat.messages.readonly chat.messages.create",
  ],
  gtm: ["tagmanager", "tagmanager.readonly"],
  business: ["mybusinessaccountmanagement", "business.manage"],
  drive: ["www", "drive.file"],
};
type Service = keyof typeof services;
export function prepareGoogle(session: Session) {
  if (
    session.demo ||
    !session.googleId ||
    identity() ||
    document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]',
    )
  )
    return;
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  document.head.append(script);
}
export function linked(s: Session, service: Service) {
  return (
    (grants.get(s.user!.email + "/write/" + service)?.until || 0) > Date.now()
  );
}
async function authorize(s: Session, service: Service) {
  const email = s.user!.email,
    key = email + "/write/" + service;
  if (linked(s, service)) return grants.get(key)!.token;
  const oauth = identity();
  if (s.demo || !s.googleId || !oauth)
    throw Error(
      "Połączenie z Google niedostępne. Sprawdź konfigurację i spróbuj ponownie.",
    );
  return new Promise<string>((resolve, reject) => {
    const error = () =>
      reject(
        Error(
          "Sprawdź konto Google, uprawnienia i zezwolenie na wyskakujące okna.",
        ),
      );
    oauth
      .initTokenClient({
        client_id: s.googleId,
        login_hint: email,
        include_granted_scopes: false,
        scope:
          "openid email " +
          services[service][1]
            .split(" ")
            .map((x) => "https://www.googleapis.com/auth/" + x)
            .join(" "),
        error_callback: error,
        callback: async (r) => {
          if (r.error || !r.access_token) return error();
          try {
            const account = await fetch(
              "https://www.googleapis.com/oauth2/v3/userinfo",
              {
                headers: { Authorization: "Bearer " + r.access_token },
                redirect: "error",
              },
            );
            if (
              !account.ok ||
              (await account.json()).email.toLowerCase() !== email.toLowerCase()
            )
              return error();
            const grant = {
              token: r.access_token,
              until: Date.now() + r.expires_in * 1000 - 30000,
            };
            grants.set(key, grant);
            if (service === "calendar") grants.set(email + "/calendar", grant);
            resolve(grant.token);
          } catch {
            error();
          }
        },
      })
      .requestAccessToken();
  });
}
export async function call<T>(
  s: Session,
  service: Service,
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  location = false,
): Promise<T> {
  const token = await authorize(s, service);
  try {
    await api("google/quota/" + service, {});
  } catch {
    throw Error("Brak dostępu lub wyczerpany dzienny limit CRM.");
  }
  const host =
    location && service === "business"
      ? "mybusinessbusinessinformation"
      : services[service][0];
  const res = await fetch("https://" + host + ".googleapis.com/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
    redirect: "error",
  });
  if (res.status === 401) grants.delete(s.user!.email + "/write/" + service);
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Limit Google. Spróbuj później."
        : "Google (" +
            res.status +
            "). Sprawdź uprawnienia, konfigurację API i podane dane.",
    );
  return res.status === 204 ? (undefined as T) : res.json();
}
