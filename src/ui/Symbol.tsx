import type { UnitKind } from "../engine/types";
export function Symbol({
  kind,
  className = "",
}: {
  kind: UnitKind;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "brawler" ? (
        <>
          <path d="m12 7 8-3 8 3 4 9-3 10-5 4h-8l-5-4-3-10Z" fill="currentColor" fillOpacity=".16" />
          <path d="m10 14 5 3h10l5-3M15 22l2 3h6l2-3M4 34v-7l5-4m27 11v-7l-5-4M11 34h18" />
        </>
      ) : kind === "runner" ? (
        <>
          <path d="m28 3-9 13h10L12 37l5-15H7Z" fill="currentColor" fillOpacity=".22" />
          <path d="M5 28h6m15 3h8m-4-8h6" />
        </>
      ) : kind === "enforcer" ? (
        <>
          <path d="M20 4 33 10l-2 15-11 11L9 25 7 10Z" fill="currentColor" fillOpacity=".18" />
          <path d="m12 15 8 4 8-4m-13 9 5 5 5-5M4 14v12m32-12v12" />
        </>
      ) : (
        <>
          <path d="M6 16h8l3-4h10l3 4h6v6h-9l-4 8h-6l2-8h-7l-3 5H5l3-7H6Z" fill="currentColor" fillOpacity=".16" />
          <path d="M20 9h6m-6 8h7m5 10h4" />
        </>
      )}
    </svg>
  );
}
