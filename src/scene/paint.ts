import { seededRandom, type Mood } from './helpers'
import { palettes, type Palette } from './palette'

type Ctx = CanvasRenderingContext2D
export type Layer = HTMLCanvasElement
export type Blossom = { x: number; y: number; size: number; shade: number; angle: number }
export type Star = { x: number; y: number; radius: number; phase: number }
export type Art = {
  sky: Layer; land: Layer; trunk: Layer; canopy: Layer; bank: Layer; grain: Layer
  stars: Star[]; flowers: Blossom[]; width: number; height: number
  treeScale: number; treeY: number; lightX: number; lightY: number; night: boolean
}

function layer(width: number, height: number, density: number, paint: (c: Ctx) => void): Layer {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * density)
  canvas.height = Math.round(height * density)
  const c = canvas.getContext('2d')!
  c.scale(density, density)
  paint(c)
  return canvas
}

function path(c: Ctx, d: string, fill: string, stroke?: string, lineWidth = 1) {
  const p = new Path2D(d)
  c.fillStyle = fill
  c.fill(p)
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth; c.stroke(p) }
}

function circle(c: Ctx, x: number, y: number, r: number, color: string) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill()
}

function gradient(c: Ctx, y1: number, y2: number, colors: readonly string[]) {
  const g = c.createLinearGradient(0, y1, 0, y2)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

export function flower(c: Ctx, x: number, y: number, size: number, color: string, angle: number, detail = false) {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size)
  c.fillStyle = color
  c.beginPath()
  // Five broad, notched petals; the carved notch is part of the silhouette.
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5
    c.save(); c.rotate(a)
    c.moveTo(0, 0)
    c.bezierCurveTo(-0.4, -0.18, -0.65, -0.78, -0.31, -0.99)
    c.quadraticCurveTo(-0.12, -1.12, 0, -0.86)
    c.quadraticCurveTo(0.19, -1.14, 0.4, -0.95)
    c.bezierCurveTo(0.7, -0.63, 0.36, -0.12, 0, 0)
    c.restore()
  }
  c.fill()
  if (detail) {
    c.strokeStyle = '#a45068'; c.lineWidth = 0.035
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 0.52, Math.sin(a) * 0.52); c.stroke()
      circle(c, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.055, '#a45068')
    }
  }
  c.restore()
}

function mountain(c: Ctx, w: number, points: number[], color: string, seed: number, bottom = 730) {
  const random = seededRandom(seed)
  c.beginPath(); c.moveTo(-20, bottom)
  for (let i = 0; i <= 240; i++) {
    const x = i / 240 * w
    const f = i / 240 * (points.length - 1)
    const ix = Math.min(points.length - 2, Math.floor(f))
    const y = points[ix] + (points[ix + 1] - points[ix]) * (f - ix)
    c.lineTo(x, y + (random() - 0.5) * 7)
  }
  c.lineTo(w + 20, bottom); c.closePath(); c.fillStyle = color; c.fill()
}

function sky(c: Ctx, w: number, p: Palette, night: boolean, lightX: number, lightY: number, stars: Star[]) {
  c.fillStyle = gradient(c, 0, 680, p.sky); c.fillRect(0, 0, w, 1000)
  const random = seededRandom(430)
  if (night) {
    // A soft diagonal galaxy, made from clustered dust rather than a blurred stripe.
    for (let i = 0; i < 14500; i++) {
      const u = random(); const spread = (random() + random() + random() - 1.5)
      const x = w * (0.13 + u * 0.67) + spread * 170
      const y = -30 + u * 390 + spread * 85
      c.globalAlpha = 0.025 + random() * 0.12
      circle(c, x, y, 0.25 + random() * 1.6, i % 4 ? '#afc1d2' : '#e1cfbf')
    }
    c.globalAlpha = 1
    for (let i = 0; i < 1100; i++) {
      const star = { x: random() * w, y: random() * 570, radius: 0.3 + Math.pow(random(), 4) * 1.1, phase: random() * 6.28 }
      stars.push(star)
      c.globalAlpha = 0.25 + random() * 0.65
      circle(c, star.x, star.y, star.radius, '#f6eee1')
    }
    c.globalAlpha = 1
    const moonRadius = w < 850 ? 60 : 88
    const halo = c.createRadialGradient(lightX, lightY, 30, lightX, lightY, moonRadius * 1.8)
    halo.addColorStop(0, '#e7d8ac25'); halo.addColorStop(1, '#e7d8ac00')
    c.fillStyle = halo; c.fillRect(lightX - 150, lightY - 150, 300, 300)
    circle(c, lightX, lightY, moonRadius, p.light)
    c.save(); c.beginPath(); c.arc(lightX, lightY, moonRadius - 1, 0, Math.PI * 2); c.clip()
    for (let i = 0; i < 95; i++) {
      const x = lightX + (random() - 0.5) * moonRadius * 2; const y = lightY + (random() - 0.5) * moonRadius * 2
      c.globalAlpha = 0.06 + random() * 0.12
      c.beginPath()
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2; const r = (4 + random() * 20)
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      c.closePath(); c.fillStyle = '#6c7e85'; c.fill()
    }
    c.restore()
  } else {
    const glow = c.createRadialGradient(lightX, lightY, 45, lightX, lightY, 350)
    glow.addColorStop(0, '#ffdf8b70'); glow.addColorStop(1, '#ffd98a00')
    c.fillStyle = glow; c.fillRect(0, 0, w, 650)
    circle(c, lightX, lightY, w < 850 ? 88 : 122, p.light)
  }
}

function terrain(c: Ctx, w: number, p: Palette, night: boolean) {
  if (night) {
    const x = w * 0.75
    path(c, `M ${x - w * 0.28} 568 Q ${x - 150} 490 ${x - 24} 416 L ${x + 20} 414 Q ${x + 130} 495 ${x + w * 0.29} 551 L ${x + w * 0.29} 620 L ${x - w * 0.28} 620Z`, p.mountains[0])
    path(c, `M ${x - 24} 416 L ${x + 20} 414 L ${x + 103} 465 L ${x + 47} 451 L ${x + 64} 476 L ${x + 9} 440 L ${x + 26} 470 L ${x - 15} 443 L ${x - 52} 482 L ${x - 41} 448 L ${x - 124} 485 L ${x - 77} 454 L ${x - 172} 491Z`, '#a7c3c9')
  }
  mountain(c, w, night ? [584, 569, 533, 492, 519, 555, 571, 539, 512, 544, 490, 511] : [434, 403, 375, 417, 380, 345, 387, 425, 389, 336, 369, 403], p.mountains[0], 19)
  mountain(c, w, night ? [645, 608, 580, 597, 572, 607, 647, 622, 577, 590, 568] : [469, 422, 363, 353, 411, 440, 485, 512, 469, 432, 413], p.mountains[1], 29)
  // Bokashi haze softens the valley without flattening the mountain contours.
  c.fillStyle = gradient(c, 430, 680, [p.mist + '00', p.mist + (night ? '24' : '70')]); c.fillRect(0, 430, w, 250)
  mountain(c, w, night ? [645, 660, 633, 662, 616, 604, 641, 672, 642, 651, 608, 583, 607] : [569, 518, 528, 498, 536, 559, 582, 600, 559, 525, 489, 481, 453], p.mountains[2], 49)
  const random = seededRandom(84)
  for (let i = 0; i < 330; i++) {
    const x = random() * w; const y = (night ? 640 : 570) + 38 * Math.sin(x / w * 9) - 40 * x / w
    const r = 8 + random() * 15
    circle(c, x, y, r, p.forest)
    c.fillStyle = p.forest; c.fillRect(x - r, y, r * 2, 720 - y)
  }
  const waterTop = night ? 705 : 615
  c.fillStyle = gradient(c, waterTop, 1000, p.water); c.fillRect(0, waterTop, w, 1000 - waterTop)
  if (!night) {
    // Winding banks make the river read as a valley, not a straight horizon.
    path(c, `M 0 600 Q ${w * 0.2} 575 ${w * 0.43} 637 Q ${w * 0.56} 646 ${w * 0.69} 609 L ${w * 0.76} 617 Q ${w * 0.57} 681 ${w * 0.33} 686 Q ${w * 0.15} 721 0 733Z`, p.bank)
    path(c, `M ${w} 602 Q ${w * 0.82} 591 ${w * 0.69} 627 Q ${w * 0.86} 646 ${w} 635 L ${w} 751 Q ${w * 0.89} 755 ${w * 0.87} 728 Q ${w * 0.61} 730 ${w * 0.58} 686 Q ${w * 0.63} 662 ${w} 661Z`, p.bank)
    for (let i = 0; i < 110; i++) {
      const x = random() * w; const y = 601 - 60 * Math.pow(x / w, 3) + random() * 28
      if (x / w > 0.36 && x / w < 0.7) continue
      for (let k = 0; k < 6; k++) flower(c, x + (random() - 0.5) * 45, y + (random() - 0.5) * 20, 5 + random() * 5, p.flowers[i % 2], random() * 5)
    }
    c.save(); c.translate(w * 0.655, 605); c.scale(Math.min(1, w / 1050), 1)
    c.strokeStyle = '#87515c'; c.lineCap = 'round'
    for (const y of [0, 10, 21]) {
      c.beginPath(); c.moveTo(-94, y); c.quadraticCurveTo(0, y - 35, 94, y); c.lineWidth = y === 21 ? 6 : 3; c.stroke()
    }
    for (let x = -87; x < 95; x += 22) {
      c.beginPath(); c.moveTo(x, -20 + x * x / 270); c.lineTo(x, 23 + x * x / 1200); c.lineWidth = 4; c.stroke()
    }
    path(c, 'M 18 -50 L 22 -50 L 22 10 L 18 10Z M 48 -50 L 52 -50 L 52 10 L 48 10Z M 10 -42 L 60 -42 L 60 -38 L 10 -38Z M 6 -57 Q 35 -51 64 -57 L 60 -50 Q 35 -47 10 -50Z', '#8e535d')
    c.restore()
  }
}

// Hand-drawn main gestures, tapering with many crooked secondary branches.
function tree(c: Ctx, p: Palette, flowers: Blossom[]) {
  const random = seededRandom(391)
  const limbs = [
    { d: 'M -58 871 C 63 811 106 786 80 711 C 39 629 49 579 79 517 C 111 456 66 416 108 349 C 150 277 115 249 153 186 C 205 104 265 74 283 -20 L 323 -20 C 315 100 243 128 221 199 C 207 249 225 278 185 342 C 155 390 164 441 139 490 C 108 547 103 602 131 677 C 162 753 128 792 226 838 L 173 863 C 86 842 41 876 -58 902Z', width: 5 },
    { d: 'M 100 471 C 187 348 207 298 305 274 C 376 257 407 217 445 168 C 473 128 517 112 567 102 C 504 133 485 157 467 198 C 434 258 385 285 318 300 C 210 326 179 434 100 471Z', width: 4 },
    { d: 'M 158 343 C 180 277 248 229 277 170 C 307 114 350 108 415 91 C 452 81 483 50 507 16 C 483 84 454 99 406 113 C 345 132 331 153 310 194 C 279 253 210 289 158 343Z', width: 3 },
    { d: 'M 242 147 C 324 89 340 53 356 -9 L 380 -9 C 365 74 318 117 242 147Z', width: 3 },
    { d: 'M 306 289 C 405 281 422 318 509 283 C 552 265 562 220 636 200 C 684 184 724 204 776 176 C 741 214 689 208 646 220 C 591 234 576 279 523 304 C 435 340 394 300 306 289Z', width: 3 },
    { d: 'M 73 565 C 48 464 -14 438 -29 355 L -13 329 C -13 420 76 432 97 506Z', width: 4 },
    { d: 'M 456 209 C 511 200 552 170 571 127 C 597 77 630 76 668 61 C 620 93 610 103 590 145 C 563 193 519 218 456 223Z', width: 2 },
  ]
  for (const limb of limbs) path(c, limb.d, p.bark, p.ink, limb.width)
  c.save()
  const silhouette = new Path2D()
  for (const limb of limbs) silhouette.addPath(new Path2D(limb.d))
  c.clip(silhouette)
  // Broken, flowing bark grooves follow the trunk rather than uniform stripes.
  c.strokeStyle = p.ink; c.lineCap = 'round'
  for (let i = 0; i < 23; i++) {
    const x = (i % 6) * 10
    const y = 320 + Math.floor(i / 6) * 132 + random() * 45
    c.beginPath(); c.moveTo(104 + x, y)
    c.bezierCurveTo(69 + x, y + 48, 83 + x, y + 60, 56 + x, y + 106)
    c.lineWidth = 1.5 + random() * 3; c.stroke()
  }
  c.restore()
  // Endpoint clusters are deliberately asymmetrical; gaps reveal the ink structure.
  const clusters = [[42, 56, 110, 78], [183, 51, 85, 83], [310, 37, 99, 55], [444, 32, 90, 62], [562, 63, 86, 58], [677, 48, 62, 45], [785, 152, 83, 52], [648, 181, 83, 55], [526, 146, 58, 48], [393, 133, 79, 51], [261, 205, 70, 51], [75, 269, 77, 73], [365, 273, 66, 44], [487, 300, 83, 46], [582, 271, 64, 43], [714, 257, 55, 37], [208, 333, 63, 62], [90, 409, 57, 53], [304, 362, 56, 41]]
  for (const [cx, cy, rx, ry] of clusters) {
    // Small forked twigs emerge just beyond each crown.
    for (let j = 0; j < 3; j++) {
      const x = cx + (random() - 0.5) * rx * 1.6
      const y = cy + (random() - 0.5) * ry * 1.6
      c.beginPath(); c.moveTo(cx - 12, cy + 24); c.quadraticCurveTo(cx, cy, x, y - 24)
      c.lineWidth = 1.5 + random(); c.stroke()
      c.beginPath(); c.moveTo(x - 8, y - 9); c.lineTo(x + 12, y - 22); c.lineWidth = 1; c.stroke()
    }
    for (let j = 0; j < 32; j++) {
      const a = random() * Math.PI * 2; const r = Math.sqrt(random())
      flowers.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r, size: 10 + random() * 14, shade: Math.floor(random() * 4), angle: random() * Math.PI })
    }
  }
}

function bank(c: Ctx, w: number, p: Palette) {
  path(c, `M 0 754 Q 64 791 154 820 L 228 859 L 313 877 L 382 919 L ${Math.min(w * 0.49, 780)} 1000 L 0 1000Z`, p.bank)
  const random = seededRandom(77)
  const rocks = [[-12, 825, 124, 73], [115, 882, 119, 63], [26, 936, 135, 76], [264, 958, 154, 65], [403, 1002, 166, 63]]
  for (const [x, y, rx, ry] of rocks) {
    path(c, `M ${x - rx} ${y + 15} L ${x - rx * 0.5} ${y - ry * 0.6} L ${x + rx * 0.15} ${y - ry} L ${x + rx * 0.65} ${y - ry * 0.5} L ${x + rx} ${y + ry * 0.2} L ${x + rx * 0.3} ${y + ry * 0.45}Z`, p.rock)
    path(c, `M ${x - rx * 0.5} ${y - ry * 0.6} L ${x + rx * 0.15} ${y - ry} L ${x + rx * 0.65} ${y - ry * 0.5} L ${x} ${y - ry * 0.38}Z`, p.bank)
  }
  for (let i = 0; i < 75; i++) {
    const x = random() * Math.min(w * 0.4, 600); const y = 813 + x * 0.35 + random() * 40
    const dx = (random() - 0.35) * 65; const h = 16 + random() * 53
    path(c, `M ${x} ${y} Q ${x + dx * 0.2} ${y - h * 0.8} ${x + dx} ${y - h} Q ${x + dx * 0.45} ${y - h * 0.4} ${x + 6} ${y + 3}Z`, p.ink)
  }
}

export function bakeArt(width: number, height: number, density: number, mood: Mood): Art {
  // A 1000-unit print height keeps carved details proportional on every screen.
  const w = width / height * 1000
  const unit = height / 1000
  const p = palettes[mood]; const night = mood === 'night'
  const treeScale = w < 850 ? 0.6 : 1
  const treeY = 0
  const lightX = w * (night ? (w < 850 ? 0.8 : 0.875) : 0.71)
  const lightY = night ? 148 : 412
  const stars: Star[] = []; const flowers: Blossom[] = []
  const make = (paint: (c: Ctx) => void) => layer(width, height, density, c => { c.scale(unit, unit); paint(c) })
  const skyLayer = make(c => sky(c, w, p, night, lightX, lightY, stars))
  const land = make(c => terrain(c, w, p, night))
  const trunk = make(c => { c.translate(0, treeY); c.scale(treeScale, 1); tree(c, p, flowers) })
  const canopy = make(c => {
    c.translate(0, treeY)
    flowers.sort((a, b) => a.shade - b.shade)
    flowers.forEach((f, i) => flower(c, f.x * treeScale, f.y, f.size * Math.sqrt(treeScale), p.flowers[f.shade], f.angle, i % 7 === 0))
  })
  const bankLayer = make(c => { c.scale(treeScale, 1); bank(c, w / treeScale, p) })
  const grain = layer(256, 256, 1, c => {
    const random = seededRandom(421); const data = c.createImageData(256, 256)
    for (let i = 0; i < data.data.length; i += 4) {
      const v = random() > 0.48 ? 255 : 15
      data.data[i] = v; data.data[i + 1] = v; data.data[i + 2] = v; data.data[i + 3] = 8 + random() * 16
    }
    c.putImageData(data, 0, 0)
  })
  return { sky: skyLayer, land, trunk, canopy, bank: bankLayer, grain, stars, flowers, width: w, height: 1000, treeScale, treeY, lightX, lightY, night }
}
