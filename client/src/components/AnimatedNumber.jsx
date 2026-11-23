import { useEffect, useRef, useState } from 'react';

/**
 * AnimatedNumber
 * Smoothly counts from 0 up to target value with easing.
 * Supports suffixes and prefixes (e.g., '12.4K', '94%', '230+').
 */
export default function AnimatedNumber({ value, duration = 1200, className = '' }) {
  const [displayValue, setDisplayValue] = useState(value);
  const elementRef = useRef(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    // Parse numeric value and suffix/prefix
    const stringVal = String(value);
    const match = stringVal.match(/^([^0-9.]*)([0-9.]+)(.*)$/);

    if (!match) {
      setDisplayValue(value);
      return;
    }

    const [, prefix, numStr, suffix] = match;
    const targetNum = parseFloat(numStr);
    const isDecimal = numStr.includes('.');
    const decimalPlaces = isDecimal ? numStr.split('.')[1].length : 0;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          let startTime = null;

          const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            // Ease out cubic
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const currentNum = easeProgress * targetNum;

            setDisplayValue(
              `${prefix}${isDecimal ? currentNum.toFixed(decimalPlaces) : Math.round(currentNum)}${suffix}`
            );

            if (progress < 1) {
              requestAnimationFrame(animate);
            } else {
              setDisplayValue(value);
            }
          };

          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.2 }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => observer.disconnect();
  }, [value, duration]);

  return (
    <span ref={elementRef} className={`animated-number ${className}`}>
      {displayValue}
    </span>
  );
}
