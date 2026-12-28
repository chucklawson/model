import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// ── Spoke burst palette (vivid, for the central explosion graphic) ───────────
const VIVID_HEX = [
  '#FF0033', '#FF6600', '#FFEE00', '#00FF44',
  '#00FFFF', '#0066FF', '#AA00FF', '#FF00BB',
  '#FFD700', '#AAFF00', '#FF4466', '#00FFAA',
]

// ── Primary fire gradient (full range, white-hot → deep red) ─────────────────
const FIRE_HEX = [
  '#FFFFFF', '#FFFACC', '#FFFF00', '#FFE000',
  '#FFD700', '#FFC000', '#FF9900', '#FF7700',
  '#FF5500', '#FF3300', '#FF1100', '#DD0000',
]
const FIRE_COLORS = FIRE_HEX.map(h => new THREE.Color(h))

// ── Secondary spark colors — bright end only so they glow visibly ─────────────
// With additive blending only high-luminance colors register clearly.
const SPARK_HEX = [
  '#FFFFFF', '#FFFDE0', '#FFFF88', '#FFFF00',
  '#FFE800', '#FFD700', '#FFC200', '#FFAA00',
  '#FF8800', '#FF6600',
]
const SPARK_COLORS = SPARK_HEX.map(h => new THREE.Color(h))

// ── Pool sizes & rates ───────────────────────────────────────────────────────
const MAX_PRIMARY   = 100   // sparks shot from the firework core
const MAX_SECONDARY = 400   // micro-sparks shed by each primary as it flies

const RATE_PRIMARY   = 25   // primaries spawned per second from core
const RATE_SECONDARY = 18   // secondaries spawned per second per active primary

const BURST_RADIUS = 0.30

// ── Primary particle ─────────────────────────────────────────────────────────
interface Primary {
  active:     boolean
  position:   THREE.Vector3
  velocity:   THREE.Vector3
  life:       number
  maxLife:    number
  color:      THREE.Color
  spawnAccum: number   // secondary-spawn budget for this particle
}

function makePrimaries(): Primary[] {
  return Array.from({ length: MAX_PRIMARY }, () => ({
    active:     false,
    position:   new THREE.Vector3(),
    velocity:   new THREE.Vector3(),
    life:       0,
    maxLife:    1,
    color:      new THREE.Color(),
    spawnAccum: 0,
  }))
}

function spawnPrimary(p: Primary, origin: THREE.Vector3) {
  p.active     = true
  p.spawnAccum = 0
  p.position.copy(origin)

  const theta = Math.random() * Math.PI * 2
  const phi   = Math.acos(2 * Math.random() - 1)
  const speed = 1.2 + Math.random() * 2.8
  p.velocity.set(
    Math.sin(phi) * Math.cos(theta) * speed,
    Math.sin(phi) * Math.sin(theta) * speed,
    Math.cos(phi) * speed,
  )
  p.maxLife = 0.5 + Math.random() * 0.9
  p.life    = p.maxLife
  p.color.copy(FIRE_COLORS[Math.floor(Math.random() * FIRE_COLORS.length)])
}

// ── Secondary spark ───────────────────────────────────────────────────────────
interface Secondary {
  active:   boolean
  position: THREE.Vector3
  velocity: THREE.Vector3
  life:     number
  maxLife:  number
  color:    THREE.Color
}

function makeSecondaries(): Secondary[] {
  return Array.from({ length: MAX_SECONDARY }, () => ({
    active:   false,
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    life:     0,
    maxLife:  0.25,
    color:    new THREE.Color(),
  }))
}

function spawnSecondary(
  s:         Secondary,
  origin:    THREE.Vector3,
  parentVel: THREE.Vector3,
) {
  s.active = true
  s.position.copy(origin)

  // Small random burst + fraction of parent velocity so they diverge naturally
  const theta = Math.random() * Math.PI * 2
  const phi   = Math.acos(2 * Math.random() - 1)
  const speed = 0.3 + Math.random() * 1.1
  s.velocity.set(
    Math.sin(phi) * Math.cos(theta) * speed + parentVel.x * 0.12,
    Math.sin(phi) * Math.sin(theta) * speed + parentVel.y * 0.12,
    Math.cos(phi) * speed             + parentVel.z * 0.12,
  )
  s.maxLife = 0.15 + Math.random() * 0.25
  s.life    = s.maxLife
  // Pick directly from bright-only palette — ignores parent color so they always pop
  s.color.copy(SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)])
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function firstDead<T extends { active: boolean }>(pool: T[]): number {
  for (let i = 0; i < pool.length; i++) if (!pool[i].active) return i
  return -1
}

// ── Spoke directions: evenly distributed across sphere ───────────────────────
function sphereDirections(n: number): [number, number, number][] {
  const phi = (1 + Math.sqrt(5)) / 2
  return Array.from({ length: n }, (_, i) => {
    const theta = Math.acos(1 - 2 * (i + 0.5) / n)
    const az    = 2 * Math.PI * i / phi
    return [
      Math.sin(theta) * Math.cos(az),
      Math.sin(theta) * Math.sin(az),
      Math.cos(theta),
    ] as [number, number, number]
  })
}

const DIRECTIONS = sphereDirections(12)

// ── A single animated burst spoke ────────────────────────────────────────────
function BurstSpoke({ dir, color, phase }: {
  dir:   [number, number, number]
  color: string
  phase: number
}) {
  const nearRef = useRef<THREE.Mesh>(null)
  const farRef  = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    const t    = state.clock.elapsedTime
    const dist = BURST_RADIUS + Math.abs(Math.sin(t * 4 + phase)) * 0.28
    nearRef.current?.position.set(dir[0] * dist,          dir[1] * dist,          dir[2] * dist)
    farRef.current?.position.set( dir[0] * (dist + 0.18), dir[1] * (dist + 0.18), dir[2] * (dist + 0.18))
  })

  return (
    <>
      <mesh ref={nearRef}>
        <sphereGeometry args={[0.028, 6, 6]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={6} />
      </mesh>
      <mesh ref={farRef}>
        <sphereGeometry args={[0.016, 5, 5]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={4} />
      </mesh>
    </>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function FireworksOrbit() {
  const orbitRef     = useRef<THREE.Group>(null)
  const burstRef     = useRef<THREE.Group>(null)
  const coreMat      = useRef<THREE.MeshStandardMaterial>(null)
  const iMeshPrimRef = useRef<THREE.InstancedMesh>(null)
  const iMeshSecRef  = useRef<THREE.InstancedMesh>(null)

  const angle           = useRef(0)
  const primSpawnAccum  = useRef(0)

  const primaries   = useMemo(makePrimaries,   [])
  const secondaries = useMemo(makeSecondaries, [])

  // Reusable scratch objects — avoids per-frame GC
  const dummy    = useMemo(() => new THREE.Object3D(), [])
  const tmpColor = useMemo(() => new THREE.Color(),    [])
  const worldPos = useMemo(() => new THREE.Vector3(),  [])
  const gravP    = useMemo(() => new THREE.Vector3(0, -1.8, 0), [])
  const gravS    = useMemo(() => new THREE.Vector3(0, -4.5, 0), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    // ── Orbit ──────────────────────────────────────────────────────────────
    angle.current += dt * 0.45
    const radius = 3.5
    const x = Math.cos(angle.current) * radius
    const z = Math.sin(angle.current) * radius
    const y = Math.sin(angle.current * 2) * 0.5

    if (orbitRef.current) {
      orbitRef.current.position.set(x, y, z)
      orbitRef.current.lookAt(
        Math.cos(angle.current + Math.PI * 0.5) * radius,
        y,
        Math.sin(angle.current + Math.PI * 0.5) * radius,
      )
    }

    // ── Burst spin ─────────────────────────────────────────────────────────
    if (burstRef.current) {
      burstRef.current.rotation.y += dt * 0.9
      burstRef.current.rotation.z += dt * 0.5
    }

    // ── Core pulse ─────────────────────────────────────────────────────────
    if (coreMat.current) {
      coreMat.current.emissiveIntensity = 5 + Math.sin(state.clock.elapsedTime * 8) * 2
    }

    const iP = iMeshPrimRef.current
    const iS = iMeshSecRef.current
    if (!iP || !iS || !orbitRef.current) return

    // ── Primary spawn from core ─────────────────────────────────────────────
    orbitRef.current.getWorldPosition(worldPos)
    primSpawnAccum.current += RATE_PRIMARY * dt
    while (primSpawnAccum.current >= 1) {
      primSpawnAccum.current -= 1
      const slot = firstDead(primaries)
      if (slot >= 0) spawnPrimary(primaries[slot], worldPos)
    }

    // ── Primary update + nested secondary emission ──────────────────────────
    for (let i = 0; i < MAX_PRIMARY; i++) {
      const p = primaries[i]

      if (!p.active) {
        dummy.scale.setScalar(0); dummy.updateMatrix()
        iP.setMatrixAt(i, dummy.matrix)
        continue
      }

      p.velocity.addScaledVector(gravP, dt)
      p.position.addScaledVector(p.velocity, dt)
      p.life -= dt

      if (p.life <= 0) {
        p.active = false
        dummy.scale.setScalar(0); dummy.updateMatrix()
        iP.setMatrixAt(i, dummy.matrix)
        continue
      }

      const frac = p.life / p.maxLife

      // ── Spawn secondary sparks from this particle ─────────────────────────
      p.spawnAccum += RATE_SECONDARY * dt
      while (p.spawnAccum >= 1) {
        p.spawnAccum -= 1
        const slot = firstDead(secondaries)
        if (slot >= 0) spawnSecondary(secondaries[slot], p.position, p.velocity)
      }

      dummy.position.copy(p.position)
      dummy.scale.setScalar(frac * 1.4)
      dummy.updateMatrix()
      iP.setMatrixAt(i, dummy.matrix)

      // Keep fire colors bright — only let them dim in the last 30% of life
      tmpColor.copy(p.color).multiplyScalar(frac < 0.3 ? frac / 0.3 : 1.0)
      iP.setColorAt(i, tmpColor)
    }

    iP.instanceMatrix.needsUpdate = true
    if (iP.instanceColor) iP.instanceColor.needsUpdate = true

    // ── Secondary spark update ──────────────────────────────────────────────
    for (let i = 0; i < MAX_SECONDARY; i++) {
      const s = secondaries[i]

      if (!s.active) {
        dummy.scale.setScalar(0); dummy.updateMatrix()
        iS.setMatrixAt(i, dummy.matrix)
        continue
      }

      s.velocity.addScaledVector(gravS, dt)
      s.position.addScaledVector(s.velocity, dt)
      s.life -= dt

      if (s.life <= 0) {
        s.active = false
        dummy.scale.setScalar(0); dummy.updateMatrix()
        iS.setMatrixAt(i, dummy.matrix)
        continue
      }

      const frac = s.life / s.maxLife

      dummy.position.copy(s.position)
      dummy.scale.setScalar(frac * 0.9)   // secondaries smaller than primaries
      dummy.updateMatrix()
      iS.setMatrixAt(i, dummy.matrix)

      // Stay full brightness until the last 25% of life, then fade to black
      const brightness = frac < 0.25 ? frac / 0.25 : 1.0
      tmpColor.copy(s.color).multiplyScalar(brightness)
      iS.setColorAt(i, tmpColor)
    }

    iS.instanceMatrix.needsUpdate = true
    if (iS.instanceColor) iS.instanceColor.needsUpdate = true
  })

  return (
    <>
      {/* Primary sparks — additive so fire colors glow against the dark background */}
      <instancedMesh ref={iMeshPrimRef} args={[undefined, undefined, MAX_PRIMARY]}>
        <sphereGeometry args={[0.018, 4, 4]} />
        <meshBasicMaterial
          vertexColors
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
        />
      </instancedMesh>

      {/* Secondary micro-sparks — additive blending makes them glow regardless of background */}
      <instancedMesh ref={iMeshSecRef} args={[undefined, undefined, MAX_SECONDARY]}>
        <sphereGeometry args={[0.018, 4, 4]} />
        <meshBasicMaterial
          vertexColors
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
        />
      </instancedMesh>

      {/* Orbiting firework body */}
      <group ref={orbitRef}>
        <pointLight intensity={4} color="#FFD700" distance={5} />
        <pointLight intensity={2} color="#FF0066" distance={4} />

        {/* Rotating 3-D burst */}
        <group ref={burstRef}>
          <mesh>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial
              ref={coreMat}
              color="#FFFFFF"
              emissive="#FFFFFF"
              emissiveIntensity={6}
            />
          </mesh>

          {VIVID_HEX.map((hex, i) => {
            const a = (i / VIVID_HEX.length) * Math.PI * 2
            return (
              <mesh key={`halo-${i}`} position={[Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0]}>
                <sphereGeometry args={[0.013, 5, 5]} />
                <meshStandardMaterial color={hex} emissive={hex} emissiveIntensity={5} />
              </mesh>
            )
          })}

          {DIRECTIONS.map((dir, i) => (
            <BurstSpoke
              key={i}
              dir={dir}
              color={VIVID_HEX[i % VIVID_HEX.length]}
              phase={i * 0.65}
            />
          ))}
        </group>

        {/* Colour-cycling orbital trail */}
        {[
          { p: [-0.30,  0.00, 0] as [number,number,number], c: '#FFD700', r: 0.025 },
          { p: [-0.50,  0.05, 0] as [number,number,number], c: '#FF0033', r: 0.022 },
          { p: [-0.70, -0.03, 0] as [number,number,number], c: '#00FFFF', r: 0.020 },
          { p: [-0.90,  0.02, 0] as [number,number,number], c: '#00FF44', r: 0.018 },
          { p: [-1.10, -0.04, 0] as [number,number,number], c: '#AA00FF', r: 0.015 },
          { p: [-1.30,  0.03, 0] as [number,number,number], c: '#FF6600', r: 0.012 },
          { p: [-1.50, -0.02, 0] as [number,number,number], c: '#FF00BB', r: 0.010 },
          { p: [-1.70,  0.01, 0] as [number,number,number], c: '#AAFF00', r: 0.008 },
        ].map(({ p, c, r }, i) => (
          <mesh key={`trail-${i}`} position={p}>
            <sphereGeometry args={[r, 7, 7]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={4} />
          </mesh>
        ))}
      </group>
    </>
  )
}
