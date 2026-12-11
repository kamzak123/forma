import { Camera, ChevronRight, Heart, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { motion } from 'motion/react'
import { db, type Product } from '../db'
import { fmt } from '../lib/calc'
import { useProducts } from '../hooks'
import Scanner, { lookupBarcode, resizePhoto } from '../components/Scanner'
import { Field, MacroDonut, NumInput, Seg, Sheet, useToast } from '../ui'

type Draft = Partial<Product> & { isNew?: boolean }

export default function Products() {
  const { list } = useProducts()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'fav' | 'mine'>('all')
  const [edit, setEdit] = useState<Draft | null>(null)
  const [scan, setScan] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [manualCode, setManualCode] = useState('')

  const shown = list
    .filter((p) => filter === 'all' || (filter === 'fav' ? p.fav === 1 : p.source !== 'baza'))
    .filter((p) => !q || `${p.name} ${p.brand ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.fav ?? 0) - (a.fav ?? 0) || a.name.localeCompare(b.name, 'pl'))

  const handleCode = useCallback(async (code: string) => {
    setStatus('Szukam produktu…')
    const local = await db.products.where('barcode').equals(code).first()
    if (local) { setScan(false); setStatus(null); setEdit(local); return }
    try {
      const r = await lookupBarcode(code)
      setScan(false); setStatus(null)
      setEdit({ isNew: true, barcode: code, name: r.name, brand: r.brand, kcal: r.kcal, p: r.p, c: r.c, f: r.f, photo: r.image, source: 'skan', fav: 1 })
      if (!r.found) setStatus('Nie ma tego kodu w Open Food Facts. Przepisz wartości z etykiety.')
    } catch {
      setScan(false)
      setEdit({ isNew: true, barcode: code, source: 'skan', fav: 1 })
      setStatus('Brak internetu. Przepisz wartości z etykiety.')
    }
  }, [])

  return (
    <>
      <header className="largetitle">
        <div><h1>Produkty</h1><p className="sub num">{list.length} w bazie · {list.filter((p) => p.fav === 1).length} ulubionych</p></div>
        <div className="flex" style={{ gap: 8 }}>
          <button className="btn btn-icon" aria-label="Dodaj ręcznie" onClick={() => setEdit({ isNew: true, source: 'wlasny', fav: 1 })}><Plus /></button>
          <button className="btn btn-accent" onClick={() => { setStatus(null); setScan(true) }}><ScanBarcode /> Skanuj</button>
        </div>
      </header>
      <div className="search"><Search /><input className="input" placeholder="Szukaj: nazwa, marka, kod" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="mt12"><Seg value={filter} onChange={setFilter} options={[{ v: 'all', label: 'Wszystkie' }, { v: 'fav', label: 'Ulubione' }, { v: 'mine', label: 'Moje' }]} /></div>
      <section className="card mt12" aria-labelledby="h-prod" style={{ paddingTop: 8, paddingBottom: 8 }}>
        <h2 id="h-prod" className="hide">Produkty, wartości na 100 g</h2>
        {shown.length === 0 && <div className="empty">{filter === 'fav' ? 'Nie masz jeszcze ulubionych. Zeskanuj produkt, który lubisz, albo dodaj serce na liście.' : 'Nic nie pasuje do wyszukiwania.'}</div>}
        {shown.map((p, i) => (
          <motion.button key={p.id} className="row" onClick={() => setEdit(p)}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 12) * 0.015 }}>
            <span className="pav">{p.photo ? <img src={p.photo} alt="" loading="lazy" /> : <MacroDonut p={p.p} c={p.c} f={p.f} />}</span>
            <div className="grow">
              <div className="title">{p.name}{p.fav === 1 && <Heart className="inline-heart" aria-label="ulubiony" />}</div>
              <div className="line2">{[p.brand, p.verify ? 'sprawdź z etykietą' : null].filter(Boolean).join(' · ') || 'na 100 g'}</div>
            </div>
            <div className="end num"><div style={{ fontWeight: 800, fontSize: 16 }}>{fmt(p.kcal)}<span className="unit">kcal</span></div><div className="line2" style={{ color: 'var(--protein)', fontWeight: 700 }}>{fmt(p.p, 1)} g B</div></div>
            <ChevronRight className="chev" />
          </motion.button>
        ))}
      </section>

      <Sheet open={scan} onClose={() => setScan(false)} title="Skanuj kod kreskowy">
        {scan && <Scanner onCode={handleCode} />}
        <p className="faint small mt12">{status ?? 'Nakieruj aparat na kod kreskowy na opakowaniu. Wartości pobiorę z Open Food Facts.'}</p>
        <div className="flex mt16">
          <input className="input" inputMode="numeric" placeholder="Albo wpisz kod" value={manualCode} onChange={(e) => setManualCode(e.target.value.replace(/\D/g, ''))} />
          <button className="btn" disabled={manualCode.length < 8} onClick={() => handleCode(manualCode)}>Szukaj</button>
        </div>
      </Sheet>

      <ProductEditor draft={edit} note={status} onClose={() => { setEdit(null); setStatus(null) }} />
    </>
  )
}

function ProductEditor({ draft, note, onClose }: { draft: Draft | null; note: string | null; onClose: () => void }) {
  const toast = useToast()
  const [d, setD] = useState<Draft | null>(null)
  const cur = d ?? draft
  const set = (patch: Partial<Product>) => setD({ ...(cur ?? {}), ...patch })
  const close = () => { setD(null); onClose() }
  const valid = !!cur?.name?.trim() && [cur?.kcal, cur?.p, cur?.c, cur?.f].every((v) => typeof v === 'number' && v >= 0)
  const kcalCheck = cur && valid ? Math.round(cur.p! * 4 + cur.c! * 4 + cur.f! * 9) : null
  const off = kcalCheck !== null && cur?.kcal ? Math.abs(kcalCheck - cur.kcal) / cur.kcal > 0.15 : false
  return (
    <Sheet open={!!draft} onClose={close} title={cur?.isNew ? 'Nowy produkt' : cur?.name ?? ''}
      action={cur && !cur.isNew ? (
        <button className="btn btn-icon" aria-label={cur.fav === 1 ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
          onClick={async () => { const fav = cur.fav === 1 ? 0 : 1; set({ fav }); await db.products.update(cur.id!, { fav }) }}>
          <Heart style={{ fill: cur.fav === 1 ? 'var(--protein)' : 'none', color: cur.fav === 1 ? 'var(--protein)' : undefined }} /></button>) : undefined}>
      {cur && (
        <>
          {note && <p className="pill pill-warn" style={{ height: 'auto', padding: '8px 12px', borderRadius: 12, whiteSpace: 'normal', display: 'block' }}>{note}</p>}
          <div className="flex mt12" style={{ alignItems: 'stretch', gap: 14 }}>
            <label className="photo" aria-label="Zdjęcie produktu">
              {cur.photo ? <img src={cur.photo} alt="" /> : <Camera />}
              <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; if (f) set({ photo: await resizePhoto(f) })
              }} />
            </label>
            <div className="list-gap" style={{ flex: 1 }}>
              <input className="input" placeholder="Nazwa, np. Skyr naturalny" value={cur.name ?? ''} onChange={(e) => set({ name: e.target.value })} aria-label="Nazwa" />
              <input className="input" placeholder="Marka (opcjonalnie)" value={cur.brand ?? ''} onChange={(e) => set({ brand: e.target.value })} aria-label="Marka" />
            </div>
          </div>
          <p className="label mt16">Wartości na 100 g, z etykiety</p>
          <div className="grid2 mt8">
            <Field label="Kalorie"><NumInput value={cur.kcal} suffix="kcal" onChange={(v) => set({ kcal: v ?? undefined })} /></Field>
            <Field label="Białko"><NumInput value={cur.p} suffix="g" onChange={(v) => set({ p: v ?? undefined })} /></Field>
            <Field label="Węglowodany"><NumInput value={cur.c} suffix="g" onChange={(v) => set({ c: v ?? undefined })} /></Field>
            <Field label="Tłuszcz"><NumInput value={cur.f} suffix="g" onChange={(v) => set({ f: v ?? undefined })} /></Field>
          </div>
          {off && <p className="small mt8" style={{ color: 'var(--warning)' }}>Z makro wychodzi ok. {kcalCheck} kcal – sprawdź, czy kalorie są przepisane dobrze.</p>}
          <div className="grid2 mt12">
            <Field label="Cena za kg (opcjonalnie)"><NumInput value={cur.price} suffix="zł" onChange={(v) => set({ price: v ?? undefined })} /></Field>
            <Field label="Kod kreskowy"><input className="input num" inputMode="numeric" value={cur.barcode ?? ''} onChange={(e) => set({ barcode: e.target.value })} /></Field>
          </div>
          {cur.note && <p className="faint small mt12">{cur.note}</p>}
          <button className="btn btn-primary btn-block mt20" disabled={!valid} onClick={async () => {
            const { isNew, ...rest } = cur
            const id = rest.id ?? `p-${Date.now()}`
            await db.products.put({ source: 'wlasny', createdAt: Date.now(), fav: 0, ...rest, id, name: rest.name!.trim() } as Product)
            toast(isNew ? 'Zapisano w bazie' : 'Zapisano zmiany')
            close()
          }}>Zapisz</button>
          {!cur.isNew && (
            <button className="btn btn-danger btn-block mt12" onClick={async () => {
              const used = (await db.meals.toArray()).filter((m) => m.items.some((i) => i.productId === cur.id)).length
              if (used && !confirm(`Ten produkt jest w ${used} posiłkach z menu. Usunąć mimo to?`)) return
              await db.products.delete(cur.id!); toast('Usunięto produkt'); close()
            }}><Trash2 /> Usuń produkt</button>
          )}
        </>
      )}
    </Sheet>
  )
}
