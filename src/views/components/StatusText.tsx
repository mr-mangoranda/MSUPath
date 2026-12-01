import { CheckCircle2, Clock3, Archive } from "lucide-react";
import { PROGRAM_STATUS_LABELS } from "../../models/catalogModel";
import type { ProgramStatus } from "../../models/types";

interface StatusTextProps {
  status: ProgramStatus;
}

const STATUS_STYLES: Record<ProgramStatus, { text: string; icon: typeof CheckCircle2 }> = {
  verified: { text: "text-[#087a56]", icon: CheckCircle2 },
  pending_verification: { text: "text-[#92400e]", icon: Clock3 },
  archived: { text: "text-[#62716a]", icon: Archive },
};

export function StatusText({ status }: StatusTextProps) {
  const { text, icon: Icon } = STATUS_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {PROGRAM_STATUS_LABELS[status]}
    </span>
  );
}
