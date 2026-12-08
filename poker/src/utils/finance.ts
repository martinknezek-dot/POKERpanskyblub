import type { LivePlayerState } from '../types'

export const JACKPOT_FEE = 50
export const BASE_BUYIN_KC = 100

/** Exact prize split by buy-in count (players + rebuys), in Kč at base 100 Kč unit. */
export const PAYOUT_LOOKUP: Record<number, number[]> = {
  5: [300, 200],
  6: [300, 200, 100],
  7: [400, 200, 100],
  8: [400, 300, 100],
  9: [500, 300, 100],
  10: [500, 300, 200],
  11: [600, 300, 200],
  12: [600, 400, 200],
  13: [600, 400, 300],
  14: [700, 400, 300],
  15: [700, 500, 300],
  16: [800, 500, 300],
  17: [800, 600, 300],
  18: [800, 600, 400],
  19: [900, 600, 400],
  20: [900, 700, 400],
}

export function getEntryFee(isDouble: boolean): number {
  return isDouble ? 200 : 100
}

export function getRebuyFee(isDouble: boolean): number {
  return getEntryFee(isDouble)
}

export function roundToNearest100(amount: number): number {
  return Math.round(amount / 100) * 100
}

/** Checked-in players + all their rebuys (Dokupy). */
export function countBuyIns(livePlayers: LivePlayerState[]): number {
  return livePlayers
    .filter((p) => p.paidEntry)
    .reduce((sum, p) => sum + 1 + (p.rebuys ?? 0), 0)
}

/** League Bank cut from 1st place (doubled for Double tournaments). */
export function getLeagueBankDeduction(isDouble: boolean): number {
  return isDouble ? 200 : 100
}

/** How many podium places get paid for a given buy-in count. */
export function getPaidPlaceCount(buyInCount: number): number {
  const row = PAYOUT_LOOKUP[buyInCount]
  if (row) return row.length
  return buyInCount >= 3 ? 3 : buyInCount >= 2 ? 2 : buyInCount >= 1 ? 1 : 0
}

export interface PrizeBreakdown {
  first: number
  second: number
  third: number
  totalBank: number
  prizePool: number
  leagueBank: number
  buyInCount: number
  usedFallback: boolean
  jackpotBank: number
  jackpotSession: number
  jackpotCarryover: number
  jackpotBaseline: number
}

/**
 * Lookup-table prize split.
 * Double multiplies lookup amounts ×2; League Bank is then deducted from 1st.
 */
export function calculatePrizeAmounts(
  buyInCount: number,
  isDouble: boolean,
): {
  first: number
  second: number
  third: number
  leagueBank: number
  prizePool: number
  usedFallback: boolean
} {
  const mult = isDouble ? 2 : 1
  const leagueBank = getLeagueBankDeduction(isDouble)
  let usedFallback = false
  let raw: number[]

  const lookup = PAYOUT_LOOKUP[buyInCount]
  if (lookup) {
    raw = lookup.map((v) => v * mult)
  } else {
    usedFallback = true
    const pool = buyInCount * BASE_BUYIN_KC * mult
    raw = [
      roundToNearest100(pool * 0.5),
      roundToNearest100(pool * 0.3),
      roundToNearest100(pool * 0.2),
    ]
  }

  const firstRaw = raw[0] ?? 0
  const second = raw[1] ?? 0
  const third = raw[2] ?? 0
  const first = Math.max(0, firstRaw - leagueBank)
  const prizePool = first + second + third

  return { first, second, third, leagueBank, prizePool, usedFallback }
}

export function calculatePrizePool(
  livePlayers: LivePlayerState[],
  isDouble: boolean,
  jackpotCarryover = 0,
  jackpotBaseline = 0,
): PrizeBreakdown {
  const entryFee = getEntryFee(isDouble)
  const rebuyFee = getRebuyFee(isDouble)
  const buyInCount = countBuyIns(livePlayers)

  let totalBank = 0
  let jackpotSession = 0

  for (const p of livePlayers) {
    if (p.paidEntry) {
      totalBank += entryFee + p.rebuys * rebuyFee
    }
    if (p.paidJackpot) {
      jackpotSession += JACKPOT_FEE
    }
  }

  const amounts = calculatePrizeAmounts(buyInCount, isDouble)
  const jackpotBank = jackpotCarryover + jackpotBaseline + jackpotSession

  return {
    first: amounts.first,
    second: amounts.second,
    third: amounts.third,
    totalBank,
    prizePool: amounts.prizePool,
    leagueBank: amounts.leagueBank,
    buyInCount,
    usedFallback: amounts.usedFallback,
    jackpotBank,
    jackpotSession,
    jackpotCarryover,
    jackpotBaseline,
  }
}

export function calculateJackpotPayout(
  jackpotBank: number,
  hand: 'straight-flush' | 'quads',
): number {
  if (hand === 'straight-flush') return jackpotBank
  if (hand === 'quads') return roundToNearest100(jackpotBank * 0.5)
  return 0
}
