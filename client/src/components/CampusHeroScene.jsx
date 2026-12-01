import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { BookOpen, GraduationCap, Laptop, Sparkles } from 'lucide-react';

const CampusHeroCanvas = lazy(() => import('./CampusHeroCanvas'));

function SceneFallback() {
  return (
    <div className="campus-scene-fallback" aria-hidden="true">
      <div className="scene-fallback-glow" />
      <span className="scene-fallback-cap"><GraduationCap size={46} /></span>
      <span className="scene-fallback-book"><BookOpen size={42} /></span>
      <span className="scene-fallback-laptop"><Laptop size={36} /></span>
      <Sparkles className="scene-fallback-sparkle" size={18} />
    </div>
  );
}

export default function CampusHeroScene() {
  const stageRef = useRef(null);
  const [canAnimate, setCanAnimate] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    setCanAnimate(!prefersReducedMotion && !hasCoarsePointer);

    if (!stageRef.current) return undefined;
    if (!('IntersectionObserver' in window)) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting);
    }, { rootMargin: '120px' });

    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="campus-hero-scene"
      ref={stageRef}
      role="img"
      aria-label="Floating 3D graduation cap, book, and laptop"
    >
      {canAnimate && isVisible ? (
        <Suspense fallback={<SceneFallback />}>
          <CampusHeroCanvas />
        </Suspense>
      ) : (
        <SceneFallback />
      )}
    </div>
  );
}
