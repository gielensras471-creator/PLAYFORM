<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRoute } from 'vue-router'
import Workspace from '../components/Workspace.vue'
import Brand from '../components/Brand.vue'
import Icon from '../components/Icon.vue'
import GoalCard from '../components/GoalCard.vue'
import coverForest from '../../assets/source/9-5294-0.svg'
import coverCoast from '../../assets/source/9-5294-1.svg'
import coverMeadow from '../../assets/source/9-5294-2.svg'
import HexBoard from '../components/HexBoard.vue'
import { ownerImage, tileImage, tileName } from '../assets'
import { useStudio, snapshot } from '../store'
import { terrain, tiles, turn } from '../domain/game'
import type { Terrain } from '../domain/game'
import { cells, key } from '../domain/hex'

const props = defineProps<{ page: string }>()
const studio = useStudio()
const project = studio.project(useRoute().params.id)
const path = '/projects/' + (project?.id ?? 'PF-001')
const search = ref('')
const filter = ref('全部')
const newName = ref('')
const newDialog = ref(false)
const notice = ref('')
const projects = computed(() => studio.data.projects.filter(item =>
  (item.name + item.id).toLowerCase().includes(search.value.toLowerCase()) &&
  (filter.value === '全部' || (filter.value === '进行中') === (item.id === 'PF-001'))))
function create() {
  if (!newName.value.trim()) return
  studio.addProject(newName.value.trim())
  newName.value = ''
  newDialog.value = false
  search.value = ''
  filter.value = '草稿'
}
const quick = ref(false)
const editingRules = ref(false)
const rules = ref(project?.draft.rulesNote ?? '')
const people = ref(project?.draft.playerCount ?? 2)
const chapters = ['游戏目标','组件','准备','行动','计分','结算']
function jumpToChapter(index: number) {
  quick.value = false
  void nextTick(() => document.getElementById('chapter-' + index)?.scrollIntoView({ block:'nearest' }))
}
const rulesContent = [
  '通过拼接地形获得邻接分数，6 轮后结算。分数最高者胜，相同分数并列。',
  '24 枚地形（森林、海岸、草甸各 8），另有港口 H01、公共目标 G01 和玩家标记。',
  'H01 放在中央 (0,0)。每位玩家抽取 2 枚地形。',
  '固定 6 轮，依 A / B / C 顺序。选择手中一枚地形，放到与任一已占格边相邻的空格。前五轮放置后补一枚。',
  '每个相邻同类地形 +1，不区分所有权。港口不计同类。第 6 轮不补牌，剩余手牌不计分。',
  '第 6 轮末正常结算。自己三类各至少 2 枚，G01 +3，一人最多一次。提前结束不确定胜者。',
]
const ruleSections = [
  { title:'游戏目标', chapters:[0] },
  { title:'组件与准备', chapters:[1,2] },
  { title:'回合与行动', chapters:[3] },
  { title:'得分与结算', chapters:[4,5] },
]
function saveRules() {
  if (!project) return
  project.draft = { ...project.draft, rulesNote: rules.value, playerCount: people.value }
  editingRules.value = false
  notice.value = '规则备注与人数设定已保存到草稿'
}
const kind = ref<'F'|'C'|'M'|'H'|'G'|'A'>('F')
const instance = ref(0)
const back = ref(false)
const groups = ['F','C','M','H','G','A'] as const
const groupNames = { ...tileName, G: '公共目标', A: '所有权标记' }
const groupColors = { F:'#82a67a', C:'#769bc6', M:'#e7b849', H:'#f4f1e7', G:'#f4f1e7', A:'#df795c' }
const part = computed(() => back.value ? tileImage.back : kind.value === 'G' ? '' : kind.value === 'A' ? ownerImage.A : tileImage[kind.value])
const groupCount = computed(() => terrain.includes(kind.value as Terrain) ? 8 : kind.value === 'A' ? 18 : 1)
const groupRange = computed(() => groupCount.value === 8 ? kind.value + '01–' + kind.value + '08' : kind.value === 'A' ? 'PA / PB / PC' : kind.value + '01')
const componentIds = computed(() => {
  const normal = kind.value === 'A' ? ['PA','PB','PC'] : Array.from({ length:groupCount.value }, (_, i) => kind.value + '0' + (i + 1))
  return [...normal, ...(project?.draft.components?.[kind.value]?.extraIds ?? [])]
})
const layers = ref([true,true,true,true])
const componentNotes = ref(project?.draft.components?.F?.note ?? '')
const editQuantity = ref(project?.draft.components?.F?.count ?? 8)
const editSize = ref(project?.draft.components?.F?.width ?? 40)
function pick(type: typeof kind.value) {
  kind.value = type
  instance.value = 0
  back.value = false
  const spec = project?.draft.components?.[type]
  editQuantity.value = spec?.count ?? groupCount.value
  editSize.value = spec?.width ?? (type === 'G' ? 63 : type === 'A' ? 12 : 40)
  componentNotes.value = spec?.note ?? ''
  layers.value = [true,true,true,true]
}
function saveComponent() {
  if (!project) return
  const count = editQuantity.value
  const width = editSize.value
  if (!Number.isInteger(count) || count < 1 || count > 30 || !Number.isFinite(width) || width < 1 || width > 300) {
    notice.value = '请输入有效数量（1–30）和尺寸（1–300 mm）'
    return
  }
  const extraIds = project.draft.components?.[kind.value]?.extraIds
  project.draft.components = { ...project.draft.components, [kind.value]: { count, width, note: componentNotes.value, extraIds } }
  notice.value = count === groupCount.value ? '母版参数已存入草稿' : '母版参数已存入草稿。数量偏离标准规则，无法创建试玩。'
}
function duplicateComponent() {
  if (!project || editQuantity.value >= 30 || editSize.value < 1 || editSize.value > 300) return
  const originals = project.draft.components?.[kind.value]?.extraIds ?? []
  const nextId = kind.value + '-D' + String(originals.length + 1).padStart(2,'0')
  editQuantity.value = Math.max(groupCount.value, editQuantity.value) + 1
  project.draft.components = { ...project.draft.components, [kind.value]: {
    count: editQuantity.value, width: editSize.value, note: componentNotes.value, extraIds:[...originals,nextId],
  } }
  instance.value = componentIds.value.length - 1
  notice.value = '已在草稿复制 ' + nextId + '。请恢复标准数量后再创建试玩。'
}
const historical = [
  { id:'TEST-003', version:'V0.3', people:2, seconds:1360, title:'邻接得分预览与记录' },
  { id:'TEST-002', version:'V0.2', people:3, seconds:1770, title:'回合提示与棋盘空间' },
  { id:'TEST-001', version:'V0.2', people:2, seconds:1450, title:'地形识别与规则理解' },
]
const records = computed(() => [
  ...Object.entries(studio.data.sessions).filter(([,item]) => item.game.version.projectId === project?.id).reverse().map(([id,item]) => ({
    id, version:item.game.version.label, people:item.game.version.playerCount, seconds:id === 'TEST-004' ? 504 : null,
    title:id === 'TEST-004' ? '当前回合的交互验证' : '本地试玩',
    state:item.game.status === 'active' ? '进行中' : item.game.status === 'early' ? '提前结束' : '已结束',
    game:item.game,
  })),
  ...(project?.id === 'PF-001' ? historical.map(item => ({ ...item, state:'已结束', game:null })) : []),
])
const versionFilter = ref('')
const stateFilter = ref('')
const peopleFilter = ref('')
const activeTest = ref('TEST-004')
const filtered = computed(() => records.value.filter(item => (!versionFilter.value || item.version === versionFilter.value) &&
  (!stateFilter.value || item.state === stateFilter.value) && (!peopleFilter.value || String(item.people) === peopleFilter.value)))
const record = computed(() => filtered.value.find(item => item.id === activeTest.value) ?? filtered.value[0])
const finished = computed(() => records.value.filter(item => item.state === '已结束'))
const timed = computed(() => finished.value.filter(item => item.seconds !== null))
const formatTime = (s: number | null) => s == null ? '未记录' : String(Math.floor(s / 60)).padStart(2,'0') + ':' + String(s % 60).padStart(2,'0')
const average = computed(() => formatTime(timed.value.length ? Math.round(timed.value.reduce((sum, item) => sum + (item.seconds ?? 0), 0) / timed.value.length) : null))
const issueNames = ['邻接得分是否易懂','三人棋盘容量','回合切换识别','目标卡持续展示']
const scoreSeries = computed(() => {
  const moves = record.value?.game?.moves ?? []
  const scores = { A:0, B:0, C:0 }
  const values = moves.map(move => ({ ...move, value:(scores[move.player] += move.points) }))
  const max = Math.max(1, ...values.map(value => value.value))
  return values.map((item, index) => ({ ...item, x: 54 + 430 * index / Math.max(values.length - 1, 1), y: 126 - item.value / max * 94 }))
})
function nextDraft() {
  if (!project) return
  const saved = project.versions.at(-1)
  if (!saved) { notice.value = '请先保存一个版本'; return }
  const number = Number(saved.label.split('.')[1]) + 1
  if (project.draft.label !== saved.label) { notice.value = '下一版本草稿已存在'; return }
  project.draft = snapshot({ ...project.draft, label: 'V0.' + number })
  notice.value = '已创建 ' + project.draft.label + ' 草稿'
}
const exportVersion = ref(project?.versions.at(-1)?.label ?? '')
const version = computed(() => project?.versions.find(item => item.label === exportVersion.value))
const sheet = ref(0)
const paper = ref('A4')
const direction = ref('纵向')
const scale = ref('100%')
const cuts = ref(true)
const format = ref('PDF 家庭打印')
const manifest = [['棋盘','B001','01'], ['地形','F / C / M','24'], ['中央港口','H01','01'], ['公共目标卡','G01','01'], ['所有权标记','PA / PB / PC','18'], ['游戏规则书','RULEBOOK','01']]
const chosen = ref(manifest.map(([name]) => name))
const printTiles = computed(() => [...tiles].sort((a,b) => terrain.indexOf(a[0] as Terrain) - terrain.indexOf(b[0] as Terrain) || a.localeCompare(b)).slice(sheet.value * 12, sheet.value * 12 + 12))
</script>

<template>
  <template v-if="props.page === 'projects'">
    <header class="workspace-header"><Brand /><b>我的工作室</b><small>PRIVATE WORKSPACE</small>
      <div class="header-actions"><button class="primary create-test" @click="newDialog = true">新建项目 <Icon name="right-light" /></button></div>
    </header>
    <main class="library">
      <section class="library-title"><div><small>01 / MY GAMES</small><h1>MAKE A WORLD.</h1><div class="library-subtitle"><h2>我的游戏</h2><p>从一个想法，到一整个世界。</p></div></div>
        <div class="filters"><input v-model="search" placeholder="搜索游戏项目" aria-label="搜索游戏项目"><button v-for="item in ['全部','进行中','草稿']" :key="item" :class="{ primary: filter === item }" @click="filter = item">{{ item }}</button></div>
      </section>
      <div class="library-grid">
        <section>
          <article v-for="item in projects" :key="item.id" class="project-card pane">
            <div v-if="item.id === 'PF-001'" class="cover"><small>PF-001 / GAME OF CONNECTION</small><h1>ISLET.</h1><h2>群岛</h2><small>A GAME OF CONNECTION</small>
              <div class="cover-tiles"><img :src="coverForest" alt=""><img :src="coverCoast" alt=""><img :src="coverMeadow" alt=""></div><small class="cover-band">2–3 PLAYERS　 /　20–30 MIN TARGET</small>
            </div>
            <div v-else class="cover draft-cover"><small>{{ item.id }} / DRAFT</small><h1>{{ item.name }}</h1></div>
            <div class="project-detail"><small>{{ item.id === 'PF-001' ? 'ACTIVE PROJECT' : 'DRAFT PROJECT' }} / {{ item.draft.label }}</small><h2>{{ item.name }}</h2>
              <p>{{ item.id === 'PF-001' ? '地块拼接 / 轻策略' : '尚未试玩' }}</p><p class="tag">{{ item.id === 'PF-001' ? '原型测试中' : '草稿' }}</p>
              <div class="stats"><div><b>{{ cells(item.draft.board.radius).length }}</b><small>棋盘格</small></div><div><b>06</b><small>游戏轮次</small></div><div><b>24</b><small>地形枚数</small></div></div>
              <small>CONTINUE / 继续创作</small><RouterLink class="button primary full" :to="'/projects/' + item.id + '/board'">编辑棋盘 <span>→</span></RouterLink>
              <RouterLink class="button full" :to="'/projects/' + item.id + '/rules'">打开规则 <span>→</span></RouterLink>
              <RouterLink v-if="item.id === 'PF-001'" class="button amber full" to="/tests/TEST-004">继续 TEST-004 <span>✓</span></RouterLink>
            </div>
          </article>
          <p v-if="!projects.length">没有匹配的游戏项目。</p>
        </section>
        <aside class="pane recent"><small>RECENT / 最近试玩</small><h1>PLAY.LEARN.</h1><p>从试玩回到设计。</p>
          <RouterLink class="recent-row" to="/tests/TEST-004"><small>TEST-004 / V0.3</small><strong>{{ studio.data.sessions['TEST-004'].game.status === 'active' ? '进行中' : '已结束' }} <span>08:24　　→</span></strong></RouterLink>
          <RouterLink class="recent-row" to="/projects/PF-001/analysis"><small>TEST-003 / V0.3</small><strong>已结束 <span>22:40　　→</span></strong></RouterLink>
          <p class="muted">时长均为模拟演示数据。</p>
          <button class="next-idea pane" @click="newDialog = true"><span>＋</span><h1>NEXT IDEA.</h1><p>建立一个新的游戏草稿</p></button>
        </aside>
      </div>
      <footer>MY STUDIO / {{ studio.data.projects.length }} PROJECTS</footer>
    </main>
    <div v-if="newDialog" class="modal-layer" @click.self="newDialog = false">
      <form class="modal pane" role="dialog" aria-modal="true" aria-label="新建游戏草稿" @submit.prevent="create">
        <small>NEW PROJECT / DRAFT</small><h1>MAKE SOMETHING.</h1><h2>新建游戏草稿</h2>
        <label for="project-name">项目名称（必填）</label><input id="project-name" v-model="newName" aria-label="项目名称" placeholder="输入游戏名称" required maxlength="60">
        <p class="muted">新建独立草稿，使用标准棋盘模板。试玩记录从空白开始。</p>
        <div class="modal-actions"><button type="button" @click="newDialog = false">取消</button><button class="primary" type="submit" :disabled="!newName.trim()">创建草稿 <Icon name="right-light" /></button></div>
      </form>
    </div>
  </template>

  <template v-else-if="project">
    <Workspace :active="page" :version="project.draft" :name="project.id === 'PF-001' ? undefined : project.name">
      <button v-if="page === 'rules'" @click="saveRules">保存草稿</button>
      <RouterLink v-else class="button" :to="path + '/board'">打开棋盘</RouterLink>
      <RouterLink class="button primary create-test" :to="path + '/board'">创建试玩快照 <span>→</span></RouterLink>
    </Workspace>
    <main v-if="page === 'rules'" class="studio-grid rules-grid">
      <aside class="pane"><small>RULEBOOK / {{ project.draft.label }}</small><h1>RULES.</h1><h3>规则书目录</h3>
        <button v-for="(chapter, index) in chapters" :key="chapter" class="rule-chapter" @click="jumpToChapter(index)"><small>0{{ index + 1 }}</small>{{ chapter }}</button>
        <hr><h4>文档视图</h4><button class="full" :class="{ primary: !quick }" @click="quick = false">完整规则</button><button class="full" :class="{ primary: quick }" @click="quick = true">快速入门</button>
        <RouterLink class="button full" :to="path + '/export'">规则导出</RouterLink>
      </aside>
      <article class="pane white rulebook"><small>ISLET / A GAME OF CONNECTION</small><h1>HOW TO PLAY.</h1><h2>群岛游戏规则</h2><small>{{ project.draft.label }} / 2–3 PLAYERS / 6 ROUNDS</small><hr>
        <section v-for="(section,index) in ruleSections" v-show="!quick || index > 0" :key="section.title" class="rule-section"><small>0{{ index + 1 }}</small><div><h3>{{ section.title }}</h3><p><span v-for="chapter in section.chapters" :id="'chapter-' + chapter" :key="chapter">{{ rulesContent[chapter] }} </span></p></div></section>
        <div class="rule-note canvas"><span>第 6 轮最后一名玩家完成放置后正常结算。提前结束不确定胜者。</span><button @click="editingRules = !editingRules">设计备注</button></div>
        <textarea v-if="editingRules" v-model="rules" aria-label="规则设计备注"></textarea><p v-else-if="rules">{{ rules }}</p>
      </article>
      <aside class="pane"><small>SETTINGS / GAME PARAMETERS</small><h2>游戏设定</h2><hr>
        <div class="detail"><span>游戏人数</span><select v-model.number="people" aria-label="游戏人数"><option :value="2">2 人</option><option :value="3">3 人</option></select></div>
        <p v-for="[name,value] in [['固定轮次','6 轮'],['初始手牌','2 枚 / 人'],['棋盘','19 格'],['目标时长','20–30 分钟']]" :key="name" class="detail"><span>{{ name }}</span><b>{{ value }}</b></p>
        <p class="muted">人数变更后须重新检查容量。</p><hr><small>SCORING / ADJACENCY</small><h3>邻接得分示例</h3>
        <div class="adjacency pane"><img :src="tileImage.F" alt="F01"><img :src="tileImage.H" alt="H01"><img :src="tileImage.F" alt="F02"><b>+1</b></div><p>F02 邻接 F01 同类 +1；H01 不计分。</p>
        <button class="primary full" @click="saveRules">保存规则</button><p role="status">{{ notice }}</p>
      </aside>
    </main>

    <main v-else-if="page === 'components'" class="studio-grid component-grid">
      <aside class="pane"><small>ASSET LIBRARY / 06 GROUPS</small><h2>组件目录</h2>
        <button v-for="type in groups" :key="type" class="resource" :class="{ chosen: type === kind }" @click="pick(type)"><img v-if="type !== 'G'" :src="type === 'A' ? ownerImage.A : tileImage[type]" alt=""><span v-else class="goal-thumb" aria-hidden="true"><GoalCard /></span><span><strong>{{ groupNames[type] }}</strong><small>{{ type === 'A' ? 'PA / PB / PC' : type + '01' }}</small></span><b>{{ type === 'A' ? '18' : terrain.includes(type as Terrain) ? '08' : '01' }}</b></button>
        <hr><small>COMPONENT DEFINITIONS</small><h1>24 + 1</h1><p>地形 24 / 港口 1</p><p class="muted">目标卡 1 / 玩家标记 18</p>
      </aside>
      <article class="pane canvas"><small>{{ groupRange }} / MASTER TEMPLATE</small><h1 class="large">PIECES OF<br>A WORLD.</h1><h2>{{ groupNames[kind] }} · 母版</h2>
        <div class="sample-grid"><div class="pane sample" :style="{ background: layers[0] ? groupColors[kind] : 'var(--paper)' }"><small>{{ back ? '02 / BACK' : '01 / FRONT' }} / {{ groupRange }}</small><img v-if="part && layers[1]" :src="part" :alt="groupNames[kind]"><GoalCard v-else-if="kind === 'G' && layers[1]" /><small>{{ editSize }} mm / 设计目标</small></div>
          <div><button class="back-sample pane" :aria-pressed="back" @click="back = !back"><small>02 / COMMON BACK</small><img :src="tileImage.back" alt=""><strong>{{ back ? '返回正面' : '统一背面' }}</strong></button>
            <div class="pane palette"><small>03 / COLOR &amp; EMBLEM</small><div><i :style="{ background:groupColors[kind] }"></i><i></i><i></i></div><small>{{ groupColors[kind] }}</small></div></div></div>
        <hr><small>INSTANCE INDEX / {{ groupRange }}</small><div class="instances"><button v-for="(id,index) in componentIds" :key="id" :class="{ chosen: instance === index }" @click="instance = index"><img v-if="part" :src="kind === 'A' && index < 3 ? ownerImage[(['A','B','C'] as const)[index]] : part" alt=""><small>{{ id }}</small></button></div>
      </article>
      <aside class="pane"><small>INSPECTOR / SHARED TEMPLATE</small><h2>母版属性</h2><hr>
        <p class="detail"><span>名称</span><b>{{ groupNames[kind] }}</b></p><p class="detail"><span>编号范围</span><b>{{ groupRange }}</b></p>
        <p class="detail"><span>当前实例</span><b>{{ componentIds[instance] }}</b></p>
        <label class="detail">共享数量 <input v-model.number="editQuantity" type="number" min="1" max="30"></label><label class="detail">尺寸目标 / mm <input v-model.number="editSize" type="number" min="1" max="300"></label>
        <p><small>LAYER STRUCTURE</small></p><label v-for="(layer,i) in ['面材','图案','切边','统一背面']" :key="layer" class="detail">{{ layer }} <input v-model="layers[i]" type="checkbox" :disabled="i > 1"></label>
        <p class="muted">已保存原型与运行中的试玩快照保持独立。</p><textarea v-model="componentNotes" aria-label="母版备注" placeholder="母版修改备注"></textarea>
        <button class="full primary" @click="saveComponent">保存母版</button>
        <button class="full" :disabled="editQuantity >= 30" @click="duplicateComponent">复制组件 <Icon name="right" /></button>
        <RouterLink class="button full amber" :to="path + '/export'">预览打印</RouterLink><p role="status">{{ notice }}</p>
      </aside>
    </main>

    <main v-else-if="page === 'analysis'" class="analysis-layout">
      <header class="analysis-title"><div><small>03 / ITERATE / PLAYTEST JOURNAL</small><h1>PLAY.LEARN.REPEAT.</h1><h2>试玩分析与迭代</h2></div><div class="stats"><div><b>{{ finished.length }}</b><small>已结束</small></div><div><b>{{ records.filter(item => item.state === '进行中').length }}</b><small>进行中</small></div><div><b>{{ average }}</b><small>已结束模拟均时</small></div></div></header>
      <div class="studio-grid analysis-grid">
        <aside class="pane"><small>SESSIONS / {{ records.length }}</small><h2>测试场次</h2><div class="segments">
          <select v-model="versionFilter" aria-label="版本"><option value="">全部版本</option><option v-for="label in [...new Set(records.map(item => item.version))]" :key="label">{{ label }}</option></select>
          <select v-model="stateFilter" aria-label="状态"><option value="">全部状态</option><option>已结束</option><option>进行中</option><option>提前结束</option></select>
          <select v-model="peopleFilter" aria-label="人数"><option value="">人数不限</option><option value="2">2 人</option><option value="3">3 人</option></select></div>
          <button v-for="item in filtered" :key="item.id" class="session-row pane" :class="{ chosen: record?.id === item.id }" @click="activeTest = item.id"><small>{{ item.id }} / {{ item.version }}</small><strong class="split">{{ item.state }} <code>{{ formatTime(item.seconds) }}</code></strong><small>{{ item.people }} 人 · {{ item.title }}</small></button>
          <p v-if="!filtered.length">没有匹配的试玩记录。</p><p class="muted">历史场次和时长为虚构演示。</p>
        </aside>
        <article class="pane white" v-if="record"><small>{{ record.id }} / {{ record.version }} / {{ record.people }} PLAYERS</small><h2>{{ record.title }}</h2>
          <p>{{ record.state }} · {{ formatTime(record.seconds) }}<template v-if="record.game"> · 第 {{ turn(record.game).round }} 轮</template></p><hr>
          <template v-if="record.game"><div class="score-chart pane"><small>CUMULATIVE SCORE / 累积分</small>
            <svg viewBox="0 0 520 160" aria-label="已确认落子累积分"><path d="M38 20V128H504" stroke="#91a48d" fill="none"/>
              <polyline v-for="player in ['A','B','C']" :key="player" :points="scoreSeries.filter(item => item.player === player).map(item => item.x + ',' + item.y).join(' ')" fill="none" :stroke="player === 'A' ? '#ad4c32' : '#365d89'" stroke-width="2"/>
              <g v-for="move in scoreSeries" :key="move.tile"><circle :cx="move.x" :cy="move.y" r="4" :fill="move.player === 'A' ? '#ad4c32' : '#365d89'"/><text :x="move.x" y="148" text-anchor="middle">R{{ move.round }} {{ move.player }}</text></g>
            </svg></div><p><small>MOVE LOG / {{ record.game.moves.length }} CONFIRMED</small></p><p v-for="move in record.game.moves" :key="move.tile" class="detail"><span>R{{ move.round }} / {{ move.player }}</span><b>{{ move.tile }} {{ tileName[move.tile[0] as Terrain] }}</b><code>({{ key(move.at) }})</code><b>+{{ move.points }}</b></p></template>
          <p v-else>比分及逐回合日志未记录。</p>
        </article>
        <article v-else class="pane white">请选择场次查看详情。</article>
        <aside class="pane"><small>ISSUES / DESIGN NOTES</small><h2>下一轮设计决定</h2>
          <div v-for="(issue,i) in (project.id === 'PF-001' ? issueNames : [])" :key="issue" class="issue"><small>I-0{{ i + 1 }}</small><h3>{{ issue }}</h3>
            <select :aria-label="issue" :value="studio.data.issueStates[issue] ?? (i === 0 ? '待观察' : '待修订')" @change="studio.data.issueStates[issue] = ($event.target as HTMLSelectElement).value"><option>待观察</option><option>待修订</option><option>已验证</option></select></div>
          <div v-for="(issue,i) in studio.data.issues.filter(item => item.testId === record?.id)" :key="'note-'+i" class="issue"><small>{{ issue.testId }} / {{ issue.version }} / R{{ issue.round }}</small><p>{{ issue.text }}</p></div>
          <button class="full canvas" @click="nextDraft">创建下一版本草稿 <span>→</span></button><p role="status">{{ notice }}</p>
        </aside>
      </div>
    </main>

    <main v-else class="studio-grid export-grid">
      <aside class="pane"><small>SOURCE / SAVED VERSION</small><h1>PRINT.</h1><h2>原型包清单</h2>
        <select v-model="exportVersion" aria-label="已保存版本" class="export-version"><option value="" disabled>请选择已保存版本</option><option v-for="item in project.versions" :key="item.label" :value="item.label">ISLET / {{ item.label }}</option></select>
        <label v-for="[name,code,count] in manifest" :key="name" class="manifest"><input v-model="chosen" :value="name" type="checkbox"><span><strong>{{ name }}</strong><small>{{ code }}</small></span><b>{{ count }}</b></label>
        <p class="muted">地形 24 枚不含中央港口。标记覆盖 3 人，双人使用其中 12 枚。</p>
      </aside>
      <article class="pane canvas print"><small>A12 / PRINT PREVIEW</small><h1>PLAY IT.</h1><h2>地形拼版预览</h2><small>{{ paper }} / {{ direction }} / {{ scale }} TARGET</small>
        <div v-if="version" class="sheet-layout"><nav aria-label="拼版页"><button v-for="(label,i) in ['地形 1','地形 2','棋盘','其他']" :key="label" :class="{ chosen: sheet === i }" @click="sheet = i">{{ label }}</button></nav>
          <div class="sheet" :class="{ landscape: direction === '横向' }"><div class="sheet-inner" :class="{ cuts }"><small>ISLET / {{ version.label }} / {{ sheet < 2 ? 'TERRAIN ' + (sheet + 1) : sheet === 2 ? 'B001' : 'G01' }}</small><small>40 mm × 46.2 mm / {{ scale }} target</small>
            <div v-if="sheet < 2" class="print-tiles" :style="{ '--print-scale':scale === '100%' ? 1 : .9 }"><div v-for="tile in printTiles" :key="tile"><div class="print-piece"><img :src="tileImage[tile[0] as Terrain]" alt=""><svg v-if="cuts" viewBox="0 0 100 116" aria-hidden="true"><path d="M50 2 98 30 98 86 50 114 2 86 2 30Z" /></svg></div><small>{{ tile }}</small></div></div>
            <HexBoard v-else-if="sheet === 2" :board="version.board" />
            <GoalCard v-else /><small class="print-status">DRAFT / NOT GENERATED</small>
          </div></div>
        </div><p v-else>请先保存原型版本。</p>
        <small>裁切虚线 / 预览为概念排版</small>
      </article>
      <aside class="pane"><small>OUTPUT / HOME PRINT</small><h2>输出配置</h2><hr><p>输出格式</p>
        <button v-for="item in ['PDF 家庭打印','PNG 组件图','规则书 PDF']" :key="item" class="full" :class="{ canvas: format === item }" @click="format = item">{{ item }}</button>
        <hr><label class="detail">纸张 <select v-model="paper"><option>A4</option><option>A3</option></select></label>
        <label class="detail">方向 <select v-model="direction"><option>纵向</option><option>横向</option></select></label>
        <label class="detail">比例 <select v-model="scale"><option>100%</option><option>90%</option></select></label>
        <p class="detail"><span>安全页边</span><b>10 mm</b></p><p class="detail"><span>横向间距</span><b>3 mm（目标）</b></p><label class="detail">裁切线 <input v-model="cuts" type="checkbox"></label>
        <div class="print-warning pane" v-if="paper === 'A4' && direction === '纵向' && scale === '100%'"><strong>B001 需 A3 或分片</strong><p>整盘约 207 mm 宽，A4 纵向安全宽度为 190 mm。</p></div>
        <button class="primary full" disabled>原型包待生成</button><RouterLink class="button full" to="/projects">返回项目库</RouterLink>
      </aside>
    </main>
  </template>
  <main v-else class="missing">未找到项目。 <RouterLink to="/projects">返回项目库</RouterLink></main>
</template>
