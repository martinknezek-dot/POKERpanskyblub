export interface BlindLevel {
  level: number
  small: number
  big: number
  isAllIn?: boolean
}

export const DEFAULT_LEVEL_SECONDS = 20 * 60
export const REBUY_LAST_LEVEL = 3
export const MAX_BLIND_LEVEL = 11

/** Exact 11-level blind schedule */
export const BLIND_LEVELS: BlindLevel[] = [
  { level: 1, small: 10, big: 20 },
  { level: 2, small: 25, big: 50 },
  { level: 3, small: 50, big: 100 },
  { level: 4, small: 100, big: 200 },
  { level: 5, small: 200, big: 400 },
  { level: 6, small: 300, big: 600 },
  { level: 7, small: 500, big: 1000 },
  { level: 8, small: 1000, big: 2000 },
  { level: 9, small: 2000, big: 4000 },
  { level: 10, small: 5000, big: 10000 },
  { level: 11, small: 0, big: 0, isAllIn: true },
]

export function getBlindLevels(): BlindLevel[] {
  return BLIND_LEVELS
}

export function formatBlinds(level: BlindLevel): string {
  if (level.isAllIn) return 'All-in'
  return `${level.small} / ${level.big}`
}

/** Chips never leave the table on elimination.
 * Total = (checked-in players + all their rebuys) × starting stack. */
export function calculateTotalChipsInPlay(
  checkedInCount: number,
  rebuysByPlayer: Record<string, number>,
  checkedInPlayerIds: string[],
  startingStack: number,
): number {
  const totalRebuys = checkedInPlayerIds.reduce(
    (sum, id) => sum + (rebuysByPlayer[id] ?? 0),
    0,
  )
  return startingStack * (checkedInCount + totalRebuys)
}

/** Average stack among players still in the tournament. */
export function calculateAverageStack(
  totalChipsInPlay: number,
  remainingPlayers: number,
): number {
  if (remainingPlayers === 0) return 0
  return Math.round(totalChipsInPlay / remainingPlayers)
}
