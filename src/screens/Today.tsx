import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight, Dumbbell, Plus, Scale, Search, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, SLOTS, saveSettings, today, useSettings, type LogEntry, type Meal, type Slot } from '../db'
import { fmt, fmtKg, fromProduct, planForDay, targets, ZERO } from '../lib/calc'
import { logMeal, rankMeals, useDayLog, useMeals, useProducts } from '../hooks'
import { MealDetail, MealList } from '../components/Meals'
import { MacroDonut, Meter, NumInput, Num, Rings, Sheet, haptic, useToast } from '../ui'

const DAYNAMES = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota']
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia']

export default function Today({ go }: { go: (tab: string) => void }) {
  const s = useSettings()
  const date = today()
  const now = new Date()
  const { total, bySlot } = useDayLog(date)
  const meals = useMeals()
  const { map } = useProducts()
  const tg = targets(s)
  const rem = { kcal: tg.kcal - Math.round(total.kcal), p: tg.p - Math.round(total.p), c: tg.c - Math.round(total.c), f: tg.f - Math.round(total.f) }
  const openSlots = SLOTS.filter((x) => bySlot(x.id).length === 0)
  const [pickSlot, setPickSlot] = useState<Slot | null>(null)
  const [detail, setDetail] = useState<{ meal: Meal; slot: Slot } | null>(null)
  const [quick, setQuick] = useState<Slot | null>(null)
  const [entry, setEntry] = useState<LogEntry | null>(null)
  const weight = useLiveQuery(() => db.weights.get(date), [date])
  const lastW = useLiveQuery(() => db.weights.orderBy('date').last(), [])
  const toast = useToast()
  const narrow = typeof window !== 'undefined' && window.innerWidth < 400

  const dayIdx = (now.getDay() + 6) % 7
  const plan = planForDay(dayIdx, s)
  const top = plan.rows.filter((r) => r.main && !r.key.endsWith('fsl')).at(-1)
  const rank = (sl: Slot) => rankMeals(meals.filter((m) => m.slot === sl), map, rem, Math.max(1, openSlots.length))

  let status: React.ReactNode
  if (total.kcal === 0) status = <>Cel: <b>{fmt(tg.kcal)}</b> kcal</>
  else if (rem.kcal > 60) status = <>Zostało <b>{fmt(rem.kcal)}</b> kcal</>
  else if (rem.kcal >= -150) status = <>Cel zrobiony{rem.p > 10 ? `, brakuje ${fmt(rem.p)} g białka` : ''}</>
  else status = <><b style={{ color: 'var(--fat)' }}>{fmt(-rem.kcal)}</b> kcal ponad cel</>

  const rings = [
    { value: total.kcal, max: tg.kcal, color: '#c6f24e', color2: '#7fd63a', label: 'kcal' },
    { value: total.p, max: tg.p, color: '#ff5a6e', color2: '#ff2d8a', label: 'Białko' },
    { value: total.c, max: tg.c, color: '#4ea8ff', color2: '#2f6bff', label: 'Węgle' },
    { value: total.f, max: tg.f, color: '#ffb23f', color2: '#ff7a1f', label: 'Tłuszcz' },
  ]

  return (
    <>
      <header className="largetitle">
        <div>
          <p className="label" style={{ marginBottom: 2 }}>{DAYNAMES[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]}</p>
          <h1>Dziś</h1>
        </div>
      </header>

      <section className="card rings-card" aria-labelledby="h-day">
        <h2 id="h-day" className="hide">Kalorie i makro</h2>
        <div className="rings-wrap">
          <Rings rings={rings} size={narrow ? 150 : 172} stroke={narrow ? 13 : 15} />
          <div>
            <div className="hero-kcal"><Num value={total.kcal} /><small>kcal</small></div>
            <div className="hero-left">{status}</div>
            <div className="legend">
              {rings.slice(1).map((r) => (
                <div key={r.label}><i className="dot" style={{ background: r.color }} />{r.label}
                  <b>{fmt(r.value)}<span> / {fmt(r.max)} g</span></b></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <h2 className="section-label">Posiłki</h2>
      {SLOTS.map((sl, i) => {
        const es = bySlot(sl.id)
        const sum = es.reduce((a, e) => a + e.kcal, 0)
        const best = es.length === 0 ? rank(sl.id)[0] : undefined
        return (
          <motion.div key={sl.id} className="slot" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.5, ease: [0.23, 1, 0.32, 1] }}>
            <div className="slot-head">
              <span className="slot-name">{sl.label}{es.length > 0 && <span className="slot-kcal" style={{ color: '#fff' }}>{fmt(sum)} kcal</span>}</span>
              <div className="flex" style={{ gap: 4 }}>
                <button className="btn btn-icon btn-ghost" aria-label={`Dodaj produkt: ${sl.label}`} onClick={() => setQuick(sl.id)}><Search /></button>
                <button className="link-more" onClick={() => setPickSlot(sl.id)}>{es.length ? 'Dodaj' : 'Wszystkie'}<ChevronRight size={16} /></button>
              </div>
            </div>
            {best && (
              <div className="suggest">
                <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setDetail({ meal: best.meal, slot: sl.id })}>
                  <div className="why">Proponuję</div>
                  <div className="t">{best.meal.name}</div>
                  <div className="s"><span style={{ color: '#fff' }}>{fmt(best.mac.kcal)} kcal</span> · <span style={{ color: 'var(--protein)' }}>{fmt(best.mac.p)} B</span> · {fmt(best.mac.c)} W · {fmt(best.mac.f)} T</div>
                </button>
                <motion.button className="add-fab" aria-label={`Zjedzone: ${best.meal.name}`} whileTap={{ scale: 0.85 }}
                  onClick={async () => { haptic(); await logMeal(date, sl.id, best.meal.name, best.mac, 1, best.meal.id); toast(`Dodano: ${best.meal.name}`) }}>
                  <Plus />
                </motion.button>
              </div>
            )}
            <AnimatePresence initial={false}>
              {es.map((e) => (
                <motion.button key={e.id} className="eaten" onClick={() => setEntry(e)}
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <i className="check"><Check /></i>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="t">{e.name}</div>
                    <div className="s">{fmt(e.kcal)} kcal · {fmt(e.p)} B · {fmt(e.c)} W · {fmt(e.f)} T{e.detail ? ` · ${e.detail}` : ''}</div>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          </motion.div>
        )
      })}

      <div className="grid2 mt12">
        <section className="card" aria-labelledby="h-w" style={{ padding: 16 }}>
          <div className="card-head" style={{ marginBottom: 10 }}>
            <h2 id="h-w" className="flex" style={{ gap: 6, fontSize: 15 }}><Scale size={16} color="var(--carbs)" /> Waga</h2>
            <button className="link-more" onClick={() => go('wiecej:waga')}>Wykres</button>
          </div>
          <NumInput value={weight?.kg ?? null} suffix="kg" placeholder={lastW ? fmtKg(lastW.kg) : '75'} aria-label="Dzisiejsza waga"
            onBlur={() => weight && toast(`Zapisano ${fmtKg(weight.kg)} kg`)}
            onChange={async (v) => {
              if (v && v > 30 && v < 250) { await db.weights.put({ date, kg: v }); await saveSettings({ weight: v }) }
              else if (v === null) await db.weights.delete(date)
            }} />
          <p className="faint mt8" style={{ fontSize: 12 }}>Rano, na czczo</p>
        </section>
        <motion.button className="card" style={{ textAlign: 'left', marginTop: 0, padding: 16 }} onClick={() => go('trening')} whileTap={{ scale: 0.97 }} aria-labelledby="h-t">
          <div className="card-head" style={{ marginBottom: 10 }}>
            <h2 id="h-t" className="flex" style={{ gap: 6, fontSize: 15 }}><Dumbbell size={16} color="var(--kcal)" /> Trening</h2>
            <ChevronRight className="chev" />
          </div>
          <p style={{ fontWeight: 650, fontSize: 15, lineHeight: 1.25 }}>{plan.off ? 'Dzień wolny' : plan.title.split('– ')[1] ?? plan.title}</p>
          {top?.target ? <p className="mt8"><span className="kpi accent">{top.target}</span> <span className="faint num" style={{ fontWeight: 700 }}>× {top.reps}</span></p>
            : <p className="faint small mt8">{plan.off ? 'Regeneracja' : `${plan.rows.length} ćwiczeń`}</p>}
        </motion.button>
      </div>

      <MealPickSheet slot={pickSlot} onClose={() => setPickSlot(null)} ranked={pickSlot ? rank(pickSlot) : []}
        onPick={(m) => setDetail({ meal: m, slot: pickSlot! })} />
      <MealDetail meal={detail?.meal ?? null} onClose={() => { setDetail(null); setPickSlot(null) }} defaultSlot={detail?.slot} />
      <QuickProduct slot={quick} onClose={() => setQuick(null)} />
      <Sheet open={!!entry} onClose={() => setEntry(null)} title={entry?.name ?? ''}>
        {entry && (
          <>
            <div className="grid4">
              {([['kcal', entry.kcal, '#fff'], ['Białko', entry.p, 'var(--protein)'], ['Węgle', entry.c, 'var(--carbs)'], ['Tłuszcz', entry.f, 'var(--fat)']] as const).map(([l, v, c]) => (
                <div key={l} className="inset" style={{ padding: 12 }}><div className="kpi" style={{ fontSize: 22, color: c }}>{fmt(v)}</div><div className="faint" style={{ fontSize: 12, fontWeight: 600 }}>{l}</div></div>
              ))}
            </div>
            <button className="btn btn-danger btn-block mt20" onClick={async () => { await db.log.delete(entry.id!); toast('Usunięto z dziś'); setEntry(null) }}><Trash2 /> Usuń z dziś</button>
          </>
        )}
      </Sheet>
    </>
  )
}

function MealPickSheet({ slot, onClose, ranked, onPick }: { slot: Slot | null; onClose: () => void; ranked: ReturnType<typeof rankMeals>; onPick: (m: Meal) => void }) {
  const label = SLOTS.find((x) => x.id === slot)?.label
  return (
    <Sheet open={!!slot} onClose={onClose} title={label ?? ''}>
      <p className="muted small">Od tego, co najlepiej domyka resztę dnia.</p>
      <div className="mt12"><MealList items={ranked} onPick={onPick} bestTag /></div>
    </Sheet>
  )
}

function QuickProduct({ slot, onClose }: { slot: Slot | null; onClose: () => void }) {
  const { list } = useProducts()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [g, setG] = useState<number | null>(100)
  const p = list.find((x) => x.id === sel)
  const found = list
    .filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase()) || x.brand?.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.fav ?? 0) - (a.fav ?? 0) || a.name.localeCompare(b.name, 'pl'))
    .slice(0, 30)
  const close = () => { setQ(''); setSel(null); setG(100); onClose() }
  const mac = p && g ? fromProduct(p, g) : ZERO
  return (
    <Sheet open={!!slot} onClose={close} title={p ? p.name : 'Dodaj produkt'}>
      {!p ? (
        <>
          <div className="search"><Search /><input className="input" enterKeyHint="search" placeholder="Szukaj w moich produktach" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="mt8">
            {found.map((x) => (
              <button key={x.id} className="row" onClick={() => setSel(x.id)}>
                <span className="pav">{x.photo ? <img src={x.photo} alt="" /> : <MacroDonut p={x.p} c={x.c} f={x.f} />}</span>
                <div className="grow"><div className="title">{x.name}</div><div className="line2 num">{fmt(x.kcal)} kcal · {fmt(x.p, 1)} g białka / 100 g</div></div>
                <ChevronRight className="chev" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="grid4">
            {[50, 100, 150, 200].map((v) => <button key={v} className="chip" aria-pressed={g === v} onClick={() => setG(v)}>{v} g</button>)}
          </div>
          <div className="mt12"><NumInput value={g} onChange={setG} suffix="g" aria-label="Gramy" /></div>
          <div className="inset mt16">
            <div className="between"><span className="kpi">{fmt(mac.kcal)}<span className="unit">kcal</span></span>
              <span className="num" style={{ fontWeight: 800, fontSize: 14 }}>
                <span style={{ color: 'var(--protein)' }}>{fmt(mac.p, 1)} B</span> · <span style={{ color: 'var(--carbs)' }}>{fmt(mac.c, 1)} W</span> · <span style={{ color: 'var(--fat)' }}>{fmt(mac.f, 1)} T</span></span></div>
            <div className="mt12"><Meter value={mac.kcal} max={Math.max(mac.kcal, 800)} color="var(--kcal)" /></div>
          </div>
          <button className="btn btn-accent btn-block mt20" disabled={!g} onClick={async () => {
            await logMeal(today(), slot!, `${p.name} ${g} g`, mac, 1)
            toast(`Dodano: ${p.name}`)
            close()
          }}><Plus /> Dodaj do dziś</button>
          <button className="btn btn-ghost btn-block mt8" onClick={() => setSel(null)}>Inny produkt</button>
        </>
      )}
    </Sheet>
  )
}
