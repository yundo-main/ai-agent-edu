type Props = {
  span?: number;
  rows?: number;
  tone?: "light" | "dark" | "ghost";
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/** 12컬럼 벤토 그리드의 칸 하나 */
export default function BentoCard({ span = 3, rows, tone = "light", className = "", style, children }: Props) {
  const toneClass = tone === "light" ? "" : tone;
  return (
    <div
      className={`card ${toneClass} ${className}`.trim()}
      style={{ gridColumn: `span ${span}`, gridRow: rows ? `span ${rows}` : undefined, ...style }}
    >
      {children}
    </div>
  );
}
