/**
 * SeverityShape — Accessible shape + colour indicators
 *
 * WCAG 3 / colourblind accessibility:
 *   Circle   = Good / Low / Safe      (green tones)
 *   Square   = Moderate / Bearable     (amber/yellow tones)
 *   Triangle = Poor / Tricky / High    (red/orange tones)
 *
 * Shape conveys meaning independently of colour, so users with
 * any form of colour vision deficiency can still differentiate severity.
 */

export type SeverityLevel = "good" | "bearable" | "tricky";
export type ShapeType = "circle" | "square" | "triangle";

export function getShapeForSeverity(severity: SeverityLevel): ShapeType {
  switch (severity) {
    case "good": return "circle";
    case "bearable": return "square";
    case "tricky": return "triangle";
    default: return "circle";
  }
}

export function getShapeLabel(shape: ShapeType): string {
  switch (shape) {
    case "circle": return "Good";
    case "square": return "Moderate";
    case "triangle": return "Poor";
  }
}

interface SeverityShapeProps {
  severity: SeverityLevel;
  size?: number;
  className?: string;
  showLabel?: boolean;
  color?: string;
}

const SEVERITY_COLORS: Record<SeverityLevel, string> = {
  good: "var(--severity-good-accent, #41b59e)",
  bearable: "var(--severity-bearable-accent, #f7ad7b)",
  tricky: "var(--severity-tricky-accent, #e86c4f)",
};

export function SeverityShape({ severity, size = 16, className = "", showLabel = false, color }: SeverityShapeProps) {
  const shape = getShapeForSeverity(severity);
  const fillColor = color || SEVERITY_COLORS[severity];
  const label = severity.charAt(0).toUpperCase() + severity.slice(1);

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} role="img" aria-label={`${label} severity`}>
      <ShapeIcon shape={shape} color={fillColor} size={size} />
      {showLabel && <span className="text-xs font-medium capitalize">{severity}</span>}
    </span>
  );
}

export function ShapeIcon({ shape, color, size = 16, className = "" }: { shape: ShapeType; color: string; size?: number; className?: string }) {
  if (shape === "circle") {
    return (
      <span
        className={`inline-block rounded-full flex-shrink-0 ${className}`}
        style={{ backgroundColor: color, width: size, height: size }}
        aria-hidden="true"
      />
    );
  }
  if (shape === "square") {
    return (
      <span
        className={`inline-block rounded-sm flex-shrink-0 ${className}`}
        style={{ backgroundColor: color, width: size, height: size }}
        aria-hidden="true"
      />
    );
  }
  // triangle
  return (
    <span
      className={`inline-block flex-shrink-0 ${className}`}
      style={{
        backgroundColor: color,
        width: size,
        height: size,
        clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
      }}
      aria-hidden="true"
    />
  );
}

/**
 * SeverityShapeLegend — renders a compact legend explaining the shape system
 */
export function SeverityShapeLegend({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-xs text-gray-500 ${className}`} aria-label="Severity shapes: circle means good, square means moderate, triangle means poor">
      <span className="flex items-center gap-1">
        <ShapeIcon shape="circle" color="#41b59e" size={10} /> Good
      </span>
      <span className="flex items-center gap-1">
        <ShapeIcon shape="square" color="#f7ad7b" size={10} /> Moderate
      </span>
      <span className="flex items-center gap-1">
        <ShapeIcon shape="triangle" color="#e86c4f" size={10} /> Poor
      </span>
    </div>
  );
}
