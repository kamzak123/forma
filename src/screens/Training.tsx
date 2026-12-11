import { ChevronDown, Check } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useState } from 'react'
import { db, saveSettings, today, useSettings, type SetRow } from '../db'
import { DAYS, e1rm, fmt, fmtKg, planForDay, platesPerSide, WEEKS, type PlanRow } from '../lib/calc'
import { NumInput, Seg, haptic, useToast } from '../ui'

const Barbell3D = lazy(() => import('../components/Barbell3D'))
const SHORT = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd']
/** Competition colours for plates, as on the 3D bar. */
export function plateStyle(kg: number): React.CSSProperties {
  const m: Record<number, [string, string]> = { 25: ['#e5383b', '#fff'], 20: ['#2f6bff', '#fff'], 15: ['#ffc53d', '#111'], 10: ['#2fbf71', '#fff'], 5: ['#f2f2f2', '#111'], 2.5: ['#2b2b30', '#fff'], 1.25: ['#8a8a92', '#111'] }
  const [bg, fg] = m[kg] ?? ['#333', '#fff']
  return { background: bg, color: fg }
}
const dayTitle = (t: string) => { const [d, ...rest] = t.split(' – '); return [d.charAt(0) + d.slice(1).toLowerCase(), ...rest].join(' – ') }

export default function Training() {
  const s = useSettings()
  const todayIdx = (new Date().getDay() + 6) % 7
  const [day, setDay] = useState(todayIdx)
  const plan = planForDay(day, s)
  const top = plan.rows.filter((r) => r.main && !r.key.endsWith('fsl')).at(-1)
  const topKg = top?.target && DAYS[day].lift === 'BENCH' ? parseFloat(top.target.replace(',', '.')) : null
  const plates = topKg ? platesPerSide(topKg, s.bar).plates : []
  const wk = WEEKS[s.week - 1]

  return (
    <>
      <header className="largetitle">
        <div><h1>Trening</h1><p className="sub">Cykl {s.cycle} · {wk.name}</p></div>
      </header>
      <Seg value={s.week} onChange={(w) => saveSettings({ week: w })} label="Tydzień cyklu"
        options={[1, 2, 3, 4, 5].map((w) => ({ v: w, label: w === 5 ? 'Deload' : `${w}` }))} />
      <div className="chips mt12" role="group" aria-label="Dzień">
        {SHORT.map((d, i) => (
          <button key={d} className="chip" aria-pressed={i === day} onClick={() => { haptic(); setDay(i) }} style={{ flex: 1, padding: 0, position: 'relative' }}>
            {d}{i === todayIdx && <i style={{ position: 'absolute', bottom: 5, left: '50%', width: 4, height: 4, marginLeft: -2, borderRadius: 2, background: i === day ? '#000' : 'var(--kcal)' }} />}
          </button>
        ))}
      </div>

      <section className="card mt12" aria-labelledby="h-day">
        {DAYS[day].lift && top && (
          <div className="lift-hero" style={{ marginBottom: 16 }}>
            {topKg ? <Suspense fallback={<div className="canvas3d" />}><Barbell3D plates={plates} height={250} /></Suspense> : <div style={{ height: 20 }} />}
            <div className="between" style={{ padding: '0 20px 18px', alignItems: 'flex-end' }}>
              <div>
                <div className="label">{top.name.replace(' (AMRAP)', '')} · {top.reps} powt.</div>
                <div className="lift-weight mt4">{top.target}</div>
              </div>
              {topKg ? (
                <div style={{ textAlign: 'right' }}>
                  <div className="label" style={{ marginBottom: 6 }}>Na stronę</div>
                  <div className="plates-chips">{plates.length ? plates.map((p, i) => <span key={i} className="plate-chip" style={plateStyle(p)}>{fmtKg(p)}</span>) : <span className="faint">sama sztanga</span>}</div>
                </div>
              ) : null}
            </div>
          </div>
        )}
        <div className="card-head"><h2 id="h-day">{dayTitle(plan.title)}</h2>
          <span className="pill pill-neutral">RIR {plan.off ? '–' : wk.rir}</span></div>
        {plan.off && <div className="empty">Wolne. Deload: ramiona tylko w poniedziałek i piątek.</div>}
        <div>{plan.rows.map((r) => <ExerciseRow key={r.key + day} row={r} />)}</div>
      </section>

      <TmPanel />
    </>
  )
}

function ExerciseRow({ row }: { row: PlanRow }) {
  const [open, setOpen] = useState(false)
  const date = today()
  const toast = useToast()
  const log = useLiveQuery(() => db.sets.where('[exercise+date]').equals([row.key, date]).first(), [row.key, date])
  const last = useLiveQuery(() => db.sets.where('exercise').equals(row.key).filter((x) => x.date < date).last(), [row.key, date])
  const n = row.key.endsWith('rozgrzewka') ? 0 : row.sets
  const planned = row.target ? (row.target === 'masa ciała' ? 0 : parseFloat(row.target.replace('+', '').replace(',', '.'))) : NaN
  const defKg = Number.isFinite(planned) ? planned : last?.sets[0]?.kg ?? null
  const sets: SetRow[] = log?.sets ?? Array.from({ length: n }, () => ({ kg: defKg, reps: null }))
  const doneCount = sets.filter((x) => x.reps).length
  const save = async (i: number, patch: Partial<SetRow>) => {
    const next = sets.map((x, j) => (j === i ? { ...x, ...patch } : x))
    if (log?.id) await db.sets.update(log.id, { sets: next })
    else await db.sets.add({ date, exercise: row.key, sets: next })
  }
  const amrap = row.reps.endsWith('+')
  const bw = useSettings().weight
  const isDips = row.key.startsWith('Dipy')
  const best = amrap && sets[0]?.kg != null && sets[0]?.reps
    ? isDips ? e1rm(sets[0].kg + bw, sets[0].reps).epley - bw : e1rm(sets[0].kg, sets[0].reps).epley
    : null
  return (
    <div className="ex">
      <button className="row" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div className="grow">
          <div className="title">{row.name}</div>
          <div className="line2">{row.sets > 1 && n > 0 ? `${row.sets} × ` : ''}{row.reps} powt.{row.rir !== '–' ? ` · RIR ${row.rir}` : ''}{row.target ? ` · ${row.target}` : ''}</div>
        </div>
        {n > 0 && doneCount > 0 && <span className={`pill ${doneCount >= n ? 'pill-kcal' : 'pill-neutral'} num`}>{doneCount >= n ? <Check size={13} /> : null}{doneCount}/{n}</span>}
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown className="chev" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
            <div className="ex-body">
              <p className="tech">{row.tech}</p>
              {n > 0 && (
                <div className="sets mt12">
                  <div className="sets-head small faint"><span>Seria</span><span>{row.key.startsWith('Dipy') ? 'kg doczepione' : 'kg'}</span><span>Powt.</span></div>
                  {sets.map((x, i) => (
                    <div className="sets-row" key={i}>
                      <span className="num muted">{i + 1}</span>
                      <NumInput value={x.kg} aria-label={`Seria ${i + 1}: ciężar`} onChange={(v) => save(i, { kg: v })} />
                      <NumInput value={x.reps} aria-label={`Seria ${i + 1}: powtórzenia`} onChange={(v) => save(i, { reps: v })}
                        onBlur={() => x.reps && i === n - 1 && toast('Ćwiczenie zapisane')} />
                    </div>
                  ))}
                </div>
              )}
              {last && <p className="faint small mt8 num">Ostatnio ({last.date.slice(5).split('-').reverse().join('.')}): {last.sets.filter((x) => x.reps).map((x) => `${x.kg ?? '–'}×${x.reps}`).join(', ') || '—'}</p>}
              {best && <p className="small mt8">Szacowany maks (Epley): <b className="accent num">{isDips ? '+' : ''}{fmt(best, 1)} kg</b>{isDips ? <span className="faint"> doczepione, liczone z masą ciała {fmtKg(bw)} kg</span> : null}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function TmPanel() {
  const s = useSettings()
  const toast = useToast()
  return (
    <section className="card" aria-labelledby="h-tm">
      <div className="card-head"><h2 id="h-tm">Training Max</h2><span className="meta">90% maksa</span></div>
      <div className="grid2">
        <label className="field"><span>Ława (kg)</span><NumInput value={s.benchTM} onChange={(v) => v && saveSettings({ benchTM: v })} /></label>
        <label className="field"><span>Dipy: masa + obciążenie</span><NumInput value={s.dipsTM} onChange={(v) => v && saveSettings({ dipsTM: v })} /></label>
      </div>
      <p className="faint small mt8">Tydzień 4 liczy się z TM + {fmtKg(s.increment)} kg. Masa ciała do dipów: {fmtKg(s.weight)} kg (z wagi na ekranie Dziś).</p>
      <button className="btn btn-primary mt16" onClick={async () => {
        if (!confirm(`Zacząć cykl ${s.cycle + 1}? TM obu bojów wzrośnie o ${fmtKg(s.increment)} kg, tydzień wraca do 1.`)) return
        await saveSettings({ benchTM: s.benchTM + s.increment, dipsTM: s.dipsTM + s.increment, cycle: s.cycle + 1, week: 1 })
        toast(`Cykl ${s.cycle + 1}: TM +${fmtKg(s.increment)} kg`)
      }}>Zacznij nowy cykl</button>
    </section>
  )
}
