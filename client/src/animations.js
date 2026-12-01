/**
 * CampusPulse AI — Global Animation Tokens & Framer Motion Variants
 * Crafted for premium responsiveness, accessible contrast, and smooth 60fps micro-interactions.
 */

// Durations based on design specification:
// Interactive feedback: 120–200ms
// Hover transitions: 180–280ms
// Dropdowns & tooltips: 150–250ms
// Modals & drawers: 220–350ms
// Page transitions: 200–350ms
// Scroll reveals: 350–650ms
// Decorative floating loops: 5–10s

export const easing = {
  standard: [0.22, 1, 0.36, 1], // ease-out quint-like smooth curve
  gentle: [0.25, 0.1, 0.25, 1],
  anticipate: [0.34, 1.56, 0.64, 1],
  smoothOut: [0.16, 1, 0.3, 1]
};

// 1. Fade in & Fade out
export const fadeIn = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.35, ease: easing.smoothOut }
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

export const fadeOut = {
  hidden: { opacity: 1 },
  visible: { opacity: 0, transition: { duration: 0.25 } }
};

// 2. Slide up & Slide down
export const slideUp = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    y: -14,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

export const slideDown = {
  hidden: { opacity: 0, y: -24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    y: 14,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

// Backwards-compatible alias for existing code
export const fadeUp = slideUp;

// 3. Slide left & Slide right
export const slideLeft = {
  hidden: { opacity: 0, x: 28 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    x: -20,
    transition: { duration: 0.25 }
  }
};

export const slideRight = {
  hidden: { opacity: 0, x: -28 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    x: 20,
    transition: { duration: 0.25 }
  }
};

// 4. Scale in & Scale out
export const scaleIn = {
  hidden: { opacity: 0, scale: 0.94 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.32, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

// 5. Staggered child animations
export const staggerChildren = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05
    }
  }
};

export const staggerFast = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02
    }
  }
};

export const staggerSlow = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.14,
      delayChildren: 0.1
    }
  }
};

// 6. Floating and gentle bobbing
export const floating = {
  initial: { y: 0 },
  animate: {
    y: [-6, 6, -6],
    transition: {
      duration: 6,
      repeat: Infinity,
      ease: 'easeInOut'
    }
  }
};

export const gentleBobbing = {
  initial: { y: 0 },
  animate: {
    y: [-3, 3, -3],
    transition: {
      duration: 4,
      repeat: Infinity,
      ease: 'easeInOut'
    }
  }
};

// 7. Soft pulse and breathing effects
export const softPulse = {
  initial: { scale: 1, opacity: 0.9 },
  animate: {
    scale: [1, 1.03, 1],
    opacity: [0.9, 1, 0.9],
    transition: {
      duration: 3.5,
      repeat: Infinity,
      ease: 'easeInOut'
    }
  }
};

// 8. Shimmer / Skeleton loading variants
export const shimmer = {
  initial: { x: '-100%' },
  animate: {
    x: '100%',
    transition: {
      repeat: Infinity,
      duration: 1.6,
      ease: 'linear'
    }
  }
};

// 9. Animated modal and drawer entrances
export const modalVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 16 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.28, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 10,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

export const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.24 } },
  exit: { opacity: 0, transition: { duration: 0.2 } }
};

export const drawerVariants = {
  hidden: { x: '-100%' },
  visible: {
    x: 0,
    transition: { duration: 0.32, ease: easing.smoothOut }
  },
  exit: {
    x: '-100%',
    transition: { duration: 0.25, ease: 'easeIn' }
  }
};

// 10. Dropdown expansion and collapse
export const dropdownVariants = {
  hidden: { opacity: 0, y: -8, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: easing.smoothOut }
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.96,
    transition: { duration: 0.15, ease: 'easeIn' }
  }
};

// 11. Toast notification
export const toastVariants = {
  hidden: { opacity: 0, y: -16, scale: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.24, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.96,
    transition: { duration: 0.18, ease: 'easeIn' }
  }
};

// 12. Accordion expansion
export const accordionVariants = {
  hidden: { opacity: 0, height: 0, overflow: 'hidden' },
  visible: {
    opacity: 1,
    height: 'auto',
    transition: { duration: 0.3, ease: easing.smoothOut }
  },
  exit: {
    opacity: 0,
    height: 0,
    transition: { duration: 0.22, ease: 'easeInOut' }
  }
};

// 13. Page transition
export const pageVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: easing.standard }
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: 'easeIn' }
  }
};

// 14. Interactive Button feedback
export const buttonPress = {
  rest: { scale: 1 },
  hover: { scale: 1.02, transition: { duration: 0.18, ease: 'easeOut' } },
  tap: { scale: 0.97, transition: { duration: 0.1 } }
};

// 15. Card elevation
export const cardHover = {
  rest: { y: 0, boxShadow: '0 12px 32px rgba(16, 21, 47, 0.07)' },
  hover: {
    y: -4,
    boxShadow: '0 20px 42px rgba(16, 21, 47, 0.12)',
    transition: { duration: 0.24, ease: easing.smoothOut }
  }
};

export const fadeInUp = slideUp;
export const fadeInDown = slideDown;
export const slideInLeft = slideLeft;
export const slideInRight = slideRight;
export const staggerContainer = staggerChildren;
export const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: easing.standard }
  }
};
export const pageTransition = pageVariants;
export const modalAnimation = modalVariants;
export const buttonHover = buttonPress;
export const scrollReveal = slideUp;
