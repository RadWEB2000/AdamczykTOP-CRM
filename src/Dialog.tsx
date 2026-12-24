import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    // showModal() focuses the close button, and React's autoFocus runs too early.
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog" data-lenis-prevent>
        <button className="plain dismiss" aria-label="×" onClick={close}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
