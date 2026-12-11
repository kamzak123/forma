import { AnimatePresence, motion } from 'motion/react'
import { Dumbbell, LayoutGrid, Package, Sun, UtensilsCrossed } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from './db'
import { haptic, spring } from './ui'
import Today from './screens/Today'
import Menu from './screens/Menu'
import Products from './screens/Products'
import Training from './screens/Training'
import Tools from './screens/Tools'

const Barbell3D = lazy(() => import('./components/Barbell3D'))

const TABS = [
  { id: 'dzis', label: 'Dziś', icon: Sun },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'trening', label: 'Trening', icon: Dumbbell },
  { id: 'produkty', label: 'Produkty', icon: Package },
  { id: 'wiecej', label: 'Narzędzia', icon: LayoutGrid },
] as const
const ORDER: string[] = TABS.map((t) => t.id)

function readHash() {
  const h = location.hash.replace('#', '')
  const [tab, sub] = h.split(':')
  return { tab: TABS.some((t) => t.id === tab) ? tab : 'dzis', sub }
}

export default function App() {
  const [{ tab, sub }, setRoute] = useState(readHash)
  const [dir, setDir] = useState(0)
  const kv = useLiveQuery(() => db.kv.get('settings').then((v) => (v?.value as { introSeen?: boolean } | undefined) ?? null), [])
  const showIntro = !location.search.includes('skipintro') && (kv === null || (kv !== undefined && !kv.introSeen))
  useEffect(() => {
    const on = () => {
      const next = readHash()
      setRoute((prev) => {
        setDir(Math.sign(ORDER.indexOf(next.tab) - ORDER.indexOf(prev.tab)))
        return next
      })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (t: string) => { location.hash = t; window.scrollTo({ top: 0 }) }

  return (
    <div className="app">
      <div className="ambient" aria-hidden style={{ opacity: tab === 'dzis' ? 1 : 0.45, transition: 'opacity .6s' }} />
      <div className="stage">
        <main className="main">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div key={tab} custom={dir}
              variants={{
                in: (d: number) => ({ opacity: 0, x: d * 28 }),
                on: { opacity: 1, x: 0 },
                out: (d: number) => ({ opacity: 0, x: d * -28 }),
              }}
              initial="in" animate="on" exit="out" transition={{ ...spring, duration: 0.35 }}>
              {tab === 'dzis' && <Today go={go} />}
              {tab === 'menu' && <Menu />}
              {tab === 'produkty' && <Products />}
              {tab === 'trening' && <Training />}
              {tab === 'wiecej' && <Tools open={sub} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <nav className="tabbar" aria-label="Główna nawigacja">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined}
            onClick={() => { if (tab !== id) { haptic(); go(id) } }}>
            {tab === id && <motion.i className="tab-bg" layoutId="tab-bg" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} />}
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <AnimatePresence>{showIntro && <Intro onDone={() => saveSettings({ introSeen: true })} />}</AnimatePresence>
    </div>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#c6f24e" />
      <rect x="5" y="14.5" width="22" height="3" rx="1.5" fill="#000" />
      <rect x="8" y="9" width="3.5" height="14" rx="1.5" fill="#000" />
      <rect x="20.5" y="9" width="3.5" height="14" rx="1.5" fill="#000" />
    </svg>
  )
}

function Intro({ onDone }: { onDone: () => void }) {
  const [plates, setPlates] = useState<number[]>([])
  useEffect(() => {
    const seq = [[20], [20, 10], [20, 10, 2.5]]
    const ids = seq.map((p, i) => setTimeout(() => setPlates(p), 500 + i * 650))
    return () => ids.forEach(clearTimeout)
  }, [])
  const rise = (d: number) => ({
    initial: { opacity: 0, y: 18, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { delay: d, duration: 0.7, ease: [0.23, 1, 0.32, 1] as const },
  })
  return (
    <motion.div className="intro" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.06, filter: 'blur(10px)' }} transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}>
      <div className="intro-stage">
        <Suspense fallback={null}><Barbell3D plates={plates} height="100%" hero /></Suspense>
      </div>
      <div className="intro-copy">
        <motion.h1 {...rise(0.2)}>Forma</motion.h1>
        <motion.p {...rise(0.35)}>Dieta na masę z 40 gotowymi posiłkami, plan 5/3/1 i kalkulatory. Wszystko zostaje na twoim telefonie.</motion.p>
        <motion.button className="btn btn-accent btn-block" onClick={() => { haptic(); onDone() }} {...rise(0.5)} whileTap={{ scale: 0.96 }}>
          Zaczynamy
        </motion.button>
        <motion.p className="faint" style={{ textAlign: 'center', fontSize: 13 }} {...rise(0.6)}>Na iPhonie: Udostępnij, potem „Do ekranu początkowego”</motion.p>
      </div>
    </motion.div>
  )
}
