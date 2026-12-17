import { seededRandom, windAt } from './helpers'
import { palettes } from './palette'
import type { Art } from './paint'

type Ctx = CanvasRenderingContext2D
const petalContours = [
  'M -7 0 C -5 -6 1 -7 7 -3 L 5 0 L 8 1 C 4 8 -3 7 -7 0Z',
  'M -8 -2 C -3 -7 3 -4 8 0 L 5 1 L 6 4 C 1 8 -5 4 -8 -2Z',
  'M -6 -3 C 0 -7 6 -4 7 2 L 4 1 L 3 5 C -4 7 -6 2 -6 -3Z',
]
let petalShapes: Path2D[] | undefined

function clouds(c: Ctx, art: Art, t: number) {
  if (art.night) return
  c.fillStyle = '#ffe0a3'
  for (let i = 0; i < 4; i++) {
    const x = art.width * [0.35, 0.69, 0.88, 0.54][i] + Math.sin(t * 0.018 + i) * 30
    const y = [281, 113, 271, 191][i]
    const s = [1, 1.3, 0.65, 0.44][i]
    c.save(); c.translate(x, y); c.scale(s, s)
    c.globalAlpha = 0.7
    c.fill(new Path2D('M -110 3 Q -72 0 -43 -4 Q -19 -14 13 -7 Q 30 -10 50 -3 L 113 6 L 32 10 L -13 5 L -58 8Z'))
    c.restore()
  }
}

function river(c: Ctx, art: Art, t: number) {
  c.save()
  if (art.night) {
    c.beginPath(); c.rect(0, 706, art.width, 294); c.clip()
  } else {
    const w = art.width
    // The reflections stay inside the winding river, clear of both carved banks.
    const water = new Path2D(`M ${w * 0.76} 617 Q ${w * 0.57} 681 ${w * 0.33} 686 Q ${w * 0.15} 721 0 733 L 0 1000 L ${w} 1000 L ${w} 751 Q ${w * 0.89} 755 ${w * 0.87} 728 Q ${w * 0.61} 730 ${w * 0.58} 686 Q ${w * 0.63} 662 ${w} 661 L ${w} 635 Q ${w * 0.86} 646 ${w * 0.69} 627Z`)
    c.clip(water)
  }
  const random = seededRandom(977)
  const p = palettes[art.night ? 'night' : 'dusk']
  c.lineCap = 'butt'
  // Light follows the distant river's bend, opening into irregular foreground cuts.
  for (let i = 0; i < 235; i++) {
    const f = random(); const y = 638 + f * 335
    const center = art.night ? art.lightX - 75 : art.width * (0.69 - Math.sin(f * 4.8) * 0.055)
    const spread = (art.night ? 8 : 20) + f * (art.night ? 85 : 165)
    const x = center + (random() + random() - 1) * spread * 1.7
    const length = 3 + random() * (12 + f * 75)
    c.globalAlpha = (0.15 + random() * 0.45) * (0.7 + 0.3 * Math.sin(t * 1.1 + i * 1.7))
    c.strokeStyle = p.light; c.lineWidth = 0.8 + random() * 2.2
    c.beginPath(); c.moveTo(x - length / 2 + Math.sin(t * 0.35 + i) * 4, y); c.lineTo(x + length / 2, y); c.stroke()
  }
  // Cool water marks break up the broad unlit surface.
  for (let i = 0; i < 100; i++) {
    const x = random() * art.width; const y = 716 + random() * 284
    c.globalAlpha = 0.08 + random() * 0.12
    c.strokeStyle = art.night ? '#9ecbd1' : '#ffcead'; c.lineWidth = 0.6 + random()
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + random() * 95, y); c.stroke()
  }
  c.globalAlpha = 1
  c.restore()
}

function mist(c: Ctx, art: Art, t: number) {
  const color = palettes[art.night ? 'night' : 'dusk'].mist
  for (let i = 0; i < 3; i++) {
    const y = 565 + i * 53
    const x = Math.sin(t * 0.025 + i * 2) * 85
    c.save(); c.translate(x, 0)
    const g = c.createLinearGradient(0, y - 18, 0, y + 24)
    g.addColorStop(0, color + '00'); g.addColorStop(0.5, color + (art.night ? '0b' : '20')); g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.beginPath(); c.ellipse(art.width * (0.4 + i * 0.12), y, art.width * 0.7, 21, -0.018, 0, Math.PI * 2); c.fill()
    c.restore()
  }
}

function petals(c: Ctx, art: Art, t: number, level: number) {
  petalShapes ??= petalContours.map(d => new Path2D(d))
  const random = seededRandom(129)
  const count = level > 0 ? 28 : 65
  for (let i = 0; i < count; i++) {
    const source = art.flowers[Math.floor(random() * art.flowers.length)]
    const depth = 0.45 + random() * 0.8
    const startX = source.x * art.treeScale
    const startY = source.y + art.treeY
    const speed = 10 + depth * 15
    const waterY = 735 + random() * 220
    const fallTime = (waterY - startY) / speed
    const duration = fallTime + 6
    const age = (t + random() * duration) % duration
    const phase = random() * 6.28
    const wind = 9 + windAt(t - age * 0.5) * 19
    const x = startX + age * wind * depth + Math.sin(age * 0.6 + phase) * 14
    const y = startY + Math.min(age, fallTime) * speed + Math.sin(age * 1.2 + phase) * 4
    const landing = age > fallTime
    c.save(); c.translate(x, y)
    c.globalAlpha = (landing ? Math.max(0, 1 - (age - fallTime) / 6) : Math.min(1, age / 2)) * (0.55 + depth * 0.3)
    if (landing) {
      c.strokeStyle = art.night ? '#d6c7c0' : '#ffdab1'; c.lineWidth = 0.7
      c.beginPath(); c.ellipse(0, 2, 3 + (age - fallTime) * 5, 1 + (age - fallTime) * 1.4, 0, 0, Math.PI * 2); c.stroke()
      c.scale(depth, depth * 0.3); c.rotate(phase)
    } else {
      c.rotate(age * 0.7 + phase); c.scale(Math.cos(age * 1.8 + phase) * depth, depth)
    }
    c.fillStyle = palettes[art.night ? 'night' : 'dusk'].flowers[i % 4]
    c.fill(petalShapes[i % 3]); c.restore()
  }
}

function nightSky(c: Ctx, art: Art, t: number) {
  if (!art.night) return
  for (let i = 0; i < art.stars.length; i += 7) {
    const star = art.stars[i]
    c.globalAlpha = 0.25 + 0.65 * Math.pow((Math.sin(t * 0.5 + star.phase) + 1) / 2, 3)
    c.fillStyle = '#fff7e3'
    c.fillRect(star.x, star.y, star.radius + 0.6, star.radius + 0.6)
  }
  c.globalAlpha = 1
  // A seeded 25–50 second cadence; the first trail arrives after 29 seconds.
  const cycle = Math.floor(t / 39); const shooting = t % 39 - (29 + Math.sin(cycle * 7) * 4)
  if (shooting > 0 && shooting < 1.1) {
    const x = art.width * 0.45 + shooting * 230; const y = 75 + shooting * 100
    const g = c.createLinearGradient(x - 90, y - 40, x, y)
    g.addColorStop(0, '#fff5dc00'); g.addColorStop(1, '#fff5dc')
    c.globalAlpha = Math.sin(shooting / 1.1 * Math.PI); c.strokeStyle = g; c.lineWidth = 1.4
    c.beginPath(); c.moveTo(x - 90, y - 40); c.lineTo(x, y); c.stroke(); c.globalAlpha = 1
  }
}

function fireflies(c: Ctx, art: Art, t: number, level: number) {
  if (!art.night) return
  for (let i = 0; i < (level > 0 ? 3 : 8); i++) {
    const x = (100 + i * 39 + Math.sin(t * 0.3 + i * 2) * 25) * art.treeScale
    const y = 833 + Math.sin(t * 0.41 + i * 1.7) * 47 + (i % 3) * 24
    c.globalAlpha = 0.2 + 0.8 * Math.pow((Math.sin(t * 0.8 + i) + 1) / 2, 2)
    const glow = c.createRadialGradient(x, y, 0, x, y, 12)
    glow.addColorStop(0, '#fff4a1'); glow.addColorStop(0.16, '#ffdf85b0'); glow.addColorStop(1, '#ffdf8500')
    c.fillStyle = glow; c.fillRect(x - 12, y - 12, 24, 24)
  }
  c.globalAlpha = 1
}

export function paintFrame(c: Ctx, art: Art, width: number, height: number, t: number, level: number, pointer: number) {
  c.clearRect(0, 0, width, height)
  const image = (canvas: HTMLCanvasElement, x = 0, y = 0) => c.drawImage(canvas, x, y, width, height)
  image(art.sky)
  c.save(); c.scale(height / 1000, height / 1000)
  clouds(c, art, t)
  nightSky(c, art, t)
  if (!art.night) {
    const glow = c.createRadialGradient(art.lightX, art.lightY, 75, art.lightX, art.lightY, 155)
    glow.addColorStop(0, '#ffedb213'); glow.addColorStop(1, '#ffedb200')
    c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 0.25); c.fillStyle = glow
    c.fillRect(art.lightX - 155, art.lightY - 155, 310, 310); c.globalAlpha = 1
  }
  c.restore()
  image(art.land, pointer)
  c.save(); c.scale(height / 1000, height / 1000)
  mist(c, art, t); river(c, art, t)
  c.restore()
  image(art.trunk)
  image(art.canopy, Math.sin(t * 0.32) * windAt(t) * 2.5, Math.sin(t * 0.2) * 0.6)
  image(art.bank)
  c.save(); c.scale(height / 1000, height / 1000); petals(c, art, t, level); fireflies(c, art, t, level); c.restore()
  const paper = c.createPattern(art.grain, 'repeat')
  if (paper) { c.fillStyle = paper; c.fillRect(0, 0, width, height) }
}
