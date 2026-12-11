import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { fmt } from './lib/calc'

export const spring = { type: 'spring' as const, stiffness: 420, damping: 38, mass: 0.9 }

/* ---------- bottom sheet ---------- */
export function Sheet({ open, onClose, title, children, action }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; action?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} />
          <motion.div className="sheet" role="dialog" aria-modal="true"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            dragSnapToOrigin
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose() }}>
            <div className="sheet-grip" />
            <div className="sheet-head">
              <h2>{title}</h2>
              <div className="flex">
                {action}
                <button className="btn btn-icon" onClick={onClose} aria-label="Zamknij"><X /></button>
              </div>
            </div>
            <div className="sheet-body" onPointerDownCapture={(e) => e.stopPropagation()}>{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

/* ---------- segmented control with a sliding thumb ---------- */
export function Seg<T extends string | number>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { v: T; label: string }[]; label?: string
}) {
  const id = useId()
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} aria-pressed={o.v === value} onClick={() => onChange(o.v)}>
          {o.v === value && <motion.i className="seg-bg" layoutId={`seg-${id}`} transition={spring} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- animated number ---------- */
export function Num({ value, d = 0 }: { value: number; d?: number }) {
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => fmt(v, d))
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] })
    return () => c.stop()
  }, [value, mv])
  return <motion.span className="num">{text}</motion.span>
}

/* ---------- progress bar ---------- */
export function Bar({ value, max, accent }: { value: number; max: number; accent?: boolean }) {
  const r = max > 0 ? value / max : 0
  return (
    <div className="bar" role="meter" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <motion.i className={r > 1.05 ? 'over' : accent ? 'acc' : ''}
        initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, r) }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  )
}

/* ---------- ring ---------- */
export function Ring({ value, max, size = 196, stroke = 14, children }: {
  value: number; max: number; size?: number; stroke?: number; children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const ratio = max > 0 ? Math.min(1, value / max) : 0
  const over = max > 0 && value / max > 1.05
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1f1f1f" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={over ? 'var(--negative)' : 'var(--accent)'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - ratio) }}
          transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  )
}

/* ---------- toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ t: string; k: number } | null>(null)
  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(null), 2200)
    return () => clearTimeout(id)
  }, [msg])
  return (
    <ToastCtx.Provider value={(t) => setMsg({ t, k: Date.now() })}>
      {children}
      <AnimatePresence>
        {msg && (
          <motion.div key={msg.k} className="toast" role="status"
            initial={{ opacity: 0, y: 16, x: '-50%', scale: 0.96 }} animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
            exit={{ opacity: 0, y: 8, x: '-50%' }} transition={spring}>{msg.t}</motion.div>
        )}
      </AnimatePresence>
    </ToastCtx.Provider>
  )
}

/* ---------- number input that accepts commas ---------- */
export function NumInput({ value, onChange, step, placeholder, suffix, ...rest }: {
  value: number | null | undefined; onChange: (v: number | null) => void; step?: number; placeholder?: string; suffix?: string
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [txt, setTxt] = useState(value == null ? '' : String(value).replace('.', ','))
  useEffect(() => {
    const parsed = parseFloat(txt.replace(',', '.'))
    if (value == null ? txt !== '' : parsed !== value) setTxt(value == null ? '' : String(value).replace('.', ','))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <div style={{ position: 'relative' }}>
      <input className="input num" inputMode="decimal" step={step} placeholder={placeholder} value={txt} {...rest}
        style={suffix ? { paddingRight: 44 } : undefined}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.,-]/g, '')
          setTxt(t)
          const n = parseFloat(t.replace(',', '.'))
          onChange(Number.isFinite(n) ? n : null)
        }} />
      {suffix && <span className="faint small" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>{suffix}</span>}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

/** staggered list entrance for rows that arrive */
export const listItem = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: -20 },
}
