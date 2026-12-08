import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { copy, demoSession, newGame, standardVersion } from './domain/game'
import type { Session, Version } from './domain/game'

const storageKey = 'playform-studio-v1'
type Project = { id: string; name: string; versions: Version[]; draft: Version }
type Issue = { text: string; testId: string; version: string; round: number; move: number }
interface StudioData {
  schema: 1
  projects: Project[]
  sessions: Record<string, Session>
  issues: Issue[]
  issueStates: Record<string, string>
}
function seed(): StudioData {
  const version = standardVersion()
  return { schema: 1, projects: [{ id: version.projectId, name: '群岛 ISLET', versions: [version],
    draft: copy(version) }], sessions: { 'TEST-004': demoSession() },
    issues: [], issueStates: {} }
}

export const snapshot = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export const useStudio = defineStore('studio', () => {
  const storageError = ref('')
  let initial = seed()
  let readable = true
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved !== null) {
      const parsed = JSON.parse(saved)
      if (parsed.schema !== 1 || !Array.isArray(parsed.projects) || !parsed.sessions ||
          !Array.isArray(parsed.issues) || !parsed.issueStates) throw new Error('schema')
      initial = parsed
    }
  } catch {
    readable = false
    storageError.value = '无法读取本地记录。已保留原始数据，此次变更只保存在当前窗口。'
  }
  const data = ref(initial)
  watch(data, current => {
    if (!readable) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(current))
      storageError.value = ''
    } catch {
      storageError.value = '本地存储写入失败。此次变更只保存在当前窗口。'
    }
  }, { deep: true, flush: 'sync' })

  function project(id: unknown) { return data.value.projects.find(item => item.id === id) }
  function addProject(name: string) {
    const id = 'PF-' + String(data.value.projects.length + 1).padStart(3, '0')
    const draft = { ...standardVersion(), projectId: id, label: 'V0.1' }
    data.value.projects.push({ id, name, draft, versions: [] })
  }
  function saveVersion(id: string, draft: Version) {
    const target = project(id)
    if (!target) return
    const prior = target.versions.at(-1)
    if (prior && JSON.stringify(draft) === JSON.stringify(prior)) return
    const label = prior ? 'V0.' + (Number(prior.label.split('.')[1]) + 1) : draft.label
    target.versions.push(snapshot({ ...draft, label }))
    target.draft = snapshot({ ...draft, label })
  }
  function start(version: Version) {
    const game = newGame(snapshot(version))
    const id = 'TEST-' + String(Object.keys(data.value.sessions).length + 4).padStart(3, '0')
    data.value.sessions[id] = { game, history: [] }
    return id
  }
  return { data, storageError, project, addProject, saveVersion, start }
})
