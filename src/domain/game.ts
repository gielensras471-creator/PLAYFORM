import { cells, key, neighbors, origin } from './hex.ts'
import type { CellKey, Coord, Radius } from './hex.ts'

export const terrain = ['F', 'C', 'M'] as const
export type Terrain = typeof terrain[number]
export type Tile = `${Terrain}0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
export type Piece = Tile | 'H01'
export type Player = 'A' | 'B' | 'C'
export type PlayerCount = 2 | 3
export const players = ['A', 'B', 'C'] as const
export const rounds = 6
export const tiles = Array.from({ length: 8 }, (_, index) =>
  terrain.map(type => `${type}0${index + 1}` as Tile)).flat()

export interface Board {
  radius: Radius
  pieces: Partial<Record<CellKey, Piece>>
  blocked: CellKey[]
}

export interface Version {
  projectId: string
  label: string
  board: Board
  playerCount: PlayerCount
  rulesNote?: string
  components?: Partial<Record<Terrain | 'H' | 'G' | 'A', ComponentSpec>>
}

export interface ComponentSpec {
  count: number
  width: number
  note: string
  extraIds?: string[]
}

export interface Move {
  player: Player
  round: number
  tile: Tile
  at: Coord
  points: number
}

export interface Game {
  version: Version
  board: Board
  hands: Record<Player, Tile[]>
  supply: Tile[]
  scores: Record<Player, number>
  goals: Record<Player, number>
  moves: Move[]
  status: 'active' | 'complete' | 'early'
  winners: Player[]
}

export const copy = <T>(value: T): T => structuredClone(value)

export function standardVersion(): Version {
  return { projectId: 'PF-001', label: 'V0.3', playerCount: 2,
    board: { radius: 2, pieces: { [origin]: 'H01' }, blocked: [] } }
}

export function validateBoard(board: Board, count: PlayerCount) {
  const coords = cells(board.radius)
  const all = new Set(coords.map(key))
  const open = coords.filter(at => !board.blocked.includes(key(at)))
  const usable = new Set(open.map(key))
  const entries = Object.entries(board.pieces) as [CellKey, Piece][]
  const pieces = entries.map(([, piece]) => piece)
  const empty = open.filter(at => !board.pieces[key(at)]).length
  const port = board.pieces[origin] === 'H01' && usable.has(origin) &&
    pieces.filter(piece => piece === 'H01').length === 1
  const components = new Set(pieces).size === pieces.length &&
    entries.every(([at, piece]) => usable.has(at) && (piece === 'H01' || tiles.includes(piece))) &&
    board.blocked.every(at => all.has(at))
  const visited = new Set<CellKey>()
  const queue = open.slice(0, 1)
  for (const at of queue) {
    const id = key(at)
    if (visited.has(id)) continue
    visited.add(id)
    queue.push(...neighbors(at).filter(next => usable.has(key(next)) && !visited.has(key(next))))
  }
  const connected = open.length > 0 && visited.size === open.length
  const capacity = empty >= count * rounds
  return { total: coords.length, empty, port, components, connected, capacity,
    valid: port && components && connected && capacity }
}

export function newGame(version: Version): Game {
  if (!validateBoard(version.board, version.playerCount).valid) throw new Error('棋盘校验未通过')
  for (const [type, spec] of Object.entries(version.components ?? {})) {
    const standardCount = type === 'A' ? 18 : type === 'H' || type === 'G' ? 1 : 8
    if (spec.count !== standardCount) throw new Error('组件数量偏离标准规则，当前草稿无法创建试玩')
  }
  const occupied = Object.values(version.board.pieces)
  const supply = tiles.filter(tile => !occupied.includes(tile))
  if (supply.length < version.playerCount * 7) throw new Error('地形供给不足')
  const hands: Game['hands'] = { A: [], B: [], C: [] }
  for (const player of players.slice(0, version.playerCount)) hands[player] = supply.splice(0, 2)
  return { version: copy(version), board: copy(version.board), hands, supply,
    scores: { A: 0, B: 0, C: 0 }, goals: { A: 0, B: 0, C: 0 },
    moves: [], status: 'active', winners: [] }
}

export function turn(game: Game) {
  return {
    player: players[game.moves.length % game.version.playerCount],
    round: Math.min(rounds, Math.floor(game.moves.length / game.version.playerCount) + 1),
  }
}

export function legalCells(game: Game): Coord[] {
  if (game.status !== 'active') return []
  const { board } = game
  return cells(board.radius).filter(at => !board.pieces[key(at)] && !board.blocked.includes(key(at)) &&
    neighbors(at).some(next => board.pieces[key(next)]))
}

export function preview(game: Game, tile: Tile, at: Coord): number | null {
  if (!game.hands[turn(game).player].includes(tile) ||
      !legalCells(game).some(cell => key(cell) === key(at))) return null
  return neighbors(at).filter(next => game.board.pieces[key(next)]?.[0] === tile[0]).length
}

export function place(game: Game, tile: Tile, at: Coord): Game {
  const points = preview(game, tile, at)
  if (points === null) throw new Error('请选择当前玩家的手牌和合法空格')
  const { player, round } = turn(game)
  const next = copy(game)
  next.board.pieces[key(at)] = tile
  next.hands[player] = next.hands[player].filter(card => card !== tile)
  if (round < rounds) {
    const drawn = next.supply.shift()
    if (drawn) next.hands[player].push(drawn)
  }
  next.scores[player] += points
  next.moves.push({ player, round, tile, at: [at[0], at[1]], points })
  const active = players.slice(0, next.version.playerCount)
  if (next.moves.length === rounds * active.length) {
    next.status = 'complete'
    for (const id of active) {
      const placed = next.moves.filter(move => move.player === id)
      if (terrain.every(type => placed.filter(move => move.tile[0] === type).length >= 2)) {
        next.goals[id] = 3
        next.scores[id] += 3
      }
    }
    const highest = Math.max(...active.map(id => next.scores[id]))
    next.winners = active.filter(id => next.scores[id] === highest)
  }
  return next
}

export function endEarly(game: Game): Game {
  if (game.status !== 'active') throw new Error('测试已结束')
  return { ...copy(game), status: 'early' }
}

export interface Session {
  game: Game
  history: Game[]
  handoffPending?: boolean
}

export function confirm(session: Session, tile: Tile, at: Coord): Session {
  return { game: place(session.game, tile, at), history: [...session.history, copy(session.game)] }
}

export function undo(session: Session): Session {
  const previous = session.history.at(-1)
  if (!previous || session.game.status === 'early') return session
  return { game: copy(previous), history: session.history.slice(0, -1) }
}

export function demoSession(): Session {
  const game = newGame(standardVersion())
  game.moves = [
    { player: 'A', round: 1, tile: 'F01', at: [-1, 0], points: 0 },
    { player: 'B', round: 1, tile: 'C01', at: [0, -1], points: 0 },
    { player: 'A', round: 2, tile: 'M01', at: [1, 0], points: 0 },
    { player: 'B', round: 2, tile: 'C02', at: [1, -1], points: 1 },
  ]
  for (const move of game.moves) game.board.pieces[key(move.at)] = move.tile
  game.scores.B = 1
  game.hands = { A: ['F02', 'C03'], B: ['M02', 'F03'], C: [] }
  const used = [...game.moves.map(move => move.tile), ...game.hands.A, ...game.hands.B, 'M03']
  game.supply = ['M03', ...tiles.filter(tile => !used.includes(tile))]
  return { game, history: [] }
}
