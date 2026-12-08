<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import HexBoard from '../components/HexBoard.vue'
import Brand from '../components/Brand.vue'
import Icon from '../components/Icon.vue'
import GoalCard from '../components/GoalCard.vue'
import { ownerImage, tileImage, tileName } from '../assets'
import { snapshot, useStudio } from '../store'
import { confirm, endEarly, legalCells, players, preview, turn, undo } from '../domain/game'
import type { Terrain, Tile } from '../domain/game'
import { cells, key } from '../domain/hex'
import type { Coord } from '../domain/hex'

const studio = useStudio()
const id = String(useRoute().params.testId)
const session = computed(() => studio.data.sessions[id])
const game = computed(() => session.value?.game)
const current = computed(() => game.value ? turn(game.value) : { player:'A' as const, round:1 })
const lastMove = computed(() => game.value?.moves.at(-1))
const awaitingHandoff = computed(() => session.value?.handoffPending === true && game.value?.status === 'active')
const visiblePlayer = computed(() => awaitingHandoff.value ? lastMove.value?.player ?? current.value.player : current.value.player)
const isDemoStart = id === 'TEST-004' && game.value?.moves.length === 4 && game.value.status === 'active'
const card = ref<Tile | null>(isDemoStart ? 'F02' : null)
const at = ref<Coord | null>(isDemoStart ? [-1, 1] : null)
const observing = ref(false)
const zoom = ref(1)
const note = ref(id === 'TEST-004' ? '观察前几轮是否容易形成同类地形组合。' : '')
const status = ref('')
const dialog = ref<'end' | 'rules' | null>(null)
const allowed = computed(() => game.value && !awaitingHandoff.value ? legalCells(game.value) : [])
const points = computed(() => game.value && card.value && at.value && !awaitingHandoff.value ? preview(game.value, card.value, at.value) : null)
const activePlayers = computed(() => players.slice(0, game.value?.version.playerCount ?? 2))
const count = computed(() => Object.keys(game.value?.board.pieces ?? {}).length)
const total = computed(() => cells(game.value?.board.radius ?? 2).length)
const handCount = computed(() => Object.values(game.value?.hands ?? {}).flat().length)
const terrain = ['F','C','M'] as const
const padded = (n: number) => String(n).padStart(2, '0')
function select(target: Coord) {
  if (!allowed.value.some(option => key(option) === key(target))) { status.value = '请选择与已占格相邻的空格'; return }
  at.value = target
  status.value = ''
}
function commit() {
  if (points.value === null || !at.value || !card.value) return
  const next = confirm(snapshot(session.value), card.value, at.value)
  studio.data.sessions[id] = { ...next, handoffPending: next.game.status === 'active' }
  at.value = null
  card.value = null
  status.value = ''
}
function handoff() {
  session.value.handoffPending = false
  at.value = null
  card.value = null
  status.value = ''
}
function revert() {
  studio.data.sessions[id] = undo(snapshot(session.value))
  at.value = null
  card.value = null
  status.value = '已恢复上一步之前的状态'
}
function finish() {
  if (!game.value || game.value.status !== 'active') return
  studio.data.sessions[id] = { ...snapshot(session.value), game: endEarly(snapshot(game.value)) }
  dialog.value = null
  at.value = null
  card.value = null
}
function record() {
  if (!note.value.trim() || !game.value) return
  studio.data.issues.push({ text: note.value.trim(), testId: id, version: game.value.version.label,
    round: current.value.round, move: game.value.moves.length })
  note.value = ''
  status.value = '已记录测试问题'
}
const label = (tile: Tile) => tileName[tile[0] as Terrain]
</script>

<template>
  <div v-if="game" class="play-page">
    <header class="workspace-header"><Brand /><strong class="project-name">ISLET.</strong>
      <small>{{ id }} / {{ game.version.label }}</small><span class="session-status">{{ game.status === 'active' ? '●　测试进行中 · 本地模拟' : game.status === 'early' ? '提前结束' : '正常完赛' }}</span>
      <div class="header-actions"><button @click="dialog = 'rules'"><Icon name="book-light" /> 规则</button><button :disabled="!session.history.length || game.status === 'early'" @click="revert"><Icon name="undo-light" /> 撤销</button>
        <button v-if="game.status === 'active'" class="light" @click="dialog = 'end'">结束本次测试 <Icon name="right" /></button>
        <RouterLink v-else class="button light" :to="'/projects/' + game.version.projectId + '/analysis'">查看测试记录</RouterLink></div>
    </header>
    <div class="session-strip pane"><small>{{ game.version.projectId }} / SNAPSHOT B001</small><strong>第 {{ current.round }} 轮 · 玩家 {{ current.player }}{{ game.status === 'active' ? ' 行动前' : '' }}</strong>
      <small>{{ id === 'TEST-004' ? '08:24 / SIMULATED' : 'LOCAL PLAYTEST' }}</small>
      <button :aria-pressed="observing" @click="observing = !observing"><Icon name="eye-light" /> 观察模式：{{ observing ? '开' : '关' }}</button><small>{{ game.version.playerCount }} PLAYERS</small></div>
    <main class="play-layout">
      <section class="play-table pane">
        <aside class="player-station pane">
          <div class="round"><small>ROUND / 06</small><div><b>{{ padded(current.round) }}</b> / 06</div><strong>玩家 {{ current.player }} 行动</strong></div>
          <div v-for="player in activePlayers" :key="player" class="score pane">
            <div><span class="owner-token"><img :src="ownerImage[player]" alt=""><b>{{ player }}</b></span><span><strong>玩家 {{ player }}</strong><small>已放置 {{ game.moves.filter(move => move.player === player).length }} 枚</small></span><b>{{ padded(game.scores[player]) }}</b></div>
            <p class="split">{{ player === current.player ? '当前玩家' : '等待行动' }} <small>{{ game.hands[player].length }} HAND</small></p>
          </div>
          <div v-for="player in activePlayers.filter(p => p !== visiblePlayer)" :key="player" class="hidden-hand pane">
            <img v-for="tile in game.hands[player]" :key="tile" :src="observing ? tileImage[tile[0] as Terrain] : tileImage.back" :alt="observing ? tile : '未知地形'">
            <span><strong>{{ player }} 手牌</strong><small>{{ padded(game.hands[player].length) }} / {{ observing ? 'VISIBLE' : 'HIDDEN' }}</small></span>
          </div>
          <div class="supply"><small>SUPPLY / 未抽地形</small><div><b>{{ game.supply.length }}</b><span v-for="type in terrain" :key="type"><img :src="tileImage[type]" :alt="tileName[type]"><small>{{ padded(game.supply.filter(tile => tile[0] === type).length) }}</small></span></div></div>
          <div class="goal pane"><GoalCard />
            <div><strong>公共目标</strong><p>终局计分</p><p>{{ game.goals[current.player] ? '已达成' : '未达成' }}</p><p>各2枚</p><b>+3 分</b></div>
          </div>
        </aside>
        <section class="shared-board">
          <div class="split"><div><small>SHARED BOARD / B001</small><h1>THE PLAYTABLE.</h1></div><small>{{ total }} CELLS · {{ padded(count) }} OCCUPIED · {{ total - count }} EMPTY<br>锁定棋盘 · 仅放置地形</small></div>
          <HexBoard :board="game.board" dark :selected="at" :legal="allowed" :ghost="points === null ? null : card" :points="points" :moves="game.moves" :zoom="zoom" @select="select" />
          <div v-if="awaitingHandoff && lastMove" class="target-note pane"><small>LAST / ({{ key(lastMove.at) }})</small><strong>{{ lastMove.tile }} 放置 +{{ lastMove.points }}</strong><small>已落子 · 等待本地交接</small></div>
          <div v-else class="target-note pane"><small>TARGET / {{ at ? '(' + key(at) + ')' : '—' }}</small><strong>{{ at ? '合法空格' : '选择空格' }}</strong><small>{{ at ? '尚未落子' : '需与已占格相邻' }}</small></div>
          <div class="play-zoom"><button aria-label="缩小" @click="zoom = Math.max(.6, zoom - .1)">−</button>{{ Math.round(zoom * 100) }}%<button aria-label="放大" @click="zoom = Math.min(1.4, zoom + .1)">＋</button></div>
        </section>
        <section class="action-dock pane">
          <template v-if="game.status === 'active'">
            <div><small>PLAYER {{ visiblePlayer }} / HAND {{ padded(game.hands[visiblePlayer].length) }}</small><div class="hand">
              <button v-for="tile in game.hands[visiblePlayer]" :key="tile" :class="{ chosen: card === tile }" :aria-pressed="card === tile" :disabled="awaitingHandoff" @click="card = tile">
                <img :src="tileImage[tile[0] as Terrain]" alt=""><small>{{ tile }}</small><strong>{{ label(tile) }}</strong>
              </button>
            </div></div>
            <div class="points pane"><small>{{ awaitingHandoff ? 'ACTUAL / 已计入' : 'PREVIEW / 预计得分' }}</small><b>{{ awaitingHandoff ? '+' + lastMove?.points : points === null ? '—' : '+' + points }}</b><small>{{ awaitingHandoff ? '已确认落子' : '未计入实际比分' }}</small></div>
            <div class="commit"><button v-if="awaitingHandoff" class="light full" @click="handoff">切换至玩家 {{ current.player }} <Icon name="check" /></button>
              <button v-else class="amber full" :disabled="points === null" @click="commit">确认放置 <Icon name="check" /></button><p>{{ awaitingHandoff ? '本地交接后显示当前玩家手牌。' : '确认后补牌、更新轮序。' }}</p>
              <small>{{ activePlayers.map(player => player + ' ' + padded(game!.scores[player])).join(' / ') }}</small></div>
          </template>
          <div v-else><h2>{{ game.status === 'complete' ? '正常完赛' : '提前结束' }}</h2>
            <p v-if="game.winners.length">{{ game.winners.length === 1 ? '获胜' : '并列' }}：{{ game.winners.join(' / ') }}</p>
            <p v-else>已保存当前状态。提前结束不结算 G01。</p></div>
        </section>
      </section>
      <aside class="journal pane"><small>{{ id }} / OBSERVATION</small><h1>FIELD NOTES.</h1><h2>测试观察</h2><hr>
        <h3 class="split">操作日志 <small>{{ padded(game.moves.length) }} MOVES</small></h3>
        <div class="moves"><div v-for="(move, i) in [...game.moves].reverse()" :key="i">
          <small>R{{ padded(move.round) }} / {{ move.player }}</small><div class="split"><strong>{{ label(move.tile) }} {{ move.tile }}</strong><small>({{ key(move.at) }})</small><b>+{{ move.points }}</b></div>
        </div></div>
        <small>01 / DESIGNER NOTE</small><textarea v-model="note" aria-label="设计师备注" placeholder="记录本次试玩的问题"></textarea>
        <button class="primary full" :disabled="!note.trim()" @click="record">记录测试问题</button><p class="muted" role="status">{{ status }}</p>
        <hr><strong>快照独立于编辑母版</strong><p class="muted">试玩记录不自动修改规则或棋盘。</p>
      </aside>
    </main>
    <footer>ISLET / {{ game.version.label }} / {{ id }} / SIMULATION ONLY <span>24 枚地形 = {{ count - 1 }} 已放 + {{ handCount }} 手牌 + {{ game.supply.length }} 未抽</span></footer>
    <div v-if="dialog" class="modal-layer" @click.self="dialog = null">
      <section class="modal pane" role="dialog" aria-modal="true" :aria-label="dialog === 'end' ? '提前结束' : '规则'">
        <template v-if="dialog === 'end'"><small>{{ id }} / {{ game.version.label }} / EARLY END</small><h1>END TEST?</h1>
          <h2>提前结束本次测试？</h2><p>当前第 {{ current.round }} 轮尚未完成。保存当前快照与日志，暂不结算公共目标或胜者。</p>
          <hr><small>STATUS / 提前结束 · 非正常完赛</small>
          <div class="modal-actions"><button @click="dialog = null">继续试玩</button><button class="primary" @click="finish">保存并提前结束 <Icon name="right-light" /></button></div>
        </template>
        <template v-else><h2>规则速查</h2><p>选择手牌中一枚地形，放入与已占格边相邻的空格。每个相邻同类 +1 分，港口不计分。</p><p>前五轮落子后补一枚。第六轮正常完赛时，自己放置三类各至少两枚获 G01 +3 分。</p><button @click="dialog = null">关闭</button></template>
      </section>
    </div>
  </div>
  <main v-else class="missing">未找到该试玩。 <RouterLink to="/projects">返回项目库</RouterLink></main>
</template>
