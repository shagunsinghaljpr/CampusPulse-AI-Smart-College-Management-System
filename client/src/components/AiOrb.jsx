import { motion } from 'framer-motion';

/**
 * AiOrb — distinctive 3D-looking AI visual identity.
 * Features layered radial gradients, idle breathing, thinking ripple rings,
 * listening pulse, responding equalizer waveform, and beige/olive glow.
 */
export default function AiOrb({ state = 'idle', size = 80, onClick }) {
  // state: 'idle' | 'listening' | 'thinking' | 'responding' | 'error' | 'completed'

  const isThinking = state === 'thinking';
  const isResponding = state === 'responding';
  const isListening = state === 'listening';
  const isError = state === 'error';

  return (
    <div
      className={`ai-orb-container state-${state}`}
      style={{ width: size, height: size }}
      onClick={onClick}
      role="status"
      aria-label={`AI Assistant status: ${state}`}
    >
      {/* Outer ambient glow */}
      <div className="ai-orb-glow" />

      {/* Gentle expanding ripple rings while thinking */}
      {isThinking && (
        <>
          <motion.div
            className="ai-orb-ring ring-1"
            initial={{ scale: 0.8, opacity: 0.8 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.div
            className="ai-orb-ring ring-2"
            initial={{ scale: 0.8, opacity: 0.8 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 2, delay: 0.65, repeat: Infinity, ease: 'easeOut' }}
          />
        </>
      )}

      {/* Listening pulse wave */}
      {isListening && (
        <motion.div
          className="ai-orb-ring ring-listening"
          animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0.2, 0.6] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Main 3D Sphere */}
      <motion.div
        className="ai-orb-sphere"
        animate={
          isThinking
            ? { scale: [0.95, 1.05, 0.95], rotate: [0, 180, 360] }
            : isResponding
            ? { scale: [1, 1.06, 0.98, 1] }
            : isListening
            ? { scale: [1, 1.08, 1] }
            : { scale: [0.98, 1.02, 0.98] } // gentle breathing
        }
        transition={
          isThinking
            ? { duration: 4, repeat: Infinity, ease: 'linear' }
            : isResponding
            ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 5, repeat: Infinity, ease: 'easeInOut' }
        }
      >
        {/* Core highlight reflection for realistic 3D depth */}
        <div className="ai-orb-core-specular" />

        {/* Dynamic center icon or waveform when speaking */}
        {isResponding && (
          <div className="ai-orb-waveform" aria-hidden="true">
            <span className="wave-bar bar-1" />
            <span className="wave-bar bar-2" />
            <span className="wave-bar bar-3" />
            <span className="wave-bar bar-4" />
          </div>
        )}
      </motion.div>
    </div>
  );
}
