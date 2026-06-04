'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const LETTERS = 'MARKETING OS'.split('')

export function LoadingScreen() {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 2200)
    return () => clearTimeout(t)
  }, [])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black select-none"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        >
          {/* Logo mark */}
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
            className="w-14 h-14 rounded-[18px] bg-white flex items-center justify-center mb-8"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="black">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </motion.div>

          {/* Animated title letters */}
          <div className="flex items-center gap-0 overflow-hidden mb-5">
            {LETTERS.map((char, i) => (
              <motion.span
                key={i}
                className={[
                  'text-[22px] font-semibold tracking-[0.12em] text-white',
                  char === ' ' ? 'w-3' : '',
                ].join(' ')}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.4,
                  delay: 0.3 + i * 0.04,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
              >
                {char === ' ' ? ' ' : char}
              </motion.span>
            ))}
          </div>

          {/* Divider line */}
          <motion.div
            className="h-px bg-white/20 mb-5"
            initial={{ width: 0 }}
            animate={{ width: 160 }}
            transition={{ duration: 0.8, delay: 0.8, ease: [0.4, 0, 0.2, 1] }}
          />

          {/* Dots */}
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-1 h-1 rounded-full bg-white/40"
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: [0, 1, 0.3], scale: [0, 1, 0.8] }}
                transition={{
                  duration: 1,
                  delay: 1.1 + i * 0.15,
                  repeat: Infinity,
                  repeatDelay: 0.4,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
