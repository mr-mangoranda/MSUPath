import { UNIPATH_ASSETS } from "../../models/catalogModel";

interface BrandMarkProps {
  light?: boolean;
  subtitle?: string;
  onClick?: () => void;
}

export function BrandMark({
  light = false,
  subtitle = "YOUR FUTURE · YOUR PATH",
  onClick,
}: BrandMarkProps) {
  const content = (
    <>
      <img
        src={UNIPATH_ASSETS.technology}
        alt=""
        className={`h-7 w-7 shrink-0 ${light ? "brightness-0 invert" : ""}`}
      />
      <span className="flex flex-col text-left leading-none">
        <strong
          className={`text-xl font-bold tracking-tight whitespace-nowrap ${
            light ? "text-white" : "text-[#064e3b]"
          }`}
        >
          MSUPath
        </strong>
        {subtitle && (
          <small
            className={`mt-1 text-[9px] font-semibold tracking-[0.13em] whitespace-nowrap ${
              light ? "text-[#bcd1c2]" : "text-[#62716a]"
            }`}
          >
            {subtitle}
          </small>
        )}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-2 focus-visible:outline-[#d5a62e]"
        aria-label="MSUPath home"
      >
        {content}
      </button>
    );
  }

  return <div className="inline-flex items-center gap-2.5 shrink-0">{content}</div>;
}
