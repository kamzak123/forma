import { Calculator, ChevronRight, Database, Disc3, Download, Flame, Scale, TrendingUp, Upload } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useState } from 'react'
import { db, exportBackup, importBackup, isoDate, saveSettings, useSettings, type Settings } from '../db'
import {
  ACTIVITY, benchKg, bmrKatch, bmrMifflin, carbsFor, dipsAdded, e1rm, fmt, fmtKg, GOALS, mround, platesPerSide, WEEKS, weekAdvice,
} from '../lib/calc'
import { Field, NumInput, Num, Seg, Sheet, useToast } from '../ui'

const Barbell3D = lazy(() => import('../components/Barbell3D'))

const TOOLS = [
  { id: 'waga', title: 'Waga', sub: 'Wykres, średnie tygodniowe, korekta kalorii', icon: Scale, color: '#4ea8ff' },
  { id: 'cele', title: 'Zapotrzebowanie i cele', sub: 'Mifflin-St Jeor, Katch-McArdle, makro', icon: Flame, color: '#ff5a6e' },
  { id: 'talerze', title: 'Talerze na sztangę', sub: 'Ile założyć na stronę, w 3D', icon: Disc3, color: '#c6f24e' },
  { id: '1rm', title: 'Maks na 1 powtórzenie', sub: 'Epley, Brzycki, Lombardi i tabela %', icon: TrendingUp, color: '#ffb23f' },
  { id: '531', title: 'Kalkulator 5/3/1', sub: 'Ciężary na cały cykl dla dowolnego boju', icon: Calculator, color: '#b48cff' },
  { id: 'dane', title: 'Kopia zapasowa', sub: 'Eksport i import wszystkich danych', icon: Database, color: '#a1a1a8' },
] as const
type ToolId = (typeof TOOLS)[number]['id']

export default function Tools({ open: initial }: { open?: string }) {
  const [open, setOpen] = useState<ToolId | null>(null)
  useEffect(() => { if (initial) setOpen(initial as ToolId) }, [initial])
  const t = TOOLS.find((x) => x.id === open)
  return (
    <>
      <header className="largetitle"><div><h1>Narzędzia</h1><p className="sub">Kalkulatory, waga i twoje dane</p></div></header>
      <section className="card" aria-labelledby="h-tools" style={{ paddingTop: 6, paddingBottom: 6 }}>
        <h2 id="h-tools" className="hide">Narzędzia</h2>
        {TOOLS.map((x) => (
          <button key={x.id} className="row" onClick={() => setOpen(x.id)}>
            <span className="pav" style={{ background: `${x.color}22`, color: x.color, width: 40, height: 40, borderRadius: 12 }}><x.icon size={20} strokeWidth={2.2} /></span>
            <div className="grow"><div className="title">{x.title}</div><div className="line2">{x.sub}</div></div>
            <ChevronRight className="chev" />
          </button>
        ))}
      </section>
      <p className="faint small mt16" style={{ padding: '0 4px' }}>Dane są tylko w tym telefonie. Raz na jakiś czas zrób kopię zapasową.</p>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={t?.title ?? ''}>
        {open === 'waga' && <WeightTool />}
        {open === 'cele' && <GoalsTool />}
        {open === 'talerze' && <PlatesTool />}
        {open === '1rm' && <OneRmTool />}
        {open === '531' && <WendlerTool />}
        {open === 'dane' && <DataTool />}
      </Sheet>
    </>
  )
}

/* ---------- weight ---------- */
function mondayOf(d: string) {
  const dt = new Date(d + 'T12:00:00')
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7))
  return isoDate(dt)
}
function WeightTool() {
  const all = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? []
  const weeks = new Map<string, number[]>()
  all.forEach((w) => { const k = mondayOf(w.date); weeks.set(k, [...(weeks.get(k) ?? []), w.kg]) })
  const rows = [...weeks.entries()].map(([wk, v]) => ({ wk, avg: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100, n: v.length }))
  const withDelta = rows.map((r, i) => ({ ...r, delta: i > 0 ? Math.round((r.avg - rows[i - 1].avg) * 100) / 100 : null }))
  const last = withDelta.at(-1)
  const advice = weekAdvice(withDelta.length > 1 ? last!.delta : null)

  const W = 340, H = 170, P = { l: 34, r: 8, t: 10, b: 22 }
  const pts = all.slice(-56)
  const minKg = Math.floor(Math.min(...pts.map((p) => p.kg), ...rows.map((r) => r.avg)) - 0.5)
  const maxKg = Math.ceil(Math.max(...pts.map((p) => p.kg)) + 0.5)
  const t0 = pts.length ? new Date(pts[0].date).getTime() : 0
  const t1 = pts.length ? Math.max(new Date(pts.at(-1)!.date).getTime(), t0 + 6 * 864e5) : 1
  const x = (d: string) => P.l + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - P.l - P.r)
  const y = (kg: number) => P.t + (1 - (kg - minKg) / Math.max(1, maxKg - minKg)) * (H - P.t - P.b)
  const avgPts = withDelta.filter((r) => new Date(r.wk).getTime() >= t0 - 6 * 864e5).map((r) => {
    const mid = new Date(r.wk + 'T12:00:00'); mid.setDate(mid.getDate() + 3)
    return { d: isoDate(new Date(Math.min(Math.max(mid.getTime(), t0), t1))), kg: r.avg }
  })
  const ticks = [minKg, (minKg + maxKg) / 2, maxKg]

  return (
    <>
      <div className="grid2">
        <div className="inset"><div className="label">Średnia z tygodnia</div><div className="kpi mt8">{last ? <><Num value={last.avg} d={2} /><span className="unit">kg</span></> : '—'}</div></div>
        <div className="inset"><div className="label">Zmiana od poprzedniego tygodnia</div>
          <div className="kpi mt8">{last?.delta != null ? <>{last.delta > 0 ? '+' : ''}{fmt(last.delta, 2)}<span className="unit">kg</span></> : <span className="faint">—</span>}</div></div>
      </div>
      {advice && <p className={`pill ${advice.tone === 'ok' ? 'pill-kcal' : 'pill-warn'} mt12`} style={{ height: 30, padding: '0 14px', fontSize: 14 }}>{advice.text}</p>}
      <p className="faint small mt8">Na masie celuj w +0,25–0,5 kg na tydzień. Pierwszy tydzień po redukcji może skoczyć o 1–2 kg przez wodę – nie zmieniaj jeszcze kalorii.</p>
      {pts.length >= 2 ? (
        <svg viewBox={`0 0 ${W} ${H}`} className="mt16" style={{ width: '100%', height: 'auto' }} role="img" aria-label="Wykres wagi z ostatnich 8 tygodni">
          {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#2b2b2b" strokeDasharray="2 4" />
            <text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#949494" className="num">{fmt(t, 1)}</text></g>)}
          {pts.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r={2.4} fill="#6b6b6b" />)}
          {avgPts.length > 1 && <polyline points={avgPts.map((p) => `${x(p.d)},${y(p.kg)}`).join(' ')} fill="none" stroke="var(--kcal)" strokeWidth={2} />}
          {avgPts.map((p) => <circle key={p.d} cx={x(p.d)} cy={y(p.kg)} r={3.2} fill="var(--kcal)" />)}
          <text x={P.l} y={H - 4} fontSize="10" fill="#949494">{pts[0].date.slice(5).split('-').reverse().join('.')}</text>
          <text x={W - P.r} y={H - 4} fontSize="10" fill="#949494" textAnchor="end">{pts.at(-1)!.date.slice(5).split('-').reverse().join('.')}</text>
        </svg>
      ) : <div className="empty mt16">Wpisuj wagę codziennie na ekranie Dziś. Wykres pojawi się po dwóch pomiarach.</div>}
      {pts.length >= 2 && <div className="flex small faint mt8" style={{ gap: 16 }}><span className="flex" style={{ gap: 6 }}><i className="dot-l" style={{ background: '#6b6b6b' }} />Pomiar</span><span className="flex" style={{ gap: 6 }}><i className="dot-l" style={{ background: 'var(--kcal)' }} />Średnia tygodnia</span></div>}
      {withDelta.length > 0 && (
        <div className="mt16">
          {[...withDelta].reverse().slice(0, 8).map((r) => (
            <div className="row" key={r.wk} style={{ minHeight: 48 }}>
              <div className="grow">Tydzień od {r.wk.slice(5).split('-').reverse().join('.')}<div className="line2">{r.n} {r.n === 1 ? 'pomiar' : r.n < 5 ? 'pomiary' : 'pomiarów'}</div></div>
              <div className="end num"><b style={{ fontWeight: 600 }}>{fmt(r.avg, 2)}</b><span className="unit">kg</span>
                <div className="line2">{r.delta == null ? '—' : `${r.delta > 0 ? '+' : ''}${fmt(r.delta, 2)} kg`}</div></div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/* ---------- energy + macros ---------- */
function GoalsTool() {
  const s = useSettings()
  const toast = useToast()
  const [bf, setBf] = useState<number | null>(15)
  const set = (p: Partial<Settings>) => saveSettings(p)
  const mif = bmrMifflin(s.sex, s.weight, s.height, s.age)
  const katch = bf ? bmrKatch(s.weight, bf) : null
  const tdee = mif * s.activity
  const goal = GOALS[s.goal]
  const suggested = mround(tdee * goal.k, 50)
  const carbs = carbsFor(s)
  const pPerKg = s.protein / s.weight
  return (
    <>
      <Seg value={s.sex} onChange={(v) => set({ sex: v })} options={[{ v: 'm', label: 'Mężczyzna' }, { v: 'k', label: 'Kobieta' }]} />
      <div className="grid3 mt12">
        <Field label="Wiek"><NumInput value={s.age} onChange={(v) => v && set({ age: v })} /></Field>
        <Field label="Wzrost"><NumInput value={s.height} suffix="cm" onChange={(v) => v && set({ height: v })} /></Field>
        <Field label="Waga"><NumInput value={s.weight} suffix="kg" onChange={(v) => v && set({ weight: v })} /></Field>
      </div>
      <div className="mt12"><Field label="Aktywność">
        <select className="input" value={s.activity} onChange={(e) => set({ activity: +e.target.value })}>
          {ACTIVITY.map((a) => <option key={a.v} value={a.v}>{a.label} (×{fmt(a.v, 3).replace(/0+$/, '')})</option>)}
        </select>
      </Field></div>
      <div className="grid2 mt12">
        <div className="inset"><div className="label">Przemiana podstawowa</div><div className="kpi mt8"><Num value={mif} /><span className="unit">kcal</span></div><div className="faint small">Mifflin-St Jeor</div></div>
        <div className="inset"><div className="label">Utrzymanie (TDEE)</div><div className="kpi mt8"><Num value={tdee} /><span className="unit">kcal</span></div><div className="faint small">BMR × aktywność</div></div>
      </div>
      <div className="flex mt12" style={{ alignItems: 'end' }}>
        <div style={{ width: 120 }}><Field label="Tłuszcz ciała"><NumInput value={bf} suffix="%" onChange={setBf} /></Field></div>
        <p className="small muted" style={{ paddingBottom: 12 }}>Katch-McArdle: {katch ? <b className="num" style={{ color: '#fff' }}>{fmt(katch)} kcal</b> : '—'} BMR{katch ? `, TDEE ${fmt(katch * s.activity)} kcal` : ''}</p>
      </div>

      <p className="label" style={{ margin: '24px 0 10px' }}>Cel</p>
      <Seg value={s.goal} onChange={(v) => set({ goal: v })} options={Object.entries(GOALS).map(([k, g]) => ({ v: k as Settings['goal'], label: g.label }))} />
      <div className="between mt12">
        <p className="small muted">{goal.note}. Propozycja: <b className="num" style={{ color: '#fff' }}>{fmt(suggested)} kcal</b></p>
        <button className="btn" onClick={() => { set({ kcal: suggested }); toast(`Cel: ${fmt(suggested)} kcal`) }}>Ustaw</button>
      </div>

      <p className="label" style={{ margin: '24px 0 10px' }}>Twój cel dzienny</p>
      <div className="grid3">
        <Field label="Kalorie"><NumInput value={s.kcal} suffix="kcal" onChange={(v) => v && set({ kcal: v })} /></Field>
        <Field label="Białko"><NumInput value={s.protein} suffix="g" onChange={(v) => v && set({ protein: v })} /></Field>
        <Field label="Tłuszcz"><NumInput value={s.fat} suffix="g" onChange={(v) => v && set({ fat: v })} /></Field>
      </div>
      <div className="inset mt12">
        <div className="between"><span className="muted small">Węglowodany (reszta kalorii)</span><b className="num">{fmt(carbs)} g</b></div>
        <div className="split mt12" aria-hidden>
          <i style={{ flex: s.protein * 4, background: 'var(--protein)' }} /><i style={{ flex: carbs * 4, background: 'var(--carbs)' }} /><i style={{ flex: s.fat * 9, background: 'var(--fat)' }} />
        </div>
        <div className="flex small faint mt8 wrap" style={{ gap: 14 }}>
          <span>Białko {fmt((s.protein * 400) / s.kcal)}%</span><span>Węgle {fmt((carbs * 400) / s.kcal)}%</span><span>Tłuszcz {fmt((s.fat * 900) / s.kcal)}%</span>
        </div>
      </div>
      <p className="faint small mt12">Białko: {fmt(pPerKg, 1)} g/kg masy ciała (dobry zakres na masie: 1,6–2,2). Tłuszcz: min. ok. 0,8 g/kg. Ten wynik to punkt startowy – po 2 tygodniach koryguj go według średniej wagi.</p>
    </>
  )
}

/* ---------- plates ---------- */
function PlatesTool() {
  const s = useSettings()
  const [kg, setKg] = useState<number | null>(100)
  const total = kg ?? 0
  const { plates, rest } = platesPerSide(total, s.bar)
  const loaded = s.bar + plates.reduce((a, b) => a + b, 0) * 2
  return (
    <>
      <Suspense fallback={<div className="canvas3d" style={{ height: 240 }} />}><Barbell3D plates={plates} height={240} /></Suspense>
      <div className="grid2 mt16">
        <Field label="Ciężar całkowity"><NumInput value={kg} suffix="kg" onChange={setKg} /></Field>
        <Field label="Gryf"><NumInput value={s.bar} suffix="kg" onChange={(v) => v && saveSettings({ bar: v })} /></Field>
      </div>
      <div className="chips mt12">{[-5, -2.5, 2.5, 5].map((d) => <button key={d} className="chip" onClick={() => setKg(Math.max(s.bar, total + d))}>{d > 0 ? '+' : '−'}{fmtKg(Math.abs(d))}</button>)}</div>
      <div className="inset mt16">
        <div className="label">Na każdą stronę</div>
        <div className="kpi mt8" style={{ fontSize: 22 }}>{plates.length ? plates.map(fmtKg).join(' + ') : 'Pusty gryf'}</div>
        <p className="small muted mt8 num">Na sztandze: {fmtKg(loaded)} kg{rest > 0 ? ` · brakuje ${fmtKg(rest * 2)} kg (nie da się ułożyć z talerzy do 1,25 kg)` : ''}</p>
      </div>
    </>
  )
}

/* ---------- 1RM ---------- */
function OneRmTool() {
  const [kg, setKg] = useState<number | null>(85)
  const [reps, setReps] = useState<number | null>(8)
  const r = kg && reps ? e1rm(kg, reps) : null
  return (
    <>
      <div className="grid2">
        <Field label="Ciężar"><NumInput value={kg} suffix="kg" onChange={setKg} /></Field>
        <Field label="Powtórzenia"><NumInput value={reps} onChange={setReps} /></Field>
      </div>
      {r && (
        <>
          <div className="inset mt16">
            <div className="label">Szacowany maks (średnia 3 wzorów)</div>
            <div className="kpi accent mt8" style={{ fontSize: 34 }}><Num value={r.avg} d={1} /><span className="unit">kg</span></div>
            <div className="flex small faint mt8 wrap num" style={{ gap: 14 }}><span>Epley {fmt(r.epley, 1)}</span><span>Brzycki {fmt(r.brzycki, 1)}</span><span>Lombardi {fmt(r.lombardi, 1)}</span></div>
          </div>
          {reps! > 10 && <p className="small mt8" style={{ color: 'var(--warning)' }}>Powyżej 10 powtórzeń wzory są mało dokładne.</p>}
          <div className="mt16">
            {[100, 95, 90, 85, 80, 75, 70, 65, 60].map((p) => (
              <div className="row" key={p} style={{ minHeight: 44, padding: '8px 0' }}>
                <div className="grow num">{p}%</div>
                <div className="end num"><b style={{ fontWeight: 600 }}>{fmtKg(mround((r.avg * p) / 100, 2.5))}</b><span className="unit">kg</span></div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

/* ---------- 5/3/1 ---------- */
function WendlerTool() {
  const s = useSettings()
  const [mode, setMode] = useState<'sztanga' | 'dipy'>('sztanga')
  const [max, setMax] = useState<number | null>(120)
  const tm = mode === 'sztanga' ? mround((max ?? 0) * 0.9, 2.5) : mround((s.weight + (max ?? 0)) * 0.9, 1.25)
  const w = (p: number, t: number) => {
    if (mode === 'sztanga') return `${fmtKg(benchKg(t, p))} kg`
    const a = dipsAdded(t, p, s.weight)
    return a === null ? 'masa ciała' : `+${fmtKg(a)} kg`
  }
  return (
    <>
      <Seg value={mode} onChange={setMode} options={[{ v: 'sztanga', label: 'Sztanga' }, { v: 'dipy', label: 'Dipy / podciąganie' }]} />
      <div className="grid2 mt12">
        <Field label={mode === 'sztanga' ? 'Maks (1RM)' : 'Maks doczepione'}><NumInput value={max} suffix="kg" onChange={setMax} /></Field>
        <div className="inset"><div className="label">Training Max</div><div className="kpi mt8 num">{fmtKg(tm)}<span className="unit">kg</span></div></div>
      </div>
      {mode === 'dipy' && <p className="faint small mt8">Liczone od masy ciała ({fmtKg(s.weight)} kg) + obciążenia; wynik to ciężar do doczepienia.</p>}
      {WEEKS.map((wk, i) => (
        <div key={wk.name} className="mt16">
          <div className="between"><b style={{ fontWeight: 600 }}>{wk.name}</b><span className="faint small">RIR {wk.rir}</span></div>
          <div className="wk mt8">
            {wk.scheme.map((sc) => (
              <div key={sc.pct} className="inset" style={{ padding: 12 }}>
                <div className="faint small num">{sc.pct}% × {sc.reps}</div>
                <div className="num mt8" style={{ fontWeight: 600 }}>{w(sc.pct, i >= 3 ? tm + s.increment : tm)}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="faint small mt16">Rozgrzewka: 40/50/60% TM. FSL: 3–5 serii po 5 z ciężarem pierwszej serii. Tydzień 4 i deload liczone z TM + {fmtKg(s.increment)} kg.</p>
    </>
  )
}

/* ---------- data ---------- */
function DataTool() {
  const toast = useToast()
  const counts = useLiveQuery(async () => ({ p: await db.products.count(), l: await db.log.count(), w: await db.weights.count(), s: await db.sets.count() }), [])
  return (
    <>
      <p className="muted">Wszystko jest zapisane tylko w tym urządzeniu: {counts ? <span className="num">{counts.p} produktów, {counts.l} wpisów jedzenia, {counts.w} pomiarów wagi, {counts.s} zapisanych ćwiczeń</span> : '…'}.</p>
      <p className="faint small mt8">Dodaj aplikację do ekranu początkowego (Udostępnij → Do ekranu początk.). Wtedy iPhone nie kasuje jej danych.</p>
      <button className="btn btn-primary btn-block mt20" onClick={async () => {
        const blob = await exportBackup()
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob); a.download = `forma-kopia-${isoDate(new Date())}.json`; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }}><Download /> Zapisz kopię do pliku</button>
      <label className="btn btn-block mt12" style={{ height: 52 }}>
        <Upload /> Wczytaj kopię z pliku
        <input type="file" accept="application/json,.json" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return
          if (!confirm('Wczytanie kopii zastąpi wszystkie obecne dane. Kontynuować?')) return
          try { await importBackup(f); toast('Wczytano kopię') } catch (err) { toast(err instanceof Error ? err.message : 'Nie udało się wczytać pliku') }
        }} />
      </label>
    </>
  )
}
