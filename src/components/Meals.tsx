import { AnimatePresence, motion } from 'motion/react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { db, SLOTS, today, type Meal, type Product, type Slot } from '../db'
import { fmt, fromProduct, mealMacro, r0, scale, type Macro } from '../lib/calc'
import { logMeal, useProducts } from '../hooks'
import { MacroBar, NumInput, Seg, Sheet, useToast } from '../ui'

export function MacroLine({ m }: { m: Macro }) {
  return <>{fmt(m.kcal)} kcal · {fmt(m.p)} B · {fmt(m.c)} W · {fmt(m.f)} T</>
}

export function MacroStrip({ m }: { m: Macro }) {
  const cells = [['kcal', m.kcal, '#fff', ''], ['Białko', m.p, 'var(--protein)', 'g'], ['Węgle', m.c, 'var(--carbs)', 'g'], ['Tłuszcz', m.f, 'var(--fat)', 'g']] as const
  return (
    <div className="grid4">
      {cells.map(([l, v, c, u]) => (
        <div key={l} className="inset" style={{ padding: '12px 10px' }}>
          <div className="kpi" style={{ fontSize: 22, color: c }}>{fmt(v)}<span className="unit">{u}</span></div>
          <div className="faint" style={{ fontSize: 12, fontWeight: 600, marginTop: 3 }}>{l}</div>
        </div>
      ))}
    </div>
  )
}

/** Variant cards. `bestTag` marks the first one as the best fit for the rest of the day. */
export function MealList({ items, onPick, bestTag }: {
  items: { meal: Meal; mac: Macro }[]; onPick: (m: Meal) => void; bestTag?: boolean
}) {
  return (
    <div className="meal-grid">
      {items.map(({ meal, mac }, i) => {
        const pShare = (mac.p * 4) / Math.max(1, mac.kcal)
        return (
          <motion.button key={meal.id} className="meal-card" onClick={() => onPick(meal)}
            initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: Math.min(i, 10) * 0.03, duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            style={{ background: `radial-gradient(120% 80% at 100% 0%, rgba(${pShare > 0.3 ? '255,90,110' : '78,168,255'},0.16), transparent 60%), var(--surface)` }}>
            <div className="c">
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <div className="kc">{fmt(mac.kcal)}<small>kcal</small></div>
                {bestTag && i === 0 && <span className="pill pill-kcal">Pasuje</span>}
              </div>
              <div className="nm">{meal.name}</div>
              <div className="mm">
                <span style={{ color: 'var(--protein)' }}>{fmt(mac.p)} B</span><span>{fmt(mac.c)} W</span><span>{fmt(mac.f)} T</span>
              </div>
              <MacroBar p={mac.p} c={mac.c} f={mac.f} />
            </div>
          </motion.button>
        )
      })}
    </div>
  )
}

export function MealDetail({ meal, onClose, onEdit, defaultSlot }: {
  meal: Meal | null; onClose: () => void; onEdit?: (m: Meal) => void; defaultSlot?: Slot
}) {
  const { map } = useProducts()
  const toast = useToast()
  const [pct, setPct] = useState(100)
  const k = pct / 100
  const mac = meal ? scale(mealMacro(meal, map), k) : null
  return (
    <Sheet open={!!meal} onClose={() => { setPct(100); onClose() }} title={meal?.name ?? ''}
      action={meal && onEdit ? <button className="btn btn-icon" aria-label="Edytuj" onClick={() => onEdit(meal)}><Pencil /></button> : undefined}>
      {meal && mac && (
        <>
          <MacroStrip m={mac} />
          <div className="mt16">
            <div className="between"><span className="label">Porcja</span><span className="num" style={{ fontWeight: 600 }}>{pct}%</span></div>
            <input type="range" min={50} max={150} step={5} value={pct} onChange={(e) => setPct(+e.target.value)}
              className="range mt8" aria-label="Wielkość porcji" />
          </div>
          <div className="mt16">
            {meal.items.map((it) => {
              const p = map.get(it.productId)
              const g = r0(it.g * k)
              return (
                <div className="row" key={it.productId} style={{ minHeight: 48, padding: '10px 0' }}>
                  <div className="grow">{p?.name ?? 'Usunięty produkt'}</div>
                  <div className="end"><span className="num" style={{ fontWeight: 600 }}>{g}</span><span className="unit">g</span>
                    <div className="line2">{p ? `${fmt(fromProduct(p, g).kcal)} kcal` : '—'}</div></div>
                </div>
              )
            })}
          </div>
          <div className="inset mt16"><div className="label">Przygotowanie</div><p className="tech mt8">{meal.prep}</p></div>
          <p className="faint small mt8">Gramy: ryż, makaron i kasza suche, mięso surowe.</p>
          <button className="btn btn-accent btn-block mt20" onClick={async () => {
            await logMeal(today(), defaultSlot ?? meal.slot, meal.name, mac, k, meal.id, pct !== 100 ? `${pct}% porcji` : undefined)
            toast(`Dodano: ${meal.name}`)
            setPct(100); onClose()
          }}><Plus /> Dodaj do dziś</button>
        </>
      )}
    </Sheet>
  )
}

/* ---------- meal builder ---------- */
export function MealEditor({ meal, open, onClose }: { meal: Meal | null; open: boolean; onClose: () => void }) {
  const { list, map } = useProducts()
  const toast = useToast()
  const [draft, setDraft] = useState<Meal | null>(null)
  const [q, setQ] = useState('')
  const cur: Meal = draft ?? meal ?? { id: '', slot: 'obiad', name: '', prep: '', items: [], custom: true }
  const set = (patch: Partial<Meal>) => setDraft({ ...cur, ...patch })
  const mac = mealMacro(cur, map)
  const close = () => { setDraft(null); setQ(''); onClose() }
  const found = q.length > 1 ? list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  return (
    <Sheet open={open} onClose={close} title={meal ? 'Edytuj posiłek' : 'Nowy posiłek'}>
      <div className="list-gap">
        <label className="field"><span>Nazwa</span>
          <input className="input" value={cur.name} placeholder="np. Skyr z owocami" onChange={(e) => set({ name: e.target.value })} /></label>
        <div><span className="label">Posiłek</span>
          <div className="mt8"><Seg value={cur.slot} onChange={(v) => set({ slot: v })} options={SLOTS.map((s) => ({ v: s.id, label: s.short }))} /></div></div>
      </div>
      <div className="mt16"><MacroStrip m={mac} /></div>
      <div className="mt16">
        <AnimatePresence initial={false}>
          {cur.items.map((it, i) => (
            <motion.div key={it.productId} className="row" layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className="grow">{map.get(it.productId)?.name ?? '—'}</div>
              <div style={{ width: 104 }}>
                <NumInput value={it.g} suffix="g" aria-label="Gramy" onChange={(v) => {
                  const items = cur.items.slice(); items[i] = { ...it, g: v ?? 0 }; set({ items })
                }} />
              </div>
              <button className="btn btn-icon btn-ghost" aria-label="Usuń składnik" onClick={() => set({ items: cur.items.filter((_, j) => j !== i) })}><Trash2 /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="search mt12">
        <Plus />
        <input className="input" placeholder="Dodaj składnik: wpisz nazwę produktu" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {found.map((p: Product) => (
        <button key={p.id} className="row" onClick={() => { set({ items: [...cur.items.filter((x) => x.productId !== p.id), { productId: p.id, g: 100 }] }); setQ('') }}>
          <div className="grow"><div className="title">{p.name}</div><div className="line2">{fmt(p.kcal)} kcal · B {fmt(p.p, 1)} na 100 g</div></div>
          <Plus className="chev" />
        </button>
      ))}
      <label className="field mt16"><span>Jak przygotować</span>
        <textarea className="input" value={cur.prep} onChange={(e) => set({ prep: e.target.value })} placeholder="Krótko, w 1–2 zdaniach" /></label>
      <button className="btn btn-primary btn-block mt20" disabled={!cur.name.trim() || cur.items.length === 0} onClick={async () => {
        const id = cur.id || `wlasny-${Date.now()}`
        await db.meals.put({ ...cur, id, name: cur.name.trim() })
        toast(meal ? 'Zapisano zmiany' : 'Dodano posiłek do menu')
        close()
      }}>Zapisz</button>
      {meal?.custom && (
        <button className="btn btn-danger btn-block mt12" onClick={async () => { await db.meals.delete(meal.id); toast('Usunięto posiłek'); close() }}>
          <Trash2 /> Usuń z menu</button>
      )}
    </Sheet>
  )
}
