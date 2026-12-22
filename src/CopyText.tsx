import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import type { T } from "./model";
export function CopyText({ text, t }: { text: string; t: T }) {
  const [state, set] = useState(0);
  useEffect(() => {
    set(0);
  }, [text]);
  return (
    <button
      type="button"
      className="btn"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set(1);
        } catch {
          set(2);
        }
      }}
    >
      {state === 1 ? <Check size={16} /> : <Copy size={16} />}
      {state === 1
        ? t("Skopiowano", "Copied", "Copiado", "Kopiert", "Copiat")
        : state === 2
          ? t(
              "Zaznacz i skopiuj ręcznie",
              "Copy manually",
              "Copia manualmente",
              "Manuell kopieren",
              "Copiază manual",
            )
          : t("Kopiuj", "Copy", "Copiar", "Kopieren", "Copiază")}
    </button>
  );
}
