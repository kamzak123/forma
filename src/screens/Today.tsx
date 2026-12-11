import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, Dumbbell, Plus, Search, Trash2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, SLOTS, saveSettings, today, useSettings, type LogEntry, type Meal, type Slot } from '../db'
import { fmt, fmtKg, fromProduct, planForDay, targets, ZERO } from '../lib/calc'
import { logMeal, rankMeals, useDayLog, useMeals, useProducts } from '../hooks'
import { MealDetail, MealList } from '../components/Meals'
import { Bar, NumInput, Num, Ring, Sheet, useToast } from '../ui'

const DAYNAMES = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota']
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
  const [detail, setDetail] = useState<Meal | null>(null)
  const [quick, setQuick] = useState<Slot | null>(null)
  const [entry, setEntry] = useState<LogEntry | null>(null)
  const weight = useLiveQuery(() => db.weights.get(date), [date])
  const lastW = useLiveQuery(() => db.weights.orderBy('date').last(), [])
  const toast = useToast()
  const narrow = typeof window !== 'undefined' && window.innerWidth < 440

  const dayIdx = (now.getDay() + 6) % 7
  const plan = planForDay(dayIdx, s)
  const top = plan.rows.filter((r) => r.main && !r.key.endsWith('fsl')).at(-1)

  let finding: string
  if (total.kcal === 0) finding = `Cel na dziś: ${fmt(tg.kcal)} kcal i ${fmt(tg.p)} g białka. Zacznij od śniadania.`
  else if (rem.kcal > 60) finding = `Zostało ${fmt(rem.kcal)} kcal i ${fmt(Math.max(0, rem.p))} g białka${openSlots.length ? ` na ${openSlots.length} ${openSlots.length === 1 ? 'posiłek' : 'posiłki'}` : ''}.`
  else if (rem.kcal >= -150) finding = `Cel kaloryczny zrobiony${rem.p > 10 ? `, brakuje jeszcze ${fmt(rem.p)} g białka` : ''}.`
  else finding = `${fmt(-rem.kcal)} kcal ponad cel. Jutro bez zmian, liczy się średnia z tygodnia.`

  const ranked = pickSlot ? rankMeals(meals.filter((m) => m.slot === pickSlot), map, rem, Math.max(1, openSlots.length)) : []

  return (
    <>
      <header className="topbar">
        <div>
          <h1>Dziś</h1>
          <p className="sub">{DAYNAMES[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]}</p>
        </div>
      </header>

      <section className="panel" aria-labelledby="h-day">
        <h2 id="h-day" className="hide">Kalorie i makro</h2>
        <p style={{ fontWeight: 500, lineHeight: 1.4 }}>{finding}</p>
        <div className="today-grid mt20">
          <Ring value={total.kcal} max={tg.kcal} size={narrow ? 148 : 176} stroke={narrow ? 12 : 13}>
            <div>
              <div className="kpi" style={{ fontSize: narrow ? 30 : 34 }}><Num value={total.kcal} /></div>
              <div className="faint small num">z {fmt(tg.kcal)} kcal</div>
            </div>
          </Ring>
          <div className="list-gap" style={{ alignSelf: 'center' }}>
            {([['Białko', total.p, tg.p, true], ['Węglowodany', total.c, tg.c, false], ['Tłuszcz', total.f, tg.f, false]] as const).map(([l, v, m, acc]) => (
              <div key={l}>
                <div className="between small"><span className="muted">{l}</span><span className="num nowrap"><b style={{ fontWeight: 600 }}>{fmt(v)}</b><span className="faint"> / {fmt(m)} g</span></span></div>
                <div className="mt8"><Bar value={v} max={m} accent={acc} /></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="h-meals">
        <div className="panel-head"><h2 id="h-meals">Posiłki</h2><span className="meta num">{fmt(total.kcal)} kcal</span></div>
        {SLOTS.map((sl) => {
          const es = bySlot(sl.id)
          const sum = es.reduce((a, e) => a + e.kcal, 0)
          return (
            <div key={sl.id} className="slot">
              <div className="between">
                <div className="flex"><span style={{ fontWeight: 600 }}>{sl.label}</span>{es.length > 0 && <span className="faint small num">{fmt(sum)} kcal</span>}</div>
                <div className="flex" style={{ gap: 6 }}>
                  <button className="btn btn-icon" aria-label={`Dodaj produkt: ${sl.label}`} onClick={() => setQuick(sl.id)}><Search /></button>
                  <button className="btn" onClick={() => setPickSlot(sl.id)}>{es.length ? <Plus /> : null}{es.length ? 'Dodaj' : 'Wybierz'}</button>
                </div>
              </div>
              <AnimatePresence initial={false}>
                {es.map((e) => (
                  <motion.button key={e.id} className="row" style={{ minHeight: 52, padding: '10px 0' }} onClick={() => setEntry(e)}
                    initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                    <div className="grow"><div className="title">{e.name}</div>
                      <div className="line2">B {fmt(e.p)} · W {fmt(e.c)} · T {fmt(e.f)}{e.detail ? ` · ${e.detail}` : ''}</div></div>
                    <div className="end num">{fmt(e.kcal)}<span className="unit">kcal</span></div>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          )
        })}
      </section>

      <div className="grid2 mt14 eq">
        <section className="panel" aria-labelledby="h-w">
          <div className="panel-head"><h2 id="h-w">Waga</h2><button className="meta" onClick={() => go('wiecej:waga')}>Wykres</button></div>
          <NumInput value={weight?.kg ?? null} suffix="kg" placeholder={lastW ? fmtKg(lastW.kg) : '75'} aria-label="Dzisiejsza waga"
            onBlur={() => weight && toast(`Zapisano ${fmtKg(weight.kg)} kg`)}
            onChange={async (v) => {
              if (v && v > 30 && v < 250) { await db.weights.put({ date, kg: v }); await saveSettings({ weight: v }) }
              else if (v === null) await db.weights.delete(date)
            }} />
          <p className="faint small mt8">Rano, po toalecie, przed jedzeniem.</p>
        </section>
        <motion.button className="panel" style={{ textAlign: 'left', marginTop: 0 }} onClick={() => go('trening')} whileTap={{ scale: 0.98 }} aria-labelledby="h-t">
          <div className="panel-head"><h2 id="h-t">Trening</h2><Dumbbell className="chev" /></div>
          <p style={{ fontWeight: 500 }}>{plan.off ? 'Wolne' : plan.title.split('– ')[1] ?? plan.title}</p>
          {top?.target ? <p className="mt8"><span className="kpi accent" style={{ fontSize: 22 }}>{top.target}</span> <span className="faint small">× {top.reps}</span></p>
            : <p className="faint small mt8">{plan.off ? 'Regeneracja' : `${plan.rows.length} ćwiczenia`}</p>}
        </motion.button>
      </div>

      <MealPickSheet slot={pickSlot} onClose={() => setPickSlot(null)} ranked={ranked} onPick={setDetail} />
      <MealDetail meal={detail} onClose={() => { setDetail(null); setPickSlot(null) }} defaultSlot={pickSlot ?? undefined} />
      <QuickProduct slot={quick} onClose={() => setQuick(null)} />
      <Sheet open={!!entry} onClose={() => setEntry(null)} title={entry?.name ?? ''}>
        {entry && (
          <>
            <p className="muted num">{fmt(entry.kcal)} kcal · B {fmt(entry.p)} · W {fmt(entry.c)} · T {fmt(entry.f)}</p>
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
      <p className="faint small">Ułożone od tego, co najlepiej domyka resztę dnia.</p>
      <MealList items={ranked} onPick={onPick} bestTag />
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
          <div className="search"><Search /><input className="input" autoFocus placeholder="Szukaj w moich produktach" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="mt8">
            {found.map((x) => (
              <button key={x.id} className="row" onClick={() => setSel(x.id)}>
                {x.photo ? <img className="thumb" src={x.photo} alt="" /> : null}
                <div className="grow"><div className="title">{x.name}</div><div className="line2">{fmt(x.kcal)} kcal · B {fmt(x.p, 1)} na 100 g</div></div>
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
          <p className="mt16 num" style={{ fontWeight: 500 }}>{fmt(mac.kcal)} kcal · B {fmt(mac.p, 1)} · W {fmt(mac.c, 1)} · T {fmt(mac.f, 1)}</p>
          <button className="btn btn-primary btn-block mt20" disabled={!g} onClick={async () => {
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
