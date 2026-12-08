<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Workspace from '../components/Workspace.vue'
import Icon from '../components/Icon.vue'
import HexBoard from '../components/HexBoard.vue'
import { tileImage, tileName } from '../assets'
import { snapshot, useStudio } from '../store'
import { cells, key } from '../domain/hex'
import type { Coord, Radius } from '../domain/hex'
import { standardVersion, tiles, validateBoard } from '../domain/game'
import type { Board, Piece, Terrain } from '../domain/game'

const studio = useStudio()
const router = useRouter()
const project = studio.project(useRoute().params.id)
const draft = ref(snapshot(project?.draft ?? standardVersion()))
const past = ref<Board[]>([])
const future = ref<Board[]>([])
const selected = ref<Coord>([1, 0])
const mode = ref('选择')
const resource = ref<Terrain | 'H'>('F')
const grid = ref(true)
const coords = ref(true)
const zoom = ref(1)
const offset = ref<Coord>([0, 0])
const trial = ref<Piece | null>(null)
const message = ref('')
const board = computed(() => draft.value.board)
const check = computed(() => validateBoard(board.value, 3))
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(project?.versions.at(-1)))
const count = computed(() => Object.values(board.value.pieces).length)
const selectedPiece = computed(() => board.value.pieces[key(selected.value)])
const resources = ['F', 'C', 'M', 'H'] as const
function edit(next: Board) {
  past.value.push(snapshot(board.value))
  future.value = []
  draft.value.board = next
  trial.value = null
  message.value = ''
}
function step(back: boolean) {
  const source = back ? past : future
  const destination = back ? future : past
  const previous = source.value.pop()
  if (!previous) return
  destination.value.push(snapshot(board.value))
  draft.value.board = previous
  if (!cells(previous.radius).some(at => key(at) === key(selected.value))) selected.value = [0, 0]
  trial.value = null
}
function radius(value: Radius) {
  if (value === board.value.radius) return
  const next = snapshot(board.value)
  const valid = new Set(cells(value).map(key))
  const removed = Object.keys(next.pieces).some(at => !valid.has(at as ReturnType<typeof key>)) ||
    next.blocked.some(at => !valid.has(at))
  if (removed && !window.confirm('改变半径会移除边界外的草稿内容。继续？')) return
  next.radius = value
  for (const at of cells(board.value.radius).map(key)) if (!valid.has(at)) delete next.pieces[at]
  next.blocked = next.blocked.filter(at => valid.has(at))
  edit(next)
  if (!valid.has(key(selected.value))) selected.value = [0, 0]
}
function select(at: Coord) {
  selected.value = at
  trial.value = null
  message.value = ''
  const id = key(at)
  if (mode.value === '试排') {
    if (board.value.pieces[id] || board.value.blocked.includes(id)) { message.value = '请选择可用空格'; return }
    const used = Object.values(board.value.pieces)
    trial.value = resource.value === 'H' ? 'H01' : tiles.find(tile => tile[0] === resource.value && !used.includes(tile)) ?? null
    if (!trial.value) message.value = '该类地形实例已用完'
  }
  if (mode.value === '移除组件' && board.value.pieces[id]) {
    const next = snapshot(board.value)
    delete next.pieces[id]
    edit(next)
  }
}
function applyTrial() {
  if (!trial.value) return
  const next = snapshot(board.value)
  next.pieces[key(selected.value)] = trial.value
  edit(next)
}
function save() {
  if (!project) return
  studio.saveVersion(project.id, draft.value)
  draft.value = snapshot(project.draft)
  trial.value = null
  message.value = check.value.valid ? '棋盘已保存' : '草稿已保存，地图校验未通过'
}
function start() {
  if (!project || dirty.value || !check.value.valid || trial.value) return
  const version = project.versions.at(-1)
  if (!version) return
  try { void router.push('/tests/' + studio.start(version)) }
  catch (error) { message.value = String(error) }
}
let drag: { x: number; y: number; initial: Coord } | undefined
function begin(event: PointerEvent) {
  if (mode.value !== '平移') return
  drag = { x: event.clientX, y: event.clientY, initial: offset.value }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function pan(event: PointerEvent) {
  if (drag) offset.value = [drag.initial[0] + event.clientX - drag.x, drag.initial[1] + event.clientY - drag.y]
}
</script>

<template>
  <template v-if="project">
    <Workspace active="board" :version="draft" :name="project.id === 'PF-001' ? undefined : project.name" :status="dirty ? '草稿未保存' : undefined">
      <button class="icon-button" aria-label="撤销" :disabled="!past.length" @click="step(true)"><Icon name="undo" /></button>
      <button class="icon-button" aria-label="重做" :disabled="!future.length" @click="step(false)"><Icon name="redo" /></button>
      <button @click="save">保存棋盘</button>
      <button class="primary create-test" :disabled="dirty || !check.valid || !!trial" @click="start">创建试玩快照 <Icon name="right-light" /></button>
    </Workspace>
    <main class="editor-layout">
      <section class="editor-canvas pane" :class="{ dotted: grid }">
        <div class="intro"><small>B001 / WORLD BUILDER</small><h1>BUILD A WORLD.</h1><h2>地图与棋盘编辑器</h2></div>
        <span class="board-label">B001 / 初始布局</span>
        <div class="canvas-tools">
          <button v-for="[label, icon] in [['选择','select'], ['试排','plus'], ['移除组件','minus'], ['平移','pan']]" :key="label"
            :class="{ amber: mode === label }" @click="mode = label; trial = null"><Icon :name="icon" /> {{ label === '试排' ? '添加组件' : label }}</button>
          <span><Icon name="grid" /> 网格 <button class="toggle" :aria-pressed="grid" @click="grid = !grid">{{ grid ? '开启' : '关闭' }}</button></span>
          <span>坐标 <button class="toggle" :aria-pressed="coords" @click="coords = !coords">{{ coords ? '开启' : '关闭' }}</button></span>
          <small>AXIAL q,r</small>
        </div>
        <section class="tile-tray pane">
          <small>ASSETS / 04 TYPES</small><h2>地块资源</h2><p class="muted">组件定义 · 非试玩库存</p>
          <button v-for="type in resources" :key="type" class="resource" :class="{ amber: mode === '试排' && resource === type }"
            @click="resource = type; mode = '试排'; select(selected)">
            <img :src="tileImage[type]" alt=""><span><strong>{{ tileName[type] }}</strong><small>{{ type === 'H' ? 'H01' : type + '01–' + type + '08' }}</small></span><b>{{ type === 'H' ? '×1' : '×8' }}</b>
          </button>
        </section>
        <div class="editor-board" @pointerdown="begin" @pointermove="pan" @pointerup="drag = undefined" @pointercancel="drag = undefined">
          <HexBoard :board="board" :selected="selected" :coords="coords" :ghost="trial" :zoom="zoom" :offset="offset" @select="select" />
          <div class="cell-note"><small>({{ key(selected) }}) / {{ selectedPiece ?? 'EMPTY' }}</small><strong>{{ trial ? '组件试排' : selectedPiece ? '初始组件' : '选中空格' }}</strong></div>
        </div>
        <div class="zoom-tools"><button aria-label="缩小" @click="zoom = Math.max(.5, zoom - .1)"><Icon name="minus" /></button><b>{{ Math.round(zoom * 100) }}%</b>
          <button aria-label="放大" @click="zoom = Math.min(1.7, zoom + .1)"><Icon name="plus" /></button><button @click="zoom = 1; offset = [0,0]"><Icon name="reset" /> 重置视图</button><small>q,r</small></div>
        <div class="canvas-meta"><small>{{ check.total }} CELLS / {{ count }} OCCUPIED / {{ check.empty }} EMPTY</small><p class="muted">初始布局 · 不含试玩落子</p></div>
      </section>
      <aside class="inspector pane">
        <small>INSPECTOR / B001</small><h2>棋盘属性</h2><hr><small>01 / SPACE</small>
        <p>棋盘半径</p><div class="segments"><button v-for="size in ([1,2,3] as const)" :key="size" :class="{ amber: board.radius === size }" @click="radius(size)">{{ size }}</button></div>
        <div class="stats"><div v-for="[value, label] in [[check.total,'总格数'],[count,'初始占用'],[check.empty,'可用空间']]" :key="label"><b>{{ String(value).padStart(2,'0') }}</b><small>{{ label }}</small></div></div>
        <hr><p class="split">人数 / 轮次 <code>2–3 / 06</code></p><strong>选中格</strong>
        <div class="selection-info"><small>q: {{ selected[0] }} / r: {{ selected[1] }}</small><strong>{{ selectedPiece ?? '空格 · 可放置' }}</strong>
          <button v-if="trial" @click="applyTrial">应用到新草稿</button>
        </div>
        <hr><small>02 / MAP CHECK</small><h2>{{ check.valid ? '地图校验通过' : '地图校验未通过' }}</h2>
        <div class="validation"><p> {{ check.capacity ? '✓' : '×' }}　容量满足 3 人 × 6 轮 <small>{{ check.empty }}/18</small></p>
          <p>{{ check.port ? '✓' : '×' }}　起始港口恰好一个 <small>{{ check.port ? '1/1' : 'FAIL' }}</small></p>
          <p>{{ check.connected ? '✓' : '×' }}　可用格连通 <small>{{ check.connected ? 'PASS' : 'FAIL' }}</small></p>
          <p v-if="!check.components">组件编号重复或位置无效</p></div>
        <p class="muted">基础校验不代表游戏平衡。</p><button class="primary full" @click="save">保存棋盘 <Icon name="right-light" /></button>
        <small role="status">{{ message || '运行中的 TEST-004 保持独立。' }}</small>
      </aside>
    </main>
    <footer>{{ project.id }} / {{ draft.label }}　·　{{ dirty ? 'DRAFT EDITED' : 'DRAFT SAVED' }}　·　2–3 PLAYERS <span>初始空间与测试快照隔离</span></footer>
  </template>
  <main v-else class="missing">未找到项目。 <RouterLink to="/projects">返回项目库</RouterLink></main>
</template>
