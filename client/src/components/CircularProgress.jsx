import { motion } from 'framer-motion';

/**
 * CircularProgress — SVG circular progress-ring animation.
 * Accessible, responsive, with smooth fill easing and customizable stroke colors.
 */
export default function CircularProgress({
  value = 0, // 0 to 100
  size = 110,
  strokeWidth = 9,
  color = 'var(--primary)',
  trackColor = 'var(--surface-beige)',
  label = '',
  sublabel = ''
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedValue = Math.min(Math.max(value, 0), 100);
  const strokeDashoffset = circumference - (clampedValue / 100) * circumference;

  return (
    <div
      className="circular-progress-wrap"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clampedValue}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label={label || `${clampedValue}% progress`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {/* Animated fill */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="circular-progress-label">
        <strong>{clampedValue}%</strong>
        {sublabel && <small>{sublabel}</small>}
      </div>
    </div>
  );
}
