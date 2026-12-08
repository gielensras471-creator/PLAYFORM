import { describe, expect, it } from 'vitest'
import { cells, key, neighbors, position } from '../src/domain/hex'
import { confirm, demoSession, endEarly, legalCells, newGame, place, preview, standardVersion, turn, undo, validateBoard } from '../src/domain/game'
import type { PlayerCount } from '../src/domain/game'

describe('B001 axial coordinates', () => {
  it('enumerates unique coordinates for each allowed radius', () => {
    expect([cells(1).length, cells(2).length, cells(3).length]).toEqual([7,19,37])
    expect(new Set(cells(2).map(key)).size).toBe(19)
    expect(neighbors([0,0]).map(key).sort()).toEqual(['-1,0','-1,1','0,-1','0,1','1,-1','1,0'])
    expect(position([0,0],100)).toEqual([0,0])
    expect(position([-1,1],100)[0]).toBe(-50)
  })
  it('rejects inadequate capacity, missing or duplicate ports, disconnected and duplicate components', () => {
    const board = standardVersion().board
    expect(validateBoard(board,3)).toMatchObject({ valid:true, empty:18 })
    expect(validateBoard({ ...board, radius:1 },2)).toMatchObject({ capacity:false, valid:false })
    expect(validateBoard({ ...board, radius:1 },3).valid).toBe(false)
    expect(validateBoard({ ...board, pieces:{} },2).port).toBe(false)
    expect(validateBoard({ ...board, pieces:{ '0,0':'H01','1,0':'H01' } },2).port).toBe(false)
    expect(validateBoard({ ...board, blocked:neighbors([0,0]).map(key) },2).connected).toBe(false)
    expect(validateBoard({ ...board, pieces:{ '0,0':'H01','1,0':'F01','-1,0':'F01' } },2).components).toBe(false)
  })
})

describe('TEST-004', () => {
  it.each([
    ['F02', 1, 'C03'], ['C03', 0, 'F02'],
  ] as const)('runs %s as an independent branch and fully undoes it', (tile, points, remaining) => {
    const session = demoSession()
    const baseline = structuredClone(session)
    expect(session.game.scores).toEqual({ A:0,B:1,C:0 })
    expect(session.game.supply).toHaveLength(16)
    expect(session.game.moves).toHaveLength(4)
    expect(legalCells(session.game)).toHaveLength(11)
    expect(preview(session.game,tile,[-1,1])).toBe(points)
    expect(session).toEqual(baseline)
    const next = confirm(session,tile,[-1,1])
    expect(next.game.board.pieces['-1,1']).toBe(tile)
    expect(next.game.scores).toEqual({ A:points,B:1,C:0 })
    expect(next.game.hands.A).toEqual([remaining,'M03'])
    expect(next.game.hands.B).toEqual(['M02','F03'])
    expect(next.game.supply).toHaveLength(15)
    expect(next.game.moves).toHaveLength(5)
    expect(cells(2).length - Object.keys(next.game.board.pieces).length).toBe(13)
    expect(turn(next.game)).toEqual({ player:'B',round:3 })
    expect(() => confirm(next,tile,[-1,1])).toThrow()
    expect(undo(next)).toEqual(baseline)
  })
  it('rejects occupied, out of range, nonadjacent and other players’ tiles', () => {
    const { game } = demoSession()
    for (const at of [[0,0],[-3,0],[-2,2]] as const) {
      expect(preview(game,'F02',at)).toBeNull()
      expect(() => place(game,'F02',at)).toThrow()
    }
    expect(preview(game,'F03',[-1,1])).toBeNull()
  })
})

describe('six-round lifecycle', () => {
  it.each([[2,12,13,2,10],[3,18,19,3,3]] as const)('correctly completes a %s-player game', (count,moves,occupied,hand,supply) => {
    const version = { ...standardVersion(), playerCount: count as PlayerCount }
    let game = newGame(version)
    for (let i = 0; i < moves; i++) {
      const { player, round } = turn(game)
      const before = game.supply.length
      game = place(game, game.hands[player][0], legalCells(game)[0])
      expect(game.supply.length).toBe(before - (round < 6 ? 1 : 0))
      expect(game.moves.length + game.supply.length + Object.values(game.hands).flat().length).toBe(24)
    }
    expect(game.status).toBe('complete')
    expect(Object.keys(game.board.pieces)).toHaveLength(occupied)
    expect(Object.values(game.hands).flat()).toHaveLength(hand)
    expect(game.supply).toHaveLength(supply)
    expect(game.version.board).toEqual(standardVersion().board)
    expect(version.board).toEqual(standardVersion().board)
    expect(legalCells(game)).toEqual([])
  })
  it('scores G01 once, reports ties and preserves early endings', () => {
    let game = newGame(standardVersion())
    // Deal two tiles per player followed by a documented sequence of alternating draws.
    game.hands.A = ['F01','C01']
    game.hands.B = ['F02','C02']
    const draws = ['M01','M02','F03','F04','C03','C04','M03','M04','F05','F06'] as const
    game.supply = [...draws, ...game.supply.filter(tile => ![...draws, 'F01','C01','F02','C02'].includes(tile))]
    for (let i = 0; i < 11; i++) game = place(game, game.hands[turn(game).player][0], legalCells(game)[0])
    const early = endEarly(game)
    expect(early).toMatchObject({ status:'early', goals:{ A:0,B:0,C:0 }, winners:[] })
    expect(early.scores).toEqual(game.scores)
    const tile = game.hands.B[0]
    const at = legalCells(game)[0]
    game.scores.A = game.scores.B + (preview(game,tile,at) ?? 0)
    const complete = place(game,tile,at)
    expect(complete.goals).toEqual({ A:3,B:3,C:0 })
    expect(complete.winners).toEqual(['A','B'])
    expect(() => place(complete,tile,at)).toThrow()
  })
})
