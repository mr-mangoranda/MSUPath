import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

interface ModalDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalDialog({ open, title, subtitle, onClose, children }: ModalDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.classList.remove("no-scroll");
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#021811]/75 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-dialog-title"
        className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl border border-[#d5a62e]/35 bg-gradient-to-b from-white to-[#fcfaf6] p-6 shadow-[0_34px_90px_rgba(2,16,11,0.45)] sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 right-6 left-6 h-[3px] rounded-b bg-gradient-to-r from-[#087a56] via-[#d5a62e] to-[#6b0f24]"
        />
        <div className="flex items-start justify-between gap-4 border-b border-[#dfd8cb] pb-4">
          <div>
            {subtitle && (
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#6b0f24] uppercase">
                {subtitle}
              </p>
            )}
            <h2
              id="modal-dialog-title"
              className="font-editorial mt-1 text-2xl font-bold tracking-tight text-[#043927]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#dfd8cb] bg-white text-[#043927] transition-colors hover:border-[#087a56] hover:bg-[#f4efe6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
