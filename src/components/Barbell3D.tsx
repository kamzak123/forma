import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const DIAM: Record<number, number> = { 25: 0.45, 20: 0.45, 15: 0.4, 10: 0.33, 5: 0.235, 2.5: 0.19, 1.25: 0.16 }
const THICK: Record<number, number> = { 25: 0.054, 20: 0.046, 15: 0.04, 10: 0.033, 5: 0.026, 2.5: 0.02, 1.25: 0.016 }
const SLEEVE_START = 0.66
/** Competition colours, same as the plate chips in the UI. */
const COLOR: Record<number, [string, string]> = {
  25: ['#d92d33', '#ffffff'], 20: ['#2a62f0', '#ffffff'], 15: ['#f5b821', '#111111'], 10: ['#27a866', '#ffffff'],
  5: ['#e9e9e9', '#111111'], 2.5: ['#26262b', '#ffffff'], 1.25: ['#8a8a92', '#111111'],
}

const texCache = new Map<string, THREE.Texture>()
function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const hit = texCache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  texCache.set(key, t)
  return t
}

/** Plate face: coloured rubber, raised lip, steel hub and the weight printed twice. */
function faceTex(kg: number) {
  const [bg, fg] = COLOR[kg] ?? ['#333', '#fff']
  return canvasTex(`face-${kg}`, 512, 512, (g) => {
    const c = 256
    g.fillStyle = bg; g.fillRect(0, 0, 512, 512)
    const shade = (r0: number, r1: number, a: number) => {
      g.beginPath(); g.arc(c, c, r1, 0, Math.PI * 2); g.arc(c, c, r0, 0, Math.PI * 2, true)
      g.fillStyle = `rgba(0,0,0,${a})`; g.fill()
    }
    shade(232, 256, 0.0)
    shade(212, 232, 0.28)   // groove inside the lip
    shade(96, 112, 0.22)    // step towards the hub
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 3
    g.beginPath(); g.arc(c, c, 246, 0, Math.PI * 2); g.stroke()
    const hub = g.createRadialGradient(c - 20, c - 20, 10, c, c, 96)
    hub.addColorStop(0, '#f4f4f4'); hub.addColorStop(1, '#9a9a9a')
    g.fillStyle = hub; g.beginPath(); g.arc(c, c, 92, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(c, c, 58, 0, Math.PI * 2); g.fill()
    const label = kg % 1 ? String(kg).replace('.', ',') : String(kg)
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `800 ${kg >= 10 ? 74 : 66}px -apple-system, "SF Pro Rounded", "Nunito Variable", system-ui, sans-serif`
    for (const [y, rot] of [[c - 158, 0], [c + 158, Math.PI]] as const) {
      g.save(); g.translate(c, y); g.rotate(rot); g.fillText(label, 0, 0)
      g.font = '700 24px -apple-system, system-ui, sans-serif'; g.globalAlpha = 0.8; g.fillText('KG', 0, 46); g.restore()
      g.font = `800 ${kg >= 10 ? 74 : 66}px -apple-system, "SF Pro Rounded", "Nunito Variable", system-ui, sans-serif`
    }
  })
}

/** Diamond knurl for the grip. */
function knurlTex() {
  const t = canvasTex('knurl', 256, 256, (g) => {
    g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 256, 256)
    g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 2
    for (let i = -256; i < 512; i += 10) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke()
      g.beginPath(); g.moveTo(i, 256); g.lineTo(i + 256, 0); g.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 14)
  return t
}

function shadowTex() {
  return canvasTex('shadow', 256, 64, (g) => {
    const r = g.createRadialGradient(128, 32, 0, 128, 32, 128)
    r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(1, 'rgba(0,0,0,0)')
    g.setTransform(1, 0, 0, 0.25, 0, 24); g.fillStyle = r; g.fillRect(0, -100, 256, 400)
  })
}

function Env() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = tex
    return () => { tex.dispose(); pm.dispose() }
  }, [gl, scene])
  return null
}

function Plate({ kg, x, side, index }: { kg: number; x: number; side: 1 | -1; index: number }) {
  const ref = useRef<THREE.Group>(null)
  const born = useRef(performance.now() + index * 70)
  const d = DIAM[kg] ?? 0.2
  const t = THICK[kg] ?? 0.02
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const k = Math.min(1, Math.max(0, (performance.now() - born.current) / 520))
    const e = 1 - Math.pow(1 - k, 3)
    g.position.x = side * (x + t / 2 + (1 - e) * 0.55)
    g.scale.setScalar(0.6 + 0.4 * e)
  })
  const [bg] = COLOR[kg] ?? ['#333']
  const face = faceTex(kg)
  return (
    <group ref={ref} position={[side * (x + 0.6), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <mesh>
        <cylinderGeometry args={[d / 2, d / 2, t, 72, 1, true]} />
        <meshStandardMaterial color={bg} roughness={0.62} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, (s * t) / 2, 0]} rotation={[s * -Math.PI / 2, 0, 0]}>
          <circleGeometry args={[d / 2, 72]} />
          <meshStandardMaterial map={face} roughness={0.55} metalness={0.08} />
        </mesh>
      ))}
    </group>
  )
}

function Bar({ plates, hero }: { plates: number[]; hero?: boolean }) {
  const group = useRef<THREE.Group>(null)
  const drag = useRef({ on: false, x: 0, vel: 0, angle: 0.3, last: 0 })
  const { gl, viewport } = useThree()
  const fit = hero ? Math.min(1.2, viewport.width / 1.9) : Math.min(1, viewport.width / 2.75)
  const base = hero ? 0.72 : 0.3
  useEffect(() => {
    const el = gl.domElement
    const down = (e: PointerEvent) => { drag.current.on = true; drag.current.x = e.clientX; drag.current.last = performance.now() }
    const move = (e: PointerEvent) => {
      if (!drag.current.on) return
      const dx = e.clientX - drag.current.x
      drag.current.x = e.clientX
      drag.current.vel = dx * 0.01
      drag.current.angle += dx * 0.01
    }
    const up = () => { if (drag.current.on) drag.current.last = performance.now(); drag.current.on = false }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
  }, [gl])

  const placed = useMemo(() => {
    let x = SLEEVE_START + 0.032
    return plates.map((kg) => { const p = { kg, x }; x += THICK[kg] ?? 0.02; return p })
  }, [plates])
  const key = plates.join('-')

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const d = drag.current
    if (!d.on) {
      d.vel *= Math.pow(0.02, dt)
      d.angle += d.vel
      // after ~1.5 s idle, drift back to a gentle side-on sway
      if (performance.now() - d.last > 1500) {
        const target = base + Math.sin(state.clock.elapsedTime * 0.45) * (hero ? 0.22 : 0.32)
        const wrapped = target + Math.round((d.angle - target) / (2 * Math.PI)) * 2 * Math.PI
        d.angle += (wrapped - d.angle) * Math.min(1, dt * 1.6)
      }
    }
    g.rotation.y = d.angle
    g.scale.setScalar(fit)
    g.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.012
  })

  const steel = <meshStandardMaterial color="#e2e2e2" roughness={0.16} metalness={1} />
  const knurl = useMemo(knurlTex, [])
  return (
    <group ref={group} rotation={[0.08, 0.55, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 1.32, 32]} />
        <meshStandardMaterial color="#c9c9c9" roughness={0.3} metalness={1} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={`k${s}`} position={[s * 0.36, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0146, 0.0146, 0.5, 32]} />
          <meshStandardMaterial map={knurl} bumpMap={knurl} bumpScale={0.6} roughness={0.55} metalness={1} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[s * (SLEEVE_START + 0.015), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.03, 48]} />{steel}
          </mesh>
          <mesh position={[s * (SLEEVE_START + 0.23), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.43, 48]} />{steel}
          </mesh>
          {placed.map((p, i) => <Plate key={`${key}-${s}-${i}`} kg={p.kg} x={p.x} side={s as 1 | -1} index={i} />)}
        </group>
      ))}
    </group>
  )
}

export default function Barbell3D({ plates, height = 220, hero }: { plates: number[]; height?: number | string; hero?: boolean }) {
  return (
    <div className="canvas3d" style={{ height }} aria-label={`Sztanga 3D: na stronę ${plates.join(', ') || 'bez talerzy'} kg`} role="img">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0.34, 2.2], fov: 36 }} gl={{ antialias: true, alpha: true }}>
        <Env />
        <ambientLight intensity={0.25} />
        <directionalLight position={[2, 3, 2]} intensity={1.6} />
        <directionalLight position={[-3, 1, -2]} intensity={0.9} color="#c6f24e" />
        <directionalLight position={[0, -2, 3]} intensity={0.35} color="#4ea8ff" />
        <Bar plates={plates} hero={hero} />
        <mesh position={[0, hero ? -0.34 : -0.27, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[hero ? 2.6 : 2.2, hero ? 0.9 : 0.7]} />
          <meshBasicMaterial map={shadowTex()} transparent depthWrite={false} opacity={0.9} />
        </mesh>
      </Canvas>
    </div>
  )
}
