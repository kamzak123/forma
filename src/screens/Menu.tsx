import { Plus } from 'lucide-react'
import { useState } from 'react'
import { SLOTS, type Meal, type Slot } from '../db'
import { fmt, mealMacro } from '../lib/calc'
import { useMeals, useProducts } from '../hooks'
import { MealDetail, MealEditor, MealList } from '../components/Meals'
import { Seg } from '../ui'

const SORTS = [
  { v: 'kcal', label: 'Kalorie' },
  { v: 'p', label: 'Białko' },
] as const

export default function Menu() {
  const [slot, setSlot] = useState<Slot>('sniadanie')
  const [sort, setSort] = useState<'kcal' | 'p'>('p')
  const meals = useMeals()
  const { map } = useProducts()
  const [detail, setDetail] = useState<Meal | null>(null)
  const [edit, setEdit] = useState<{ meal: Meal | null } | null>(null)
  const items = meals.filter((m) => m.slot === slot).map((meal) => ({ meal, mac: mealMacro(meal, map) }))
    .sort((a, b) => sort === 'p' ? b.mac.p - a.mac.p : a.mac.kcal - b.mac.kcal)
  const kcals = items.map((i) => i.mac.kcal)
  const lo = Math.min(...kcals), hi = Math.max(...kcals)
  return (
    <>
      <header className="largetitle">
        <div><h1>Menu</h1><p className="sub">{items.length ? `${items.length} wariantów, ${fmt(lo)}–${fmt(hi)} kcal` : 'Twoje posiłki'}</p></div>
        <button className="btn btn-primary" onClick={() => setEdit({ meal: null })}><Plus /> Nowy</button>
      </header>
      <Seg value={slot} onChange={setSlot} label="Posiłek" options={SLOTS.map((s) => ({ v: s.id, label: s.label }))} />
      <div className="between mt16" style={{ margin: '16px 4px 12px' }}>
        <h2 className="section-label" style={{ margin: 0 }}>{SLOTS.find((s) => s.id === slot)!.label}</h2>
        <div className="chips">
          {SORTS.map((s) => <button key={s.v} className="chip" style={{ height: 32, fontSize: 13 }} aria-pressed={sort === s.v} onClick={() => setSort(s.v)}>{s.label}</button>)}
        </div>
      </div>
      {items.length ? <MealList key={slot + sort} items={items} onPick={setDetail} /> : <div className="empty">Brak wariantów. Dodaj własny posiłek przyciskiem Nowy.</div>}
      {slot === 'sniadanie' && <p className="faint small mt12" style={{ padding: '0 4px' }}>Mleko jest tylko w śniadaniach, więc nie wypadnie dwa razy dziennie.</p>}
      <MealDetail meal={detail} onClose={() => setDetail(null)} onEdit={(m) => { setDetail(null); setEdit({ meal: m }) }} />
      <MealEditor open={!!edit} meal={edit?.meal ?? null} onClose={() => setEdit(null)} />
    </>
  )
}
