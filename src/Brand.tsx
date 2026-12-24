export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 32 26">
        <path fill="#121527" d="M0 26 15 0h8L8 26z" />
        <path fill="#3848ed" d="M10 26 25 0h7L17 26z" />
        <path fill="#9ca4e5" d="M20 26 32 6v20z" />
      </svg>
      <span>
        Adamczyk<b>.TOP</b>
      </span>
    </span>
  );
}

export const logos: Record<string, string> = {
  "3mindset": "/3Mindset.png",
  "Baltic Digital": "/baltic-digital-dark.png",
};

export function CompanyLogo({
  company,
  compact = false,
}: {
  company: string;
  compact?: boolean;
}) {
  const src = logos[company];
  return (
    <span
      className={compact ? "firm-mark" : "firm-logo"}
      data-company={company}
      title={company}
      aria-hidden={compact || undefined}
    >
      {src ? (
        <img src={src} alt={company} draggable={false} />
      ) : company === "Adamczyk.TOP" ? (
        <Brand />
      ) : (
        company
      )}
    </span>
  );
}
