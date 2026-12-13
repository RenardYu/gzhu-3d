import { CatmullRomCurve3, Vector3 } from 'three'
import type { XZ } from './campusSurvey'

// Approximate centreline in model space. See docs/CULTURE_GALLERY.md.
// From west of Administration West, past the science buildings to the pool.
// The 2026 imagery loses the roof at Innovation Hub. That passage is inferred.
const controls: XZ[] = [
  [-150,250],[-170,250],[-198,244],[-225,224],[-241,195],[-246,160],
  [-246,123],[-246,78],[-246,38],[-246,0],[-246,-50],[-246,-86],
  [-242,-111],[-231,-144],[-215,-175],[-190,-213],[-166,-245],
  [-137,-273],[-120,-303],[-106,-325],[-81,-340],[-57,-344],[-38,-344]
]
const curve = new CatmullRomCurve3(controls.map(([x,z]) => new Vector3(x,0,z)))
curve.arcLengthDivisions = 1600
export const galleryLength = curve.getLength()
export const galleryBays = Math.round(galleryLength / 6.6)
export const galleryFloor = .36
export const galleryDeck = 4.66
export const galleryHalf = 3.65
export const stairRun = 10.4
export const galleryAnchor: XZ = [-246,-47]
export const galleryEntry: XZ = [-246,-42]
export const galleryAim: XZ = [-246,-85]

export function galleryPoint(t: number, offset = 0): XZ {
  const p = curve.getPointAt(t)
  const tangent = curve.getTangentAt(t)
  return [p.x - tangent.z * offset, p.z + tangent.x * offset]
}
export const galleryPath = Array.from({length: galleryBays * 2 + 1}, (_,i) =>
  galleryPoint(i / (galleryBays * 2)))

// At both ends the flight continues east from the last full-width bay.
// Floor, deck, stairs, rail collisions and tread meshes share these levels.
export const galleryEnds = [controls[0], controls[controls.length - 1]]
export const stairTop = (distance: number) =>
  galleryDeck - Math.min(1, Math.max(0, distance / stairRun)) * (galleryDeck - .12)

const segments = galleryPath.slice(1).map(([bx,bz], i) => {
  const [x,z] = galleryPath[i]
  const dx = bx-x, dz = bz-z, length = Math.hypot(dx,dz)
  return {x,z, dx:dx/length, dz:dz/length, length}
})

// Query only nearby segments. The ground route crosses the drainage channel
// once, so it must not make the rest of the channel walkable.
export function galleryDistance(x: number, z: number, limit: number) {
  let best = limit * limit
  if (x < -247-limit || x > -38+limit || z < -345-limit || z > 251+limit) return limit
  for (const s of segments) {
    if (Math.abs(s.x-x) > limit+s.length || Math.abs(s.z-z) > limit+s.length) continue
    const t = Math.max(0,Math.min(s.length,(x-s.x)*s.dx+(z-s.z)*s.dz))
    const d2 = (x-s.x-s.dx*t)**2 + (z-s.z-s.dz*t)**2
    if (d2 < best) best = d2
  }
  return Math.sqrt(best)
}

export function gallerySurface(x: number, z: number, feet = 0) {
  for (const [ex,ez] of galleryEnds) {
    if (x <= ex || Math.abs(z-ez) > galleryHalf + .5) continue
    if (x <= ex+stairRun && Math.abs(z-ez) < 2.65) {
      const h = stairTop(x-ex)
      if (feet >= h-1) return h
    }
    return null
  }
  if (galleryDistance(x,z,4) >= galleryHalf) return null
  return feet >= galleryDeck-1 ? galleryDeck : galleryFloor
}
