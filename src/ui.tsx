import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { fmt } from './lib/calc'

/** Apple-style springs: critically damped by default, a little bounce only for flung things. */
export const spring = { type: 'spring' as const, bounce: 0, duration: 0.4 }
export const sheetSpring = { type: 'spring' as const, bounce: 0.12, duration: 0.45 }

/* ---------- haptics: iOS 18+ switch trick, Vibration API elsewhere ---------- */
export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(12); return }
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    label.appendChild(input)
    label.style.display = 'none'
    document.body.appendChild(label)
    label.click()
    label.remove()
  } catch { /* no haptics available */ }
}

/* ---------- open-sheet counter pushes the page back like iOS ---------- */
let openSheets = 0
function setSheetOpen(delta: number) {
  openSheets = Math.max(0, openSheets + delta)
  document.querySelector('.app')?.classList.toggle('sheet-open', openSheets > 0)
}

export function Sheet({ open, onClose, title, children, action }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; action?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    setSheetOpen(1)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { setSheetOpen(-1); document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} />
          <motion.div className="sheet" role="dialog" aria-modal="true"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={sheetSpring}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.7 }} dragSnapToOrigin
            onDragEnd={(_, i) => { if (i.offset.y + i.velocity.y * 0.2 > 140) onClose() }}>
            <div className="sheet-grip" />
            <div className="sheet-head">
              <h2>{title}</h2>
              <div className="flex" style={{ gap: 8 }}>
                {action}
                <button className="btn btn-icon" onClick={onClose} aria-label="Zamknij"><X /></button>
              </div>
            </div>
            <div className="sheet-body" onPointerDownCapture={(e) => e.stopPropagation()}>{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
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
        <button key={String(o.v)} aria-pressed={o.v === value} onClick={() => { if (o.v !== value) { haptic(); onChange(o.v) } }}>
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
    const c = animate(mv, value, { duration: 0.9, ease: [0.23, 1, 0.32, 1] })
    return () => c.stop()
  }, [value, mv])
  return <motion.span className="num">{text}</motion.span>
}

/* ---------- thin meter ---------- */
export function Meter({ value, max, color }: { value: number; max: number; color: string }) {
  const r = max > 0 ? value / max : 0
  return (
    <div className="meter" role="meter" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <motion.i style={{ background: r > 1.08 ? 'var(--negative)' : color }}
        initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, r) }} transition={{ duration: 1, ease: [0.23, 1, 0.32, 1] }} />
    </div>
  )
}

/* ---------- activity-style concentric rings, tilting in 3D under the finger ---------- */
export type RingSpec = { value: number; max: number; color: string; color2: string; label: string }
export function Rings({ rings, size = 172, stroke = 15, gap = 4 }: { rings: RingSpec[]; size?: number; stroke?: number; gap?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const rx = useSpring(0, { stiffness: 160, damping: 18 })
  const ry = useSpring(0, { stiffness: 160, damping: 18 })
  useEffect(() => {
    const el = ref.current?.closest('.rings-card') as HTMLElement | null
    if (!el) return
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect()
      ry.set(((e.clientX - b.left) / b.width - 0.5) * 22)
      rx.set(-((e.clientY - b.top) / b.height - 0.5) * 22)
    }
    const leave = () => { rx.set(0); ry.set(0) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointerup', leave)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointerup', leave) }
  }, [rx, ry])
  const id = useId().replace(/:/g, '')
  return (
    <motion.div ref={ref} className="rings-3d" style={{ width: size, height: size, rotateX: rx, rotateY: ry, transformPerspective: 700 }} aria-hidden>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          {rings.map((r, i) => (
            <linearGradient key={i} id={`${id}-g${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={r.color2} />
              <stop offset="1" stopColor={r.color} />
            </linearGradient>
          ))}
        </defs>
        {rings.map((r, i) => {
          const rad = size / 2 - stroke / 2 - i * (stroke + gap)
          if (rad <= stroke / 2) return null
          const c = 2 * Math.PI * rad
          const ratio = r.max > 0 ? r.value / r.max : 0
          const shown = Math.min(ratio, 1)
          return (
            <g key={i} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transform: `translateZ(${(rings.length - i) * 6}px)` }}>
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.color} strokeOpacity={0.16} strokeWidth={stroke} />
              <motion.circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={`url(#${id}-g${i})`} strokeWidth={stroke} strokeLinecap="round"
                strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.max(shown, 0.0001)) }}
                transition={{ duration: 1.3, delay: 0.08 * i, ease: [0.23, 1, 0.32, 1] }}
                style={{ filter: shown > 0.02 ? `drop-shadow(0 0 6px ${r.color}66)` : undefined }} />
            </g>
          )
        })}
      </svg>
    </motion.div>
  )
}

/* ---------- Dynamic-Island style toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ t: string; k: number } | null>(null)
  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(null), 2300)
    return () => clearTimeout(id)
  }, [msg])
  return (
    <ToastCtx.Provider value={(t) => { haptic(); setMsg({ t, k: Date.now() }) }}>
      {children}
      <AnimatePresence>
        {msg && (
          <motion.div key={msg.k} className="island" role="status"
            initial={{ opacity: 0, x: '-50%', scaleX: 0.35, scaleY: 0.7, y: -6 }}
            animate={{ opacity: 1, x: '-50%', scaleX: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, x: '-50%', scaleX: 0.4, scaleY: 0.7, y: -6 }}
            transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }}>
            <i className="ic"><Check /></i><span>{msg.t}</span>
          </motion.div>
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
      <input className="input num" inputMode="decimal" enterKeyHint="done" step={step} placeholder={placeholder} value={txt} {...rest}
        style={suffix ? { paddingRight: 46 } : undefined}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.,-]/g, '')
          setTxt(t)
          const n = parseFloat(t.replace(',', '.'))
          onChange(Number.isFinite(n) ? n : null)
        }} />
      {suffix && <span className="faint small" style={{ position: 'absolute', right: 15, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', fontWeight: 700 }}>{suffix}</span>}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

/** Macro composition bar: protein / carbs / fat by energy share. */
export function MacroBar({ p, c, f }: { p: number; c: number; f: number }) {
  const P = p * 4, C = c * 4, F = f * 9
  return <div className="mbar" aria-hidden><i className="p" style={{ flex: P }} /><i className="c" style={{ flex: C }} /><i className="f" style={{ flex: F }} /></div>
}

/** Small macro donut used as a product avatar. */
export function MacroDonut({ p, c, f, size = 30 }: { p: number; c: number; f: number; size?: number }) {
  const parts = [[p * 4, 'var(--protein)'], [c * 4, 'var(--carbs)'], [f * 9, 'var(--fat)']] as const
  const total = parts.reduce((a, x) => a + x[0], 0) || 1
  const r = size / 2 - 3, C = 2 * Math.PI * r
  let off = 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
      {parts.map(([v, col], i) => {
        const len = (v / total) * C
        const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={5} strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} />
        off += len
        return el
      })}
    </svg>
  )
}
