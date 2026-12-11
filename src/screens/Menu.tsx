import { Plus } from 'lucide-react'
import { useState } from 'react'
import { SLOTS, type Meal, type Slot } from '../db'
import { fmt, mealMacro } from '../lib/calc'
import { useMeals, useProducts } from '../hooks'
import { MealDetail, MealEditor, MealList } from '../components/Meals'
import { Seg } from '../ui'

export default function Menu() {
  const [slot, setSlot] = useState<Slot>('sniadanie')
  const meals = useMeals()
  const { map } = useProducts()
  const [detail, setDetail] = useState<Meal | null>(null)
  const [edit, setEdit] = useState<{ meal: Meal | null } | null>(null)
  const items = meals.filter((m) => m.slot === slot).map((meal) => ({ meal, mac: mealMacro(meal, map) }))
  const kcals = items.map((i) => i.mac.kcal)
  const lo = Math.min(...kcals), hi = Math.max(...kcals)
  return (
    <>
      <header className="topbar">
        <div><h1>Menu</h1><p className="sub">Każdy wariant pasuje do dnia. Wybierz, co ci dziś wygodnie.</p></div>
        <button className="btn btn-primary" onClick={() => setEdit({ meal: null })}><Plus /> Nowy</button>
      </header>
      <Seg value={slot} onChange={setSlot} label="Posiłek" options={SLOTS.map((s) => ({ v: s.id, label: s.short }))} />
      <section className="panel mt14" aria-labelledby="h-menu">
        <div className="panel-head">
          <h2 id="h-menu">{SLOTS.find((s) => s.id === slot)!.label}</h2>
          <span className="meta num">{items.length ? `${items.length} wariantów · ${fmt(lo)}–${fmt(hi)} kcal` : ''}</span>
        </div>
        {items.length ? <MealList key={slot} items={items} onPick={setDetail} /> : <div className="empty">Brak wariantów. Dodaj własny posiłek przyciskiem Nowy.</div>}
        {slot === 'sniadanie' && <p className="faint small mt12">Mleko jest tylko w śniadaniach, więc nie wypadnie dwa razy dziennie.</p>}
      </section>
      <MealDetail meal={detail} onClose={() => setDetail(null)} onEdit={(m) => { setDetail(null); setEdit({ meal: m }) }} />
      <MealEditor open={!!edit} meal={edit?.meal ?? null} onClose={() => setEdit(null)} />
    </>
  )
}
