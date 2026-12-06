import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, GraduationCap, Laptop, Sparkles } from 'lucide-react';

const CampusHeroCanvas = lazy(() => import('./CampusHeroCanvas'));

function canCreateWebGL2Context() {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch (error) {
    console.warn('Campus hero 3D is unavailable; using the static scene.', error);
    return false;
  }
}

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

class SceneErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn('Campus hero 3D failed; using the static scene.', error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export default function CampusHeroScene() {
  const stageRef = useRef(null);
  const [canAnimate, setCanAnimate] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const handleWebGLUnavailable = useCallback(() => setCanAnimate(false), []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const shouldAnimate = !prefersReducedMotion && !hasCoarsePointer;
    setCanAnimate(shouldAnimate && canCreateWebGL2Context());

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
          <SceneErrorBoundary fallback={<SceneFallback />}>
            <CampusHeroCanvas onWebGLUnavailable={handleWebGLUnavailable} />
          </SceneErrorBoundary>
        </Suspense>
      ) : (
        <SceneFallback />
      )}
    </div>
  );
}
