import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const DIAM: Record<number, number> = { 25: 0.45, 20: 0.45, 15: 0.4, 10: 0.33, 5: 0.235, 2.5: 0.19, 1.25: 0.16 }
const THICK: Record<number, number> = { 25: 0.054, 20: 0.046, 15: 0.04, 10: 0.033, 5: 0.026, 2.5: 0.02, 1.25: 0.016 }
const SLEEVE_START = 0.66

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
  return (
    <group ref={ref} position={[side * (x + 0.6), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[d / 2, d / 2, t, 64, 1, true]} />
        <meshStandardMaterial color="#1c1c1c" roughness={0.5} metalness={0.4} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, (s * t) / 2, 0]} rotation={[s * -Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.03, d / 2, 64]} />
          <meshStandardMaterial color="#202020" roughness={0.38} metalness={0.55} />
        </mesh>
      ))}
      {kg >= 10 && [1, -1].map((s) => (
        <mesh key={`a${s}`} position={[0, s * (t / 2 + 0.0005), 0]} rotation={[s * -Math.PI / 2, 0, 0]}>
          <ringGeometry args={[d / 2 - 0.022, d / 2 - 0.016, 64]} />
          <meshBasicMaterial color="#c6f24e" />
        </mesh>
      ))}
    </group>
  )
}

function Bar({ plates, hero }: { plates: number[]; hero?: boolean }) {
  const group = useRef<THREE.Group>(null)
  const drag = useRef({ on: false, x: 0, vel: 0, angle: 0.3, last: 0 })
  const { gl, viewport } = useThree()
  const fit = hero ? Math.min(1.2, viewport.width / 1.9) : Math.min(1, viewport.width / 2.35)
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

  const steel = <meshStandardMaterial color="#d9d9d9" roughness={0.22} metalness={1} />
  return (
    <group ref={group} rotation={[0.08, 0.55, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 1.32, 32]} />
        <meshStandardMaterial color="#bdbdbd" roughness={0.45} metalness={1} />
      </mesh>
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
        <directionalLight position={[-3, 1, -2]} intensity={0.6} color="#c6f24e" />
        <Bar plates={plates} hero={hero} />
      </Canvas>
    </div>
  )
}
