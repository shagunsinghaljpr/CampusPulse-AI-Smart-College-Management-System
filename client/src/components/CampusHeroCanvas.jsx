import { useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Center, Float, useGLTF } from '@react-three/drei';
import graduationCapUrl from '../assets/models/graduation/graduation-cap.glb';
import openBookUrl from '../assets/models/education/open-book.glb';
import laptopUrl from '../assets/models/technology/laptop.glb';

function FloatingModel({ source, position, scale, rotation, speed = 1.4 }) {
  const { scene } = useGLTF(source);
  const model = useMemo(() => scene.clone(true), [scene]);

  return (
    <Float speed={speed} rotationIntensity={0.16} floatIntensity={0.22}>
      <Center position={position}>
        <primitive object={model} scale={scale} rotation={rotation} />
      </Center>
    </Float>
  );
}

function ContextLossHandler({ onWebGLUnavailable }) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', onWebGLUnavailable);
    return () => canvas.removeEventListener('webglcontextlost', onWebGLUnavailable);
  }, [gl, onWebGLUnavailable]);

  return null;
}

export default function CampusHeroCanvas({ onWebGLUnavailable }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5.6], fov: 40 }}
      dpr={[1, 1.35]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
    >
      <ContextLossHandler onWebGLUnavailable={onWebGLUnavailable} />
      <ambientLight intensity={1.15} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} />
      <pointLight position={[-3, 1, 2]} intensity={1.3} color="#5794FF" />

      <FloatingModel
        source={graduationCapUrl}
        position={[-1.05, 0.48, 0]}
        scale={0.9}
        rotation={[0.2, -0.5, 0.12]}
        speed={1.1}
      />
      <FloatingModel
        source={openBookUrl}
        position={[0.95, 0.2, 0.1]}
        scale={0.64}
        rotation={[-0.22, 0.38, -0.08]}
      />
      <FloatingModel
        source={laptopUrl}
        position={[-0.05, -0.75, -0.15]}
        scale={0.72}
        rotation={[0.08, -0.24, 0.02]}
        speed={1.1}
      />

      <Float speed={1.1} rotationIntensity={0.3} floatIntensity={0.18}>
        <mesh position={[1.45, 0.92, -0.25]} scale={0.25}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#9867FF" metalness={0.34} roughness={0.3} />
        </mesh>
      </Float>
      <Float speed={1.2} rotationIntensity={0.2} floatIntensity={0.16}>
        <mesh position={[-1.62, -0.6, -0.35]} scale={0.16}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#5794FF" metalness={0.42} roughness={0.24} />
        </mesh>
      </Float>
    </Canvas>
  );
}
