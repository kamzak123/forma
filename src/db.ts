import Dexie, { type EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import seed from './data/seed.json'

export type Slot = 'sniadanie' | 'obiad' | 'kolacja' | 'potrening'
export const SLOTS: { id: Slot; label: string; short: string }[] = [
  { id: 'sniadanie', label: 'Śniadanie', short: 'Śniad.' },
  { id: 'obiad', label: 'Obiad', short: 'Obiad' },
  { id: 'kolacja', label: 'Kolacja', short: 'Kolacja' },
  { id: 'potrening', label: 'Po treningu', short: 'Po tren.' },
]

export interface Product {
  id: string
  name: string
  brand?: string
  barcode?: string
  kcal: number
  p: number
  c: number
  f: number
  price?: number
  note?: string
  verify?: boolean
  photo?: string
  fav?: number // 1 | 0, indexable
  source: 'baza' | 'skan' | 'wlasny'
  createdAt: number
}

export interface MealItem { productId: string; g: number }
export interface Meal {
  id: string
  slot: Slot
  name: string
  prep: string
  items: MealItem[]
  custom?: boolean
}

export interface Macro { kcal: number; p: number; c: number; f: number }

export interface LogEntry extends Macro {
  id?: number
  date: string
  slot: Slot
  name: string
  mealId?: string
  factor: number
  detail?: string
}

export interface Weight { date: string; kg: number }

export interface SetRow { kg: number | null; reps: number | null }
export interface SetLog { id?: number; date: string; exercise: string; sets: SetRow[] }

export interface Settings {
  sex: 'm' | 'k'
  age: number
  height: number
  weight: number
  activity: number
  goal: 'masa' | 'utrzymanie' | 'redukcja'
  kcal: number
  protein: number
  fat: number
  benchTM: number
  dipsTM: number
  increment: number
  week: number // 1-4, 5 = deload
  cycle: number
  bar: number
  introSeen: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  sex: 'm', age: 25, height: 175, weight: 75, activity: 1.55, goal: 'masa',
  kcal: 3000, protein: 165, fat: 80,
  benchTM: 100, dipsTM: 135, increment: 2.5, week: 1, cycle: 1, bar: 20,
  introSeen: false,
}

class FormaDB extends Dexie {
  products!: EntityTable<Product, 'id'>
  meals!: EntityTable<Meal, 'id'>
  log!: EntityTable<LogEntry, 'id'>
  weights!: EntityTable<Weight, 'date'>
  sets!: EntityTable<SetLog, 'id'>
  kv!: EntityTable<{ key: string; value: unknown }, 'key'>
  constructor() {
    super('forma')
    this.version(1).stores({
      products: 'id, name, barcode, fav, source',
      meals: 'id, slot',
      log: '++id, date, slot',
      weights: 'date',
      sets: '++id, date, exercise, [exercise+date]',
      kv: 'key',
    })
    this.on('populate', (tx) => {
      const now = Date.now()
      tx.table('products').bulkAdd(
        seed.products.map((p) => ({ ...p, fav: 0, source: 'baza', createdAt: now })),
      )
      tx.table('meals').bulkAdd(seed.meals)
    })
  }
}

export const db = new FormaDB()

if (navigator.storage?.persist) navigator.storage.persist().catch(() => {})

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.kv.get('settings'), [])
  return { ...DEFAULT_SETTINGS, ...((s?.value as Partial<Settings>) ?? {}) }
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = ((await db.kv.get('settings'))?.value as Partial<Settings>) ?? {}
  await db.kv.put({ key: 'settings', value: { ...cur, ...patch } })
}

export const today = () => isoDate(new Date())
export function isoDate(d: Date) {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export async function exportBackup() {
  const data = {
    app: 'forma', version: 1, exported: new Date().toISOString(),
    products: await db.products.toArray(),
    meals: await db.meals.toArray(),
    log: await db.log.toArray(),
    weights: await db.weights.toArray(),
    sets: await db.sets.toArray(),
    kv: await db.kv.toArray(),
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

export async function importBackup(file: File) {
  const data = JSON.parse(await file.text())
  if (data.app !== 'forma') throw new Error('To nie jest kopia aplikacji Forma.')
  await db.transaction('rw', [db.products, db.meals, db.log, db.weights, db.sets, db.kv], async () => {
    await Promise.all([db.products.clear(), db.meals.clear(), db.log.clear(), db.weights.clear(), db.sets.clear(), db.kv.clear()])
    await db.products.bulkAdd(data.products)
    await db.meals.bulkAdd(data.meals)
    await db.log.bulkAdd(data.log)
    await db.weights.bulkAdd(data.weights)
    await db.sets.bulkAdd(data.sets)
    await db.kv.bulkAdd(data.kv)
  })
}
