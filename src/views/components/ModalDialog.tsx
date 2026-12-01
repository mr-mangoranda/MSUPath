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
      className="fixed inset-0 z-50 grid place-items-center bg-[#031f17]/70 p-4 backdrop-blur-xs"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-dialog-title"
        className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-lg border border-[#d8e4da] bg-white p-6 shadow-2xl sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#d8e4da] pb-4">
          <div>
            {subtitle && (
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[#087a56] uppercase">
                {subtitle}
              </p>
            )}
            <h2
              id="modal-dialog-title"
              className="mt-1 text-xl font-bold tracking-tight text-[#064e3b]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#d8e4da] text-[#064e3b] transition-colors hover:bg-[#f2f6f2]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
