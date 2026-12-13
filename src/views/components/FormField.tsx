import type { ReactNode } from "react";

interface FormFieldProps {
  id: string;
  label: string;
  helperText?: string;
  optionalTag?: string;
  error?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  helperText,
  optionalTag,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-[#17201c]">
          {label}
        </label>
        {optionalTag && <span className="text-[11px] text-[#5d6a64]">{optionalTag}</span>}
      </div>
      {children}
      {helperText && <p className="text-[11px] leading-relaxed text-[#5d6a64]">{helperText}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#800020]">
          {error}
        </p>
      )}
    </div>
  );
}
