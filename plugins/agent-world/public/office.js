// Original pixel art. Coordinates on the floor are measured along its two
// diagonals. Furniture and UI hotspots share the same projection.
export const W = 528,
  H = 338
const ink = '#201c3c'
const project = (u, v, z = 0) => [222 + u - v, 79 + (u + v) / 2 - z]
export const seats = Array.from({ length: 6 }, (_, i) =>
  project(53 + 87 * (i % 3), 52 + 90 * Math.floor(i / 3)),
)
const round = Math.round
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function pencils(c) {
  const rect = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(round(x), round(y), round(w), round(h))
  }
  function line([x, y], [a, b], color, weight = 1) {
    const n = Math.max(Math.abs(a - x), Math.abs(b - y), 1)
    for (let i = 0; i <= n; i++) rect(x + ((a - x) * i) / n, y + ((b - y) * i) / n, weight, weight, color)
  }
  function poly(points, color, border) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fillStyle = color
    c.fill()
    if (border) points.forEach((p, i) => line(p, points[(i + 1) % points.length], border))
  }
  function oval(x, y, rx, ry, color) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    rect(x - r, y - r, 2 * r, 2 * r, g)
  }
  function sprite(x, y, rows, palette) {
    rows.forEach((row, j) =>
      [...row].forEach((s, i) => {
        if (palette[s]) rect(x + i, y + j, 1, 1, palette[s])
      }),
    )
  }
  return { rect, line, poly, oval, glow, sprite }
}

// Daylight changes the room and furniture, leaving character and monitor colors intact.
const rooms = {
  dark: {
    skies: [
      ['#393086', '#9762db', '#fc88b3', '#ffcb94'],
      ['#252465', '#4059ab', '#38a3c9', '#f6a6c7'],
    ],
    towers: [
      ['#9460a7', '#c278ad'],
      ['#675098', '#715699'],
      ['#363565', '#454478'],
    ],
    windows: ['#ffcd92', '#bfb3ff'],
    walls: ['#786797', '#9485b5'],
    frame: '#352f59',
    mullion: '#262342',
    floor: ['#827bad', '#756c9c', '#7a70a2'],
    reflections: ['#fca4d11b', '#d0adff32'],
    rug: '#675f89',
    selected: '#9c86cb',
    divider: '#958ec0',
    side: '#786c99',
    desk: '#e6dbfa',
    drawer: '#9f96c3',
    cabinet: '#675e91',
    sleep: '#eeeaff',
  },
  light: {
    skies: [
      ['#52aaf1', '#9eddff', '#f0faff', '#ffdfbf'],
      ['#648be2', '#81cffd', '#b3f1fa', '#ffe5c9'],
    ],
    towers: [
      ['#afd4ef', '#bdd7f2'],
      ['#8eaddc', '#92bfe0'],
      ['#687fb8', '#7599c8'],
    ],
    windows: ['#dafaff', '#aacaf1'],
    walls: ['#c2cde7', '#e1e7f8'],
    frame: '#7584ae',
    mullion: '#495981',
    floor: ['#fff3e2', '#eed9c5', '#f5e1cc'],
    reflections: ['#fffce282', '#fff9f066'],
    rug: '#c3c9e4',
    selected: '#af99ee',
    divider: '#c8d4ef',
    side: '#a1afd3',
    desk: '#fffbf4',
    drawer: '#e6e5f7',
    cabinet: '#a2acd0',
    sleep: '#675889',
  },
}

// The panorama is painted on a flat surface and sheared into the window strips.
function skyline(length, side, floor, palette) {
  const pane = document.createElement('canvas')
  pane.width = length
  pane.height = 44
  const p = pane.getContext('2d')
  const { rect, oval, glow, line } = pencils(p)
  const rand = random(99 + floor * 17 + side)
  const day = palette === rooms.light
  const colors = palette.skies[floor % 2]
  const gradient = p.createLinearGradient(0, 0, 0, 40)
  colors.forEach((color, i) => gradient.addColorStop(i / 3, color))
  rect(0, 0, length, 44, gradient)
  const sx = side === 1 ? length * 0.62 : length * 0.36
  // Keep the seeded buildings in the same places when the stars disappear.
  for (let i = 0; i < 90; i++) {
    const x = rand() * length,
      y = rand() * 22
    if (day) continue
    rect(x, y, 1, 1, '#fff9edb3')
    if (i % 19 === 0) {
      rect(x - 1, y, 3, 1, '#fff4eca1')
      rect(x, y - 2, 1, 5, '#fff4ec98')
    }
  }
  for (let i = 0; i < 23; i++) {
    const x = rand() * length,
      y = 6 + rand() * 22
    rect(x, y, 7 + rand() * 23, 1, day ? '#ffffffad' : '#ffd2df55')
    rect(x + 3, y - 1, 3 + rand() * 10, day ? 3 : 1, day ? '#ffffff86' : '#ffe4e336')
  }
  if (side === 1 && day) {
    p.save()
    p.globalCompositeOperation = 'screen'
    glow(sx, 12, 26, '#fff9bdeb')
    p.restore()
    oval(sx, 12, 6, 6, '#fffdd2')
  } else if (side === 1) {
    glow(sx, 20, 35, '#ffd991c4')
    oval(sx, 19, 7, 7, floor % 2 ? '#ddfaff' : '#fff9cb')
    rect(sx - 8, 21, 18, 1, '#ffbac6')
    rect(sx - 7, 24, 14, 1, '#ffacae')
  }
  for (let layer = 0; layer < 3; layer++) {
    let x = -3
    while (x < length) {
      const w = 4 + Math.floor(rand() * 10),
        h = Math.floor(rand() * 17) + 11 - layer * 4
      const color = palette.towers[layer][rand() < 0.5 ? 1 : 0]
      const y = 44 - h
      rect(x, y, w, h, color)
      if (rand() > 0.5) rect(x + 1, y - 2, w - 4, 3, color)
      if (rand() > 0.7) {
        rect(x + 2, y - 7, 1, 8, color)
        rect(x + 2, y - 8, 1, 1, '#ff8f9b')
      }
      rect(x, y, 1, h, day ? '#ffffee9c' : '#ffbfd256')
      for (let j = 2; j < w - 1; j += 3)
        for (let k = y + 3; k < 44; k += 4) {
          if (rand() < 0.55) rect(x + j, k, 1, 2, palette.windows[rand() > 0.4 ? 0 : 1])
        }
      x += w + Math.floor(rand() * 3)
    }
  }
  for (let x = 25; x < length; x += 50) {
    line([x, 0], [x - 19, 43], '#ffe9fc24', 3)
    line([x + 5, 0], [x - 14, 43], '#ffe9fc33')
  }
  return pane
}

function plant(c, x, y, big = false) {
  const { oval, poly, line, rect } = pencils(c)
  const scale = big ? 1 : 0.54
  c.save()
  c.translate(round(x), round(y))
  c.scale(scale, scale)
  oval(0, 0, 14, 5, '#201d464c')
  poly(
    [
      [-9, -12],
      [9, -12],
      [6, 0],
      [0, 2],
      [-6, 0],
    ],
    '#b4aad9',
    ink,
  )
  poly(
    [
      [-3, -10],
      [8, -11],
      [6, -1],
      [1, 1],
    ],
    '#f5dcf9',
  )
  rect(-10, -13, 21, 5, ink)
  rect(-9, -12, 19, 3, '#fff3ff')
  oval(0, -13, 9, 2, '#524476')
  for (const [dx, dy, w, col] of [
    [-3, -42, 5, '#469d85'],
    [7, -39, 5, '#6be4ad'],
    [-14, -34, 6, '#60d8ac'],
    [14, -31, 6, '#38ad94'],
    [-14, -23, 5, '#2e938e'],
    [1, -33, 6, '#7df5b0'],
    [14, -21, 5, '#6de4c3'],
  ]) {
    const mx = dx * 0.57,
      my = (dy - 13) / 2
    poly(
      [
        [0, -13],
        [mx - w, my + dx * 0.27],
        [dx, dy],
        [mx + w, my - dx * 0.27],
      ],
      col,
      '#223d58',
    )
    line([0, -14], [dx * 0.87, dy + 2], '#186d69')
  }
  c.restore()
}

function wall(c, side, floor, palette) {
  const { rect, poly, line } = pencils(c)
  const length = side === 1 ? 280 : 196
  const point = (a, b) => [222 + a * side, 12 + a * 0.5 + b]
  const slab = (a, b, d, e, col, stroke) =>
    poly([point(a, b), point(d, b), point(d, e), point(a, e)], col, stroke)
  slab(0, 0, length, 67, palette.walls[side === 1 ? 0 : 1], ink)
  slab(0, 1, length, 4, '#e2d7ff')
  slab(0, 5, length, 6, '#564773')
  slab(0, 58, length, 61, '#b7a5d6')
  slab(0, 62, length, 67, '#4c426e', ink)
  line(point(0, 63), point(length, 63), '#9a86bf')
  const max = length - 27
  slab(4, 7, max + 1, 56, palette.frame, ink)
  const sky = skyline(max - 6, side, floor, palette)
  for (let i = 6; i < max; i++) {
    const [x, y] = point(i, 9)
    c.drawImage(sky, side === 1 ? i - 6 : max - 1 - i, 0, 1, 44, round(x), round(y), 1, 44)
  }
  for (let i = 5; i <= max; i += 41) {
    slab(i, 8, i + 2, 54, palette.mullion)
    line(point(i, 9), point(i, 52), palette === rooms.light ? '#c7ddf9' : '#665789')
    line(point(i + 3, 9), point(i + 3, 52), '#ffddf650')
  }
  slab(4, 54, max, 56, '#cab5e3')
  line(point(4, 53), point(max, 53), '#ffdeec')
  slab(length - 3, 0, length, 67, '#62517f', ink)
  line(point(length - 1, 2), point(length - 1, 64), '#cfb7e7')
  // Small, framed mountain print at the end of each wall.
  const o = length - 23
  slab(o, 13, o + 15, 34, '#f4dafa', ink)
  slab(o + 2, 15, o + 13, 31, side === 1 ? '#ffb48c' : '#82c8de')
  poly(
    [point(o + 2, 30), point(o + 6, 23), point(o + 9, 26), point(o + 12, 21), point(o + 13, 31)],
    '#585081',
  )
  const [px, py] = point(o + 5, 18)
  rect(px, py, 3, 3, '#ffedbc')
}

function room(floor, palette) {
  const base = document.createElement('canvas')
  base.width = W
  base.height = H
  const c = base.getContext('2d')
  const { poly, line, glow, rect, oval, sprite } = pencils(c)
  const p = project
  const tile = (u, v, w, h, color) => poly([p(u, v), p(u + w, v), p(u + w, v + h), p(u, v + h)], color)
  const a = p(0, 196),
    b = p(280, 196),
    d = p(280, 0)
  const down = ([x, y], z) => [x, y + z]
  for (const [l, r, col] of [
    [a, b, '#4b446e'],
    [b, d, '#3e385e'],
  ]) {
    poly([l, r, down(r, 11), down(l, 11)], col, ink)
    line(down(l, 3), down(r, 3), '#8d7fb4')
    line(down(l, 8), down(r, 8), '#2f2a4d')
    for (let x = l[0] + 10; x < r[0] - 15; x += 47) {
      const m = (r[1] - l[1]) / (r[0] - l[0]),
        y = l[1] + (x - l[0]) * m + 6
      line([x, y], [x + 10, y + 10 * m], '#cbaeff')
      glow(x + 5, y + 5 * m, 7, '#a57fff68')
    }
  }
  tile(0, 0, 280, 196, palette.floor[0])
  const rand = random(3)
  for (let u = 0; u < 280; u += 28)
    for (let v = 0; v < 196; v += 28) {
      tile(u, v, 28, 28, palette.floor[rand() > 0.56 ? 1 : 2])
      line(p(u, v), p(u + 28, v), '#534a804d')
      line(p(u, v), p(u, v + 28), '#4d49764d')
      line(p(u + 2, v), p(u + 29, v + 1), '#d8d6ff2b')
    }
  line(a, b, '#cec3ef')
  line(b, d, '#c1b5f5')
  wall(c, -1, floor, palette)
  wall(c, 1, floor, palette)
  // Long bands of window light on the floor.
  for (let i = 5; i < 260; i += 41) tile(i, 0, 36, 33, palette.reflections[0])
  for (let i = 5; i < 173; i += 41) tile(0, i, 28, 35, palette.reflections[1])
  poly(
    [
      [222, 11],
      [228, 15],
      [228, 78],
      [222, 81],
      [216, 78],
      [216, 15],
    ],
    '#80719f',
    ink,
  )
  rect(219, 14, 3, 64, '#cebae8')
  rect(223, 14, 2, 64, '#aa98ce')
  plant(c, ...p(15, 175), true)
  plant(c, ...p(260, 15), true)
  // A small sleeping cat beside the front edge.
  oval(409, 255, 15, 5, '#33215955')
  sprite(
    397,
    246,
    [
      '..............##....##..',
      '.............#oo#..#oo#.',
      '.....######..#po####op#.',
      '...##yyyyyo##yyyyyyyyy#.',
      '..#yooyyooyoyoyyyyyyyo#.',
      '.#yyyyoyyoyoyy##yyy##y#.',
      '.#oyyyyyyyyoyywwwwwwwy#.',
      '..#oooooooooowwwwpwww#..',
      '...####ww####ooooooo#...',
      '.......##....#######....',
    ],
    { '#': ink, y: '#ffd396', o: '#d88155', p: '#ee9290', w: '#fff1d3' },
  )
  return base
}

const palettes = [
  ['#422f68', '#7956aa', '#bd91fa', '#66e7d0', '#318b92', '#ffd2ac', '#d98c77'],
  ['#812f42', '#d95a50', '#ffa364', '#ffc565', '#b1693a', '#fac095', '#b76e5c'],
  ['#252844', '#434669', '#777dab', '#799fff', '#4f56ae', '#ffdaae', '#cb827b'],
  ['#4e3850', '#ab6b58', '#efac76', '#fb87ae', '#b24574', '#c28567', '#925557'],
  ['#5d396d', '#b95caa', '#fa92d8', '#ad9bfa', '#684fba', '#ffdabc', '#d38a75'],
  ['#655a85', '#ad9cc5', '#f4e4fc', '#80d7fc', '#4b7dc4', '#f7c195', '#b47963'],
]
const styles = [
  [
    '.....######...##....',
    '...##hggggg###hg#...',
    '..#hghhhhhhhggghh#..',
    '.#hghhhhhhhhhhhhhh#.',
    '.#hhhhhhhhhhhhhhhh#.',
    '##hhhhhhhhhbhhhhhhb#',
    '#bhhhhhhhbbshhhhbbb#',
    '#bhhhhhbbssshhbbssb#',
    '#bbhhbbsssssbbssssb#',
    '.bbbbsssssssssssssb#',
  ],
  [
    '..####....####......',
    '.#ghhh####gghh###...',
    '#ghhhbhhgggghhhhh#..',
    '#hhhbhhhhhhhhhhhhh#.',
    '.bbbhhhhhhhhhhhhhh#.',
    '..#hhhhhhbhhhhhhhhb#',
    '..#bhhhhbshbhhhhhhb#',
    '..#bhhhbssshbhhbbhb#',
    '..#bbhbssssssbbssbb#',
    '..#bbbssssssssssssb#',
  ],
  [
    '.......###...#......',
    '....###ghh###h#.....',
    '...#hgghhhhhhh###...',
    '..#hghhhhhhhhhhhh#..',
    '.#hhhhhhhhhhhhhhhh#.',
    '.#hhhhhhhhhhhhhhhhb#',
    '.bhhhhhhbbhhhhhhhbb#',
    '.bbhhhbbsbbhhhbbbbb#',
    '.bbhbbsssssbbbssssb#',
    '..bbbsssssssssssssb#',
  ],
  [
    '.....#########......',
    '...##hgggghhhh##....',
    '..#hggghhhhhhghh#...',
    '..#hhhhhhhhhhhhhh#..',
    '.#hhhhhhhhhhhhhhhh#.',
    '.#hhhhhhhhhhhhhhhhh#',
    '.#bhhhhhbbhbbbhhhbb#',
    '.#bhhhbbssbssshbbss#',
    '.#bbhbsssssssssbsss#',
    '.#bbbssssssssssssss#',
  ],
  [
    '...#......####......',
    '..#h#####hgggh##....',
    '.#ghhghhggghhhhh#...',
    '.#hhhbhhhhhhhhhhh#..',
    '.#hbghhhhhhhhhhhhh#.',
    '.#bhhhhhhhhhhhhhhbb#',
    '.#bhhhhhhhbhhhhbbss#',
    '.#bbhhhhbbshhbbssss#',
    '.#bbhhbbssshbssssss#',
    '.#bbbbsssssbsssssss#',
  ],
  [
    '........##...#......',
    '.....###gg###h#.....',
    '...##hggghghgh##....',
    '..#hggghghhhhhh##...',
    '.#ghghhhhhhhhhhhh##.',
    '.#hhhhhhhhhhhhhhhhb#',
    '.#bhhhhhhhhhhbhhhbb#',
    '.#bhhhhhbbhhbshbbss#',
    '.#bbhhbbssbbsssssss#',
    '..bbbbsssssssssssss#',
  ],
]
function head(c, x, y, n, blink = false) {
  const { rect, sprite, line } = pencils(c)
  const [b, h, g, m, t, s, f] = palettes[n]
  c.save()
  c.translate(x, y)
  const colors = { '#': ink, b, h, g, m, t, s, f, w: '#fff5d2' }
  sprite(
    0,
    0,
    [
      ...styles[n],
      '..#bbfsssssssssssss#',
      '..#bbfsssssssssssss#',
      '..#bbfsssssssssssss#',
      '..#bbfsssssssssssss#',
      '..#bbffssssssssssss#',
      '...#bbffssssssssss#.',
      '....##bfffsssssss#..',
      '......###fffffff#...',
      '.........#######....',
    ],
    colors,
  )
  for (const a of [10, 17]) {
    rect(a, 10, 2, blink ? 1 : 3, ink)
    if (!blink) rect(a, 10, 1, 1, '#59506a')
  }
  rect(8, 13, 3, 1, '#ed927d')
  rect(17, 13, 2, 1, '#ed927d')
  rect(13, 14, 3, 1, '#843e5a')
  if (n % 3 === 2 || n === 0) {
    for (const a of [8, 15]) {
      rect(a, 9, 6, 1, ink)
      rect(a, 13, 6, 1, ink)
      rect(a, 9, 1, 5, ink)
      rect(a + 5, 9, 1, 5, ink)
      rect(a + 1, 10, 1, 1, '#eeffff')
    }
    rect(13, 10, 3, 1, ink)
  }
  // Headband, cushioned earcup and microphone.
  line([2, 8], [5, 2], ink, 2)
  line([5, 2], [10, 0], ink, 2)
  line([3, 8], [6, 2], g)
  line([6, 2], [10, 1], g)
  rect(1, 8, 5, 8, ink)
  rect(0, 9, 7, 6, ink)
  rect(1, 10, 4, 4, t)
  rect(2, 9, 3, 5, m)
  rect(2, 10, 1, 3, '#edfcff')
  line([5, 14], [10, 16], ink)
  rect(10, 15, 2, 2, ink)
  c.restore()
}

export function portrait(canvas, n) {
  canvas.width = canvas.height = 30
  const c = canvas.getContext('2d')
  const { rect, poly } = pencils(c)
  const [b, h, , m, t] = palettes[n]
  rect(0, 0, 30, 30, b)
  rect(0, 0, 30, 30, h + '65')
  poly(
    [
      [2, 30],
      [4, 25],
      [12, 21],
      [20, 21],
      [26, 25],
      [28, 30],
    ],
    m,
    ink,
  )
  rect(10, 23, 10, 2, t)
  rect(17, 26, 2, 3, '#fff')
  head(c, 4, 5, n)
}

function station(c, index, agent, selected, tick, palette) {
  const [x, y] = seats[index]
  c.save()
  c.translate(round(x), round(y))
  const { rect, line, poly, oval, glow, sprite } = pencils(c)
  const n = agent?.look ?? index
  const [, , , m, t, s, f] = palettes[n]
  const work = agent?.status === 'working'
  const active = agent && agent.status !== 'idle'
  const accent = selected ? '#e8dbff' : m
  const frame = tick + index * 7
  const pt = (u, v, z) => [u - v, (u + v) / 2 - z]
  const top = (u, v, w, h, z, color, stroke) =>
    poly([pt(u, v, z), pt(u + w, v, z), pt(u + w, v + h, z), pt(u, v + h, z)], color, stroke)
  const back = (u, v, w, h, z, color, stroke) =>
    poly([pt(u, v, z), pt(u + w, v, z), pt(u + w, v, z + h), pt(u, v, z + h)], color, stroke)
  const left = (u, v, w, h, z, color, stroke) =>
    poly([pt(u, v, z), pt(u, v + w, z), pt(u, v + w, z + h), pt(u, v, z + h)], color, stroke)
  top(-41, -33, 80, 65, 0, '#37295745')
  top(-37, -30, 74, 58, 0, selected ? palette.selected : palette.rug)
  if (selected) {
    top(-37, -30, 74, 58, 0, '#c7a3ff33', '#dad0ff')
    glow(0, -24, 44, '#9a6ffe48')
  }
  // Low dividers, pinned memo sheets and aluminum trim.
  back(-37, -30, 70, 31, 0, selected ? '#aba0dc' : palette.divider, ink)
  left(-37, -30, 58, 31, 0, '#a89fca', ink)
  top(-39, -32, 73, 2, 31, '#ece0ff', ink)
  top(-39, -30, 2, 59, 31, '#e1d6ff', ink)
  left(-39, -30, 59, 31, 0, palette.side, ink)
  left(-37, -15, 13, 14, 10, '#e1d7f1')
  left(-37, -14, 10, 6, 16, '#88c9ce')
  left(-37, -15, 14, 1, 21, '#f3eafd')
  left(-37, 5, 7, 7, 17, '#ffda8c')
  back(20, -30, 7, 6, 22, '#fddf86')
  back(11, -30, 7, 6, 22, '#92eac9')
  back(12, -30, 5, 1, 26, '#498597')
  back(21, -30, 4, 1, 26, '#c07a5e')
  if (!agent) c.globalAlpha = 0.78
  // Drawers, desk and keyboard.
  back(15, -2, 15, 17, 0, palette.drawer, ink)
  left(30, -25, 23, 17, 0, palette.cabinet, ink)
  back(-31, -2, 5, 17, 0, '#7d73a2', ink)
  for (const j of [3, 10]) {
    back(16, -2, 13, 6, j - 2, '#b9add9', '#61547e')
    back(20, -2, 5, 1, j + 2, '#675783')
  }
  back(-32, -1, 63, 3, 16, '#b2a1d7', ink)
  left(31, -26, 25, 3, 16, '#776a9b', ink)
  top(-32, -26, 63, 25, 19, selected ? '#fff0ff' : palette.desk, ink)
  top(-6, -12, 20, 9, 19.3, '#867caa')
  top(-7, -10, 18, 6, 20, '#383457', ink)
  for (let k = -6; k < 10; k += 3) top(k, -9, 2, 3, 20, '#9388b2')
  oval(23, -16, 2.4, 1.7, '#695b88')
  oval(23, -17, 2, 1.4, '#fff')
  top(-5, -22, 12, 6, 20, '#504973')
  back(-2, -19, 6, 10, 20, '#513f67', ink)
  // Monitor casing and thin light along the bottom of the display.
  back(-17, -20, 34, 21, 24, '#16182f', ink)
  top(-17, -22, 34, 2, 45, '#9589bf', ink)
  left(17, -22, 2, 21, 24, '#514876', ink)
  back(-15, -20, 30, 17, 26, active ? '#222641' : '#2c2e4c')
  back(-15, -20, 30, 2, 41, '#524878')
  back(-14, -20, 7, 1, 42, '#b0a7d8')
  back(13, -20, 2, 1, 25, work ? '#70f9d1' : '#d7ccf8')
  if (active) {
    if (n % 3 === 1) {
      const plot = [0, 3, 2, 5, 2, 6, 5, 7, 4, 9]
      for (let i = 0; i < 9; i++)
        line(pt(-13 + 3 * i, -20, 29 + plot[i]), pt(-10 + 3 * i, -20, 29 + plot[i + 1]), '#66efd0')
    } else if (agent.status === 'done') {
      line(pt(-5, -20, 35), pt(-1, -20, 31), '#76dbff', 2)
      line(pt(-1, -20, 31), pt(6, -20, 39), '#76dbff', 2)
    } else {
      const colors = ['#ff93ca', '#94a4ff', '#65ebdb', '#ffcd84']
      for (let i = 0; i < 5; i++) {
        const len = work && i === 4 ? 2 + (frame % 14) : [13, 8, 17, 11, 6][i]
        back(i === 0 ? -13 : -10, -20, len, 1, 39 - i * 2, colors[(i + n) % 4])
        if (i === 1 || i === 4) back(6, -20, 5, 1, 39 - i * 2, '#73c2de')
      }
    }
    glow(18, -44, 16, '#78d8ff18')
  }
  oval(41, -14, 6, 3, '#473c724d')
  rect(38, -21, 7, 8, ink)
  rect(39, -20, 5, 6, accent)
  rect(45, -19, 2, 4, ink)
  rect(44, -18, 2, 2, '#eee3fa')
  rect(39, -20, 5, 1, '#944749')
  rect(40, -19, 1, 4, '#fff')
  if (work && frame % 18 < 11) {
    rect(40 + (frame % 2), -23 - (frame % 18) / 3, 1, 2, '#fff8')
    rect(42, -24 - (frame % 18) / 2, 1, 1, '#fff9')
  }
  plant(c, -48, -8)
  c.globalAlpha = 1
  if (agent) {
    oval(-11, -2, 22, 9, '#2920435a')
    // Chair wheels, footrest and the worker's legs.
    for (const [a, b] of [
      [-30, 1],
      [-12, 6],
      [-4, -7],
      [-29, -11],
    ]) {
      line([-19, -5], [a, b], ink, 2)
      rect(a - 1, b, 4, 3, ink)
    }
    rect(-20, -18, 4, 15, ink)
    poly(
      [
        [-18, -15],
        [0, -20],
        [5, -15],
        [3, -8],
        [-4, -7],
        [-12, -10],
      ],
      '#393055',
      ink,
    )
    rect(-3, -9, 8, 4, ink)
    rect(-2, -9, 6, 2, '#f9e7fc')
    rect(-13, -11, 7, 5, ink)
    rect(-11, -10, 5, 2, '#f9e7fc')
    const tap = work && frame % 6 < 3 ? 1 : 0
    poly(
      [
        [-25, -24],
        [-18, -30],
        [-11, -31],
        [-4, -26],
        [-3, -16],
        [-11, -13],
        [-25, -17],
      ],
      t,
      ink,
    )
    poly(
      [
        [-19, -27],
        [-10, -30],
        [-5, -26],
        [-2, -18],
        [-12, -15],
        [-19, -20],
      ],
      m,
    )
    poly(
      [
        [-13, -25],
        [-6, -21],
        [2, -23 - tap],
        [4, -19 - tap],
        [-6, -16],
        [-14, -20],
      ],
      m,
      ink,
    )
    rect(1, -24 - tap, 6, 5, ink)
    rect(2, -23 - tap, 4, 3, f)
    rect(3, -23 - tap, 3, 2, s)
    rect(-1, -28 + tap, 5, 4, ink)
    rect(0, -27 + tap, 3, 2, s)
    head(c, -23, -45 + (work ? tap : 0), n, frame % 43 === 0)
    // Back of the ergonomic chair, with two ventilation slots.
    poly(
      [
        [-31, -24],
        [-26, -27],
        [-14, -21],
        [-14, -9],
        [-18, -6],
        [-30, -12],
      ],
      '#373350',
      ink,
    )
    poly(
      [
        [-31, -24],
        [-18, -18],
        [-18, -6],
        [-30, -12],
      ],
      '#50496d',
      ink,
    )
    line([-28, -20], [-21, -17], '#9285b6')
    line([-28, -17], [-21, -14], '#776897')
    if (agent.status === 'waiting' || agent.status === 'error') {
      const paint = agent.status === 'error' ? '#ff898e' : '#ffcf73'
      rect(-30, -54, 10, 10, ink)
      rect(-29, -53, 8, 8, paint)
      rect(-26, -52, 2, 4, ink)
      rect(-26, -47, 2, 1, ink)
    }
  }
  c.restore()
}

export function createOffice(canvas, signal) {
  const c = canvas.getContext('2d')
  let floor = -1,
    palette = rooms.dark,
    base,
    scene = [],
    selected,
    tick = 0,
    last = 0
  canvas.width = W
  canvas.height = H
  c.imageSmoothingEnabled = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const { rect, glow } = pencils(c)
  function draw() {
    if (!base) return
    c.clearRect(0, 0, W, H)
    c.drawImage(base, 0, 0)
    for (const i of [0, 1, 3, 2, 4, 5])
      station(c, i, scene[i], selected === scene[i]?.key && !!selected, tick, palette)
    for (const [x, y] of [
      [109, 87],
      [349, 88],
      [466, 155],
      [263, 52],
      [190, 53],
    ]) {
      if (palette === rooms.dark && (tick + x) % 30 < 8) {
        rect(x, y, 1, 1, '#ffe89e')
        glow(x, y, 4, '#ffd09277')
      }
    }
    if (tick % 54 < 32) {
      const x = 416 + Math.floor((tick % 54) / 10),
        y = 243 - Math.floor((tick % 54) / 4)
      rect(x, y, 3, 1, palette.sleep)
      rect(x + 1, y + 1, 1, 1, palette.sleep)
      rect(x, y + 2, 3, 1, palette.sleep)
    }
  }
  const timer = setInterval(() => {
    if (!reduced.matches && !document.hidden && canvas.offsetWidth && performance.now() - last > 118) {
      tick++
      draw()
      last = performance.now()
    }
  }, 125)
  signal?.addEventListener('abort', () => clearInterval(timer), { once: true })
  return {
    setTheme(theme) {
      palette = rooms[theme]
      if (base) {
        base = room(floor, palette)
        draw()
      }
    },
    update(agents, key, page) {
      if (floor !== page) {
        base = room(page, palette)
        floor = page
      }
      scene = agents
      selected = key
      draw()
    },
  }
}
