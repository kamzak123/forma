import type { Macro, Meal, Product, Settings } from '../db'
export type { Macro }
import seed from '../data/seed.json'

export const ZERO: Macro = { kcal: 0, p: 0, c: 0, f: 0 }

export function add(a: Macro, b: Macro): Macro {
  return { kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f }
}
export function scale(m: Macro, k: number): Macro {
  return { kcal: m.kcal * k, p: m.p * k, c: m.c * k, f: m.f * k }
}
export function fromProduct(p: Pick<Product, 'kcal' | 'p' | 'c' | 'f'>, g: number): Macro {
  return scale({ kcal: p.kcal, p: p.p, c: p.c, f: p.f }, g / 100)
}
export function mealMacro(meal: Meal, products: Map<string, Product>): Macro {
  return meal.items.reduce((acc, it) => {
    const p = products.get(it.productId)
    return p ? add(acc, fromProduct(p, it.g)) : acc
  }, ZERO)
}
export const r0 = (n: number) => Math.round(n)
export const fmt = (n: number, d = 0) =>
  n.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d })
/** 87,5 · 65 · 26,25 */
export const fmtKg = (n: number) => n.toLocaleString('pl-PL', { maximumFractionDigits: 2 })

/* ---------- targets ---------- */
export function carbsFor(s: Pick<Settings, 'kcal' | 'protein' | 'fat'>) {
  return Math.max(0, Math.round((s.kcal - s.protein * 4 - s.fat * 9) / 4))
}
export function targets(s: Settings): Macro {
  return { kcal: s.kcal, p: s.protein, c: carbsFor(s), f: s.fat }
}

/* ---------- energy ---------- */
export const ACTIVITY = [
  { v: 1.2, label: 'Siedzący, bez treningu' },
  { v: 1.375, label: 'Lekka: 1–3 treningi' },
  { v: 1.55, label: 'Średnia: 3–5 treningów' },
  { v: 1.725, label: 'Wysoka: 6–7 treningów' },
  { v: 1.9, label: 'Bardzo wysoka: fizyczna praca + trening' },
]
export function bmrMifflin(sex: 'm' | 'k', kg: number, cm: number, age: number) {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161)
}
export function bmrKatch(kg: number, bodyFatPct: number) {
  return 370 + 21.6 * kg * (1 - bodyFatPct / 100)
}
export const GOALS = {
  masa: { label: 'Masa', k: 1.1, note: '+10%: ok. 0,25–0,5 kg na tydzień' },
  utrzymanie: { label: 'Utrzymanie', k: 1, note: 'Waga stoi w miejscu' },
  redukcja: { label: 'Redukcja', k: 0.8, note: '−20%: ok. 0,5–0,75 kg na tydzień' },
} as const

/* ---------- strength ---------- */
export function e1rm(kg: number, reps: number) {
  if (reps <= 1) return { epley: kg, brzycki: kg, lombardi: kg, avg: kg }
  const epley = kg * (1 + reps / 30)
  const brzycki = reps < 37 ? (kg * 36) / (37 - reps) : epley
  const lombardi = kg * Math.pow(reps, 0.1)
  return { epley, brzycki, lombardi, avg: (epley + brzycki + lombardi) / 3 }
}
export const mround = (x: number, step: number) => Math.round(x / step) * step

export type Scheme = { pct: number; reps: string }[]
export const WEEKS: { name: string; scheme: Scheme; rir: string; note: string }[] = [
  { name: 'Tydzień 1 – piątki', scheme: [{ pct: 65, reps: '5' }, { pct: 75, reps: '5' }, { pct: 85, reps: '5+' }], rir: '2–3', note: 'Ramiona 2 serie, bez upadku' },
  { name: 'Tydzień 2 – trójki', scheme: [{ pct: 70, reps: '3' }, { pct: 80, reps: '3' }, { pct: 90, reps: '3+' }], rir: '1–2', note: 'Ramiona 3 serie, ostatnia do upadku' },
  { name: 'Tydzień 3 – 5/3/1', scheme: [{ pct: 75, reps: '5' }, { pct: 85, reps: '3' }, { pct: 95, reps: '1+' }], rir: '0–1', note: 'Ramiona 4 serie' },
  { name: 'Tydzień 4 – nowy cykl, TM +2,5', scheme: [{ pct: 65, reps: '5' }, { pct: 75, reps: '5' }, { pct: 85, reps: '5+' }], rir: '0–1', note: 'Ramiona 4 serie' },
  { name: 'Deload', scheme: [{ pct: 40, reps: '5' }, { pct: 50, reps: '5' }, { pct: 60, reps: '5' }], rir: '2–3', note: 'Ramiona tylko Pn i Pt, reszta połowa serii' },
]

export function benchKg(tm: number, pct: number) { return mround((tm * pct) / 100, 2.5) }
/** added load on the dip belt; null = bodyweight only */
export function dipsAdded(tm: number, pct: number, bw: number) {
  const x = (tm * pct) / 100 - bw
  return x <= 0 ? null : mround(x, 1.25)
}

export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export function platesPerSide(total: number, bar: number, avail = PLATES) {
  let side = (total - bar) / 2
  const out: number[] = []
  if (side <= 0) return { plates: out, rest: Math.max(0, side) }
  for (const p of avail) {
    while (side >= p - 1e-9) { out.push(p); side -= p }
  }
  return { plates: out, rest: Math.round(side * 100) / 100 }
}

/* ---------- training plan ---------- */
export type Exercise = { name: string; cat: string | null; sets: number | null; reps: string; tech: string }
export type Day = { title: string; lift: 'BENCH' | 'DIPS' | null; exercises: Exercise[] }
export const DAYS = seed.days as Day[]
export const TECH = seed.technique as Record<string, string>

export function setsFor(e: Exercise, week: number): number {
  const w = Math.min(week, 4) - 1
  if (e.cat === 'arm') return [2, 3, 4, 4][w]
  if (e.cat === 'armfix') return 2
  if (e.cat === 'chest') return [2, 3, 3, 3][w]
  return e.sets ?? 2
}

export type PlanRow = { key: string; name: string; sets: number; reps: string; rir: string; tech: string; target?: string; main?: boolean }

export function planForDay(dayIdx: number, s: Settings): { title: string; off: boolean; rows: PlanRow[] } {
  const d = DAYS[dayIdx]
  const deload = s.week === 5
  const wk = WEEKS[s.week - 1]
  const tmB = s.week >= 4 ? s.benchTM + s.increment : s.benchTM
  const tmD = s.week >= 4 ? s.dipsTM + s.increment : s.dipsTM
  if (deload && /^(WTOREK|CZWARTEK|SOBOTA)/.test(d.title)) return { title: d.title.split(' –')[0] + ' – wolne (deload)', off: true, rows: [] }
  const rows: PlanRow[] = []
  if (d.lift) {
    const bench = d.lift === 'BENCH'
    const name = bench ? 'Ława' : 'Dipy'
    const w = (p: number) => {
      if (bench) return `${fmtKg(benchKg(tmB, p))} kg`
      const a = dipsAdded(tmD, p, s.weight)
      return a === null ? 'masa ciała' : `+${fmtKg(a)} kg`
    }
    if (!deload) rows.push({ key: `${name}-rozgrzewka`, name: `${name} – rozgrzewka`, sets: 3, reps: '5 / 5 / 3', rir: '–', tech: '40% / 50% / 60% TM', target: [40, 50, 60].map(w).join(' · ') })
    wk.scheme.forEach((sc, i) => rows.push({
      key: `${name}-s${i + 1}`, name: `${name} – seria ${i + 1}${sc.reps.endsWith('+') ? ' (AMRAP)' : ''}`,
      sets: 1, reps: sc.reps, rir: sc.reps.endsWith('+') ? '1' : '–', tech: `${sc.pct}% TM. ${TECH[bench ? 'lawa' : 'dipy']}`, target: w(sc.pct), main: true,
    }))
    if (!deload) rows.push({ key: `${name}-fsl`, name: `${name} – FSL`, sets: bench ? 5 : 3, reps: '5', rir: '2–3', tech: `First Set Last: ciężar z serii 1 (${wk.scheme[0].pct}% TM).`, target: w(wk.scheme[0].pct), main: true })
  }
  for (const e of d.exercises) {
    let sets = setsFor(e, s.week)
    if (deload) {
      if (e.cat === 'arm' || e.cat === 'armfix') { if (!d.lift) continue; sets = 2 }
      else if (e.cat === 'chest') sets = 2
      else sets = Math.max(1, Math.ceil((e.sets ?? 2) / 2))
    }
    const rir = deload ? '2–3' : e.cat === 'arm' || e.cat === 'armfix' || e.cat === 'chest' ? wk.rir : '1–2'
    rows.push({ key: e.name, name: e.name, sets, reps: e.reps, rir, tech: TECH[e.tech] })
  }
  return { title: d.title, off: false, rows }
}

/* ---------- weight ---------- */
export function weekAdvice(delta: number | null) {
  if (delta === null) return null
  if (delta < 0.2) return { text: 'Dodaj ok. 200 kcal', tone: 'warn' as const }
  if (delta > 0.6) return { text: 'Odejmij ok. 200 kcal', tone: 'warn' as const }
  return { text: 'Tempo dobre – bez zmian', tone: 'ok' as const }
}
