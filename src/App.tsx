import { AnimatePresence, motion } from 'motion/react'
import { Dumbbell, Home, Package, Calculator, UtensilsCrossed } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from './db'
import Today from './screens/Today'
import Menu from './screens/Menu'
import Products from './screens/Products'
import Training from './screens/Training'
import Tools from './screens/Tools'

const Barbell3D = lazy(() => import('./components/Barbell3D'))

const TABS = [
  { id: 'dzis', label: 'Dziś', icon: Home },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'produkty', label: 'Produkty', icon: Package },
  { id: 'trening', label: 'Trening', icon: Dumbbell },
  { id: 'wiecej', label: 'Narzędzia', icon: Calculator },
] as const

function readHash() {
  const h = location.hash.replace('#', '')
  const [tab, sub] = h.split(':')
  return { tab: TABS.some((t) => t.id === tab) ? tab : 'dzis', sub }
}

export default function App() {
  const [{ tab, sub }, setRoute] = useState(readHash)
  const kv = useLiveQuery(() => db.kv.get('settings').then((v) => (v?.value as { introSeen?: boolean } | undefined) ?? null), [])
  const showIntro = !location.search.includes('skipintro') && (kv === null || (kv !== undefined && !kv.introSeen))
  useEffect(() => {
    const on = () => setRoute(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (t: string) => { location.hash = t; window.scrollTo({ top: 0 }) }

  return (
    <div className="app">
      <nav className="nav" aria-label="Główna nawigacja">
        <div className="nav-inner">
          <div className="brand"><Logo /> Forma</div>
          {TABS.map(({ id, label, icon: Icon }) => (
            <motion.button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)} whileTap={{ scale: 0.9 }}>
              {tab === id && <motion.i className="dot" layoutId="nav-dot" />}
              <Icon />
              <span>{label}</span>
            </motion.button>
          ))}
        </div>
      </nav>
      <main className="main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}>
            {tab === 'dzis' && <Today go={go} />}
            {tab === 'menu' && <Menu />}
            {tab === 'produkty' && <Products />}
            {tab === 'trening' && <Training />}
            {tab === 'wiecej' && <Tools open={sub} />}
          </motion.div>
        </AnimatePresence>
      </main>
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
  return (
    <motion.div className="intro" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
      <div className="intro-stage">
        <Suspense fallback={null}><Barbell3D plates={plates} height="100%" hero /></Suspense>
      </div>
      <div className="intro-copy">
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }}>Forma</motion.h1>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.6 }}>
          Twoja dieta na masę, 40 gotowych posiłków, plan 5/3/1 i kalkulatory w jednym miejscu.
        </motion.p>
        <motion.button className="btn btn-primary btn-block" onClick={onDone}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6 }} whileTap={{ scale: 0.97 }}>
          Zaczynamy
        </motion.button>
        <p className="faint small" style={{ textAlign: 'center' }}>Na iPhonie: Udostępnij → Do ekranu początkowego</p>
      </div>
    </motion.div>
  )
}
