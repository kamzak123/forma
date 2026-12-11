import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type LogEntry, type Meal, type Product, type Slot } from './db'
import { ZERO, add, mealMacro, type Macro } from './lib/calc'

export function useProducts() {
  const list = useLiveQuery(() => db.products.toArray(), []) ?? []
  const map = useMemo(() => new Map(list.map((p) => [p.id, p])), [list])
  return { list, map }
}

export function useMeals() {
  return useLiveQuery(() => db.meals.toArray(), []) ?? []
}

export function useDayLog(date: string) {
  const entries = useLiveQuery(() => db.log.where('date').equals(date).toArray(), [date]) ?? []
  const total = entries.reduce<Macro>((a, e) => add(a, e), ZERO)
  const bySlot = (s: Slot) => entries.filter((e) => e.slot === s)
  return { entries, total, bySlot }
}

/** Rank meals for a slot by how well they fill what is left of the day. */
export function rankMeals(meals: Meal[], products: Map<string, Product>, remaining: Macro, slotsLeft: number) {
  const n = Math.max(1, slotsLeft)
  const want = { kcal: remaining.kcal / n, p: remaining.p / n }
  return meals
    .map((m) => {
      const mac = mealMacro(m, products)
      const score = want.kcal > 50
        ? Math.abs(mac.kcal - want.kcal) / want.kcal + 0.6 * Math.max(0, (want.p - mac.p) / Math.max(want.p, 1))
        : mac.kcal / 1000
      return { meal: m, mac, score }
    })
    .sort((a, b) => a.score - b.score)
}

export async function logMeal(date: string, slot: Slot, name: string, mac: Macro, factor: number, mealId?: string, detail?: string) {
  const e: LogEntry = { date, slot, name, mealId, factor, detail, kcal: mac.kcal, p: mac.p, c: mac.c, f: mac.f }
  await db.log.add(e)
}
