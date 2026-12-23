// Fictional, isolated sample data. These records never enter the live store.
const samples = [
  [
    'Nova',
    '项目协调',
    'Codex',
    'working',
    '规划星港地图的交互流程',
    '梳理地图入口',
    '正在检查区域跳转与任务标记的依赖关系。',
    '汇总交互需求',
    '已整理 4 个主要交互场景。',
  ],
  [
    'Leo',
    '前端开发',
    'dsh',
    'working',
    '开发场景切换组件',
    '实现镜头过渡',
    '连接场景选择器与视口，优化缩放体验。',
    '定义组件接口',
    '支持通过快捷键选择区域。',
  ],
  [
    'Atlas',
    '数据分析',
    'Codex',
    'done',
    '分析关卡加载性能',
    '提交性能报告',
    '已完成 12 组场景的首屏性能测试。',
    '汇总采样记录',
    '分析贴图、着色与资源预加载开销。',
  ],
  [
    'Ruby',
    '质量保障',
    'dsh',
    'waiting',
    '验证高分辨率贴图',
    '等待确认',
    '需要确认目标设备的最大纹理尺寸。',
    '运行兼容性测试',
    '已验证标准与高分辨率显示。',
  ],
  [
    'Mira',
    '视觉设计',
    'Codex',
    'working',
    '绘制「暮色海岸」像素场景',
    '生成场景快照',
    '已完成夕阳、远山与灯塔的绘制，正在调整海面的光影。',
    '调整场景色板',
    '将天空渐变调整为暖橙与暮紫，增加远景层次。',
  ],
  [
    'Echo',
    '音频设计',
    'dsh',
    'working',
    '合成海岸环境音效',
    '叠加海浪与风声',
    '正在检查循环片段的接缝。',
    '准备音频素材',
    '选定海鸟、风声与海浪三组素材。',
  ],
  [
    'Sage',
    '技术文档',
    'dsh',
    'done',
    '整理场景编辑指南',
    '完成文档',
    '已写入图层命名、坐标和导出说明。',
    '起草内容',
    '整理编辑器的关键步骤。',
  ],
  [
    'Fern',
    '环境美术',
    'Codex',
    'working',
    '制作月夜海岸的远景图层',
    '渲染夜间版本',
    '已生成冷色光照下的第二版海岸。',
    '设置夜景光源',
    '完成月光与窗灯的分层。',
  ],
  [
    'Theo',
    '后端开发',
    'dsh',
    'working',
    '同步场景资源索引',
    '更新索引',
    '正在归档新生成的图层。',
    '建立资源目录',
    '整理已导出的场景文件。',
  ],
  [
    'Luna',
    '游戏策划',
    'Codex',
    'waiting',
    '确定灯塔任务线',
    '等待评审',
    '已提交灯塔守望者的支线剧情。',
    '调整剧情分支',
    '梳理进入港口后的两条路线。',
  ],
  [
    'Finn',
    '测试开发',
    'Codex',
    'done',
    '编写地图回归测试',
    '完成回归测试',
    '所有场景切换用例通过。',
    '检查地图边界',
    '完成地图四角的碰撞检测。',
  ],
  [
    'Jade',
    '动效设计',
    'dsh',
    'working',
    '设计昼夜交替动画',
    '调节过渡速度',
    '尝试延长黄昏阶段的时长。',
    '设置动画帧',
    '设置晨昏变化的时间节点。',
  ],
]

export function demoAgents() {
  const now = Date.now()
  return samples.map(([name, role, source, status, task, title, detail, previous, summary], i) => {
    const at = now - 1000 * (16 + i * 5)
    const since = at - 1000 * (352 + 57 * i)
    const paint = i === 4 || i === 7
    const tool = paint ? 'render_scene' : i % 2 ? 'read_file' : 'Bash'
    const log = [
      {
        at,
        title,
        detail,
        kind: status === 'done' ? 'finish' : 'result',
        image: paint ? landscape(i === 7) : null,
      },
      { at: at - 64000, title: previous, detail: summary },
      {
        at: at - 156000,
        title: paint ? '绘制场景草图' : '读取工作区资料',
        kind: 'call',
        tool,
        detail: paint ? '确定灯塔和海岸线的构图。' : '核对当前版本的项目文件。',
      },
      { at: since, title: '接收任务', kind: 'start', detail: task },
    ]
    return {
      key: 'demo:' + name,
      id: name,
      name,
      role,
      source,
      status,
      task,
      log,
      at,
      since,
      look: i % 6,
      tokens: 2480 + i * 471,
      tools: 8 + i,
      model: source === 'dsh' ? 'DeepSeek' : 'Codex',
    }
  })
}

// A tiny seascape used for the example artifact, painted entirely in pixels.
function landscape(night) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 336),
    h = (canvas.height = 150)
  const c = canvas.getContext('2d')
  let seed = 94
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const r = (x, y, width, height, color) => {
    c.fillStyle = color
    c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height))
  }
  const sky = c.createLinearGradient(0, 0, 0, h)
  const colors = night
    ? ['#141c53', '#57428e', '#777acd', '#73ccd1', '#5784c3', '#172456']
    : ['#433584', '#a15cbc', '#fa7fa1', '#ffbd84', '#b86fa5', '#443376']
  ;[0, 0.27, 0.46, 0.58, 0.65, 1].forEach((s, i) => sky.addColorStop(s, colors[i]))
  r(0, 0, w, h, sky)
  for (let i = 0; i < 110; i++) {
    const x = rand() * w,
      y = rand() * 65
    r(x, y, 1, 1, '#fff9dfae')
    if (!(i % 15)) {
      r(x - 1, y, 3, 1, '#fff0b8')
      r(x, y - 2, 1, 5, '#fff9c8')
    }
  }
  const glow = c.createRadialGradient(142, 63, 8, 142, 63, 70)
  glow.addColorStop(0, night ? '#fff8e99a' : '#ffcf6fd9')
  glow.addColorStop(1, 'transparent')
  r(60, 0, 160, 84, glow)
  for (let y = -16; y <= 16; y++) {
    const a = Math.round(Math.sqrt(256 - y * y))
    r(142 - a, 63 + y, 2 * a, 1, night ? '#defaf8' : '#fff8bd')
  }
  for (let j = 0; j < 28; j++) {
    const x = rand() * w - 24,
      y = rand() * 54 + 12
    const color = night ? '#9995eb61' : '#ffb2aa88'
    for (let i = 0; i < 5; i++) r(x + rand() * 33, y + rand() * 5, 7 + rand() * 24, 1 + rand() * 2, color)
    r(x + 8, y + 7, 29, 1, night ? '#b7d6ff77' : '#ffdbad')
  }
  for (let n = 0; n < 3; n++) {
    let noise = 0
    for (let x = 0; x < w; x++) {
      noise = noise * 0.94 + rand() * 3 - 1.5
      const y = Math.min(
        88,
        Math.floor(
          66 +
            n * 10 +
            13 * Math.sin(x * 0.042 + n * 3) +
            4 * Math.sin(x * 0.12) +
            noise +
            14 * Math.exp(-((x - 145) ** 2) / 1600),
        ),
      )
      r(x, y, 1, 89 - y, ['#93559d', '#664487', '#41356d'][n])
    }
  }
  for (let i = 0; i < 490; i++) {
    const x = rand() * w,
      y = 88 + rand() * 62
    r(x, y, rand() * 16, 1, rand() > 0.5 ? '#f9b6c048' : '#452d7a4e')
    if (i % 3 === 0)
      r(140 + (rand() - 0.5) * (y - 54), y, rand() * 10, 1, night ? '#b8edff91' : '#ffe49cac')
  }
  const dark = '#211d48'
  const pine = (x, y, h) => {
    r(x - 1, y - h, 2, h, dark)
    for (let j = 0; j < h * 0.84; j++) {
      const a = j * 0.18 + rand() * 1.8 + (j % 8) * 0.26
      r(x - a, y - h + j, 2 * a, 1, dark)
    }
  }
  for (let x = 0; x < w; x++) {
    const y =
      83 + Math.min(78, Math.abs(x - 270) * 0.68, 25 + x * 0.59) + Math.sin(x * 0.17) * 3 + rand() * 4
    r(x, y, 1, 150 - y, dark)
    if (x % 4 === 0) r(x, y, 3, 3, '#654177')
  }
  for (let x = 270; x < 340; x += 4 + rand() * 9) pine(x, 101, 10 + rand() * 42)
  for (let x = 0; x < 72; x += 5) pine(x, 113 + x * 0.54, 10 + rand() * 47)
  // Lighthouse, lantern room and cottage.
  for (let y = 0; y < 45; y++) {
    const a = 5 + Math.floor(y / 13)
    r(246 - a, 46 + y, 2 * a, 1, dark)
    r(247 - a, 46 + y, a, 1, y >= 15 && y < 25 ? '#cf554f' : '#ffd7a6')
    r(247, 46 + y, a - 2, 1, y >= 15 && y < 25 ? '#763563' : '#9e7aa3')
  }
  for (const y of [54, 75]) r(243, y, 2, 4, dark)
  r(237, 44, 18, 3, dark)
  r(240, 34, 12, 10, dark)
  r(242, 36, 8, 7, '#ffcb69')
  r(243, 36, 4, 6, '#fffbd1')
  r(246, 23, 1, 12, dark)
  for (let y = 0; y < 8; y++) r(246 - y, 27 + y, 2 * y + 1, 1, dark)
  for (let i = 0; i < 100; i++) r(240 - i, 38 - i * 0.095, 1, i * 0.19 + 3, '#fff7a646')
  r(255, 78, 20, 12, '#ae6572')
  for (let y = 0; y < 10; y++) r(265 - y, 69 + y, y * 2 + 6, 1, dark)
  r(259, 80, 4, 5, '#ffb55c')
  r(266, 80, 5, 6, '#fecd79')
  for (let i = 0; i < 3; i++) {
    const x = 86 + rand() * 24,
      y = 35 + rand() * 21
    r(x, y, 3, 1, dark)
    r(x + 3, y + 1, 2, 1, dark)
    r(x + 5, y, 2, 1, dark)
  }
  return canvas.toDataURL()
}
