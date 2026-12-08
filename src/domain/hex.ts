export type Radius = 1 | 2 | 3
export type Coord = readonly [q: number, r: number]
export type CellKey = `${number},${number}`

export const origin = '0,0'
export const directions: readonly Coord[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]
export const key = ([q, r]: Coord): CellKey => `${q},${r}`

export function cells(radius: Radius): Coord[] {
  const result: Coord[] = []
  for (let r = -radius; r <= radius; r++) {
    for (let q = Math.max(-radius, -r - radius); q <= Math.min(radius, -r + radius); q++) {
      result.push([q, r])
    }
  }
  return result
}

export const neighbors = ([q, r]: Coord): Coord[] => directions.map(([dq, dr]) => [q + dq, r + dr])

export function position([q, r]: Coord, pitch: number): Coord {
  return [pitch * (q + r / 2), pitch * Math.sqrt(3) / 2 * r]
}
