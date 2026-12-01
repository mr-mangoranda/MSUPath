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
      <p className="text-sm leading-relaxed text-[#62716a]">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#d8e4da] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 rounded-md border border-[#d8e4da] px-4 py-2 text-xs font-semibold text-[#17251f] transition-colors hover:bg-[#f2f6f2] whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onConfirm}
          className="min-h-10 rounded-md bg-[#800020] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#600018] disabled:opacity-60 whitespace-nowrap"
        >
          {isBusy ? "Processing..." : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
