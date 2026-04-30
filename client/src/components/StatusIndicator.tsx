import { describeSeverity } from "@/lib/accessibilityHelpers";

type SeverityLevel = 'good' | 'moderate' | 'poor';

interface StatusIndicatorProps {
  level: SeverityLevel;
  value: string | number;
  unit?: string;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export function StatusIndicator({ level, value, unit = '', size = 'md', label }: StatusIndicatorProps) {
  const sizeClasses = {
    sm: 'w-16 h-16 text-base font-bold',
    md: 'w-20 h-20 text-base',
    lg: 'w-24 h-24 text-lg',
  };

  const textSizeClasses = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  const ariaLabel = label ? `${label}. ${describeSeverity(level, value, unit)}` : describeSeverity(level, value, unit);

  if (level === 'good') {
    return (
      <div 
        className={`${sizeClasses[size]} rounded-full bg-[#acd7bf] flex flex-col items-center justify-center text-[#05426a] font-bold shadow-lg`}
        role="img"
        aria-label={ariaLabel}
        data-testid={`indicator-${level}`}
      >
        <span className={textSizeClasses[size]} aria-hidden="true">{value}</span>
        {unit && <span className="text-base font-bold" aria-hidden="true">{unit}</span>}
      </div>
    );
  }

  if (level === 'moderate') {
    return (
      <div 
        className={`${sizeClasses[size]} bg-[#ffd762] flex flex-col items-center justify-center text-[#05426a] font-bold shadow-lg`}
        role="img"
        aria-label={ariaLabel}
        data-testid={`indicator-${level}`}
      >
        <span className={textSizeClasses[size]} aria-hidden="true">{value}</span>
        {unit && <span className="text-base font-bold" aria-hidden="true">{unit}</span>}
      </div>
    );
  }

  // Poor - Triangle (upside down triangle warning sign)
  const trianglePadding = {
    sm: 'w-20 h-20',
    md: 'w-28 h-28',
    lg: 'w-32 h-32',
  };

  return (
    <div 
      className={`${trianglePadding[size]} relative flex items-center justify-center`}
      role="img"
      aria-label={ariaLabel}
      data-testid={`indicator-${level}`}
    >
      <div 
        className="absolute inset-0 bg-[#c24b4c] shadow-lg"
        style={{
          clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
        }}
      />
      <div className="relative z-10 flex flex-col items-center justify-center text-white font-bold pt-3">
        <span className={textSizeClasses[size]} aria-hidden="true">{value}</span>
        {unit && <span className="text-base font-bold mt-0.5" aria-hidden="true">{unit}</span>}
      </div>
    </div>
  );
}

export function getSeverityLevel(
  value: number,
  thresholds: { good: number; moderate: number },
  lowerIsBetter: boolean = false
): SeverityLevel {
  if (lowerIsBetter) {
    if (value <= thresholds.good) return 'good';
    if (value <= thresholds.moderate) return 'moderate';
    return 'poor';
  }
  
  if (value >= thresholds.moderate) return 'poor';
  if (value >= thresholds.good) return 'moderate';
  return 'good';
}
