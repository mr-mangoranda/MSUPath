import { ModalDialog } from "./ModalDialog";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  isBusy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  isBusy = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  return (
    <ModalDialog open={open} title={title} onClose={onClose}>
      <p className="text-sm leading-relaxed text-[#5d6a64]">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#dfd8cb] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#17201c] transition-colors hover:bg-[#f4efe6] whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className="min-h-10 rounded-md bg-gradient-to-r from-[#800020] to-[#4a0817] px-4 py-2 text-xs font-semibold text-white transition-all hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
        >
          {isBusy ? "Processing..." : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
