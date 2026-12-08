import type {
  ActiveTournament,
  CompletedTournament,
  GameState,
  LivePlayerState,
  PrizePayout,
  Tournament,
} from '../types'
import { CZECH_MONTHS } from '../types'
import { calculatePrizePool, calculateJackpotPayout } from './finance'
import { carryJackpotForward, rollJackpotCarryover } from './jackpot'

export function buildSeasonView(
  history: CompletedTournament[],
  active: ActiveTournament | null,
): Tournament[] {
  return CZECH_MONTHS.map((month, i) => {
    const id = i + 1
    const completed = history.find((h) => h.seasonSlot === id)
    if (completed) {
      return {
        id,
        month: completed.month,
        isDouble: completed.isDouble,
        completed: true,
        results: completed.results,
      }
    }
    if (active && active.seasonSlot === id) {
      return {
        id,
        month,
        isDouble: active.isDouble,
        completed: false,
        results: active.results,
      }
    }
    return { id, month, isDouble: false, completed: false, results: [] }
  })
}

export function getLastCompletedTournament(
  history: CompletedTournament[],
): CompletedTournament | undefined {
  if (history.length === 0) return undefined
  return [...history].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  )[0]
}

export function computePrizePayouts(
  livePlayers: LivePlayerState[],
  isDouble: boolean,
): PrizePayout[] {
  const prizes = calculatePrizePool(livePlayers, isDouble)
  const payouts: PrizePayout[] = []

  const first = livePlayers.find((p) => p.placement === 1)
  const second = livePlayers.find((p) => p.placement === 2)
  const third = livePlayers.find((p) => p.placement === 3)

  if (first && prizes.first > 0) {
    payouts.push({ place: 1, playerId: first.playerId, amount: prizes.first })
  }
  if (second && prizes.second > 0) {
    payouts.push({ place: 2, playerId: second.playerId, amount: prizes.second })
  }
  if (third && prizes.third > 0) {
    payouts.push({ place: 3, playerId: third.playerId, amount: prizes.third })
  }

  return payouts
}

export interface FinalizeResult {
  history: CompletedTournament[]
  activeTournament: null
  isActiveTournament: false
  tournamentNumber: number
  jackpotCarryover: number
  jackpotBaseline: number
  livePlayers: LivePlayerState[]
}

export function finalizeTournament(
  state: GameState,
  options: {
    jackpotWon?: boolean
    jackpotHand?: 'straight-flush' | 'quads'
  } = {},
): FinalizeResult {
  const active = state.activeTournament
  if (!active) {
    throw new Error('No active tournament to finalize')
  }

  const prizePayouts = computePrizePayouts(state.livePlayers, active.isDouble)
  const jackpotWinners = active.jackpotClaims.map((c) => {
    const total =
      state.jackpotCarryover +
      state.jackpotBaseline +
      state.livePlayers.filter((p) => p.paidJackpot).length * 50
    const hand = c.hand === 'postupka' ? 'straight-flush' : 'quads'
    return {
      playerId: c.playerId,
      hand: c.hand,
      amount: calculateJackpotPayout(total, hand),
    }
  })

  const completed: CompletedTournament = {
    seasonSlot: active.seasonSlot,
    month: CZECH_MONTHS[active.seasonSlot - 1] ?? `Turnaj ${active.seasonSlot}`,
    isDouble: active.isDouble,
    completedAt: new Date().toISOString(),
    results: active.results,
    prizePayouts,
    jackpotWinners,
    livePlayersSnapshot: state.livePlayers.map((p) => ({ ...p })),
  }

  const historyWithoutDup = state.tournamentHistory.filter(
    (h) => h.seasonSlot !== active.seasonSlot,
  )
  const history = [...historyWithoutDup, completed]

  let jackpotCarryover = state.jackpotCarryover
  let jackpotBaseline = state.jackpotBaseline

  const autoJackpotHand =
    active.jackpotClaims.find((c) => c.hand === 'postupka')
      ? 'straight-flush'
      : active.jackpotClaims.find((c) => c.hand === 'poker')
        ? 'quads'
        : undefined

  const hand = options.jackpotHand ?? autoJackpotHand
  const jackpotWon = options.jackpotWon ?? !!hand

  if (jackpotWon && hand) {
    const total =
      jackpotCarryover +
      jackpotBaseline +
      state.livePlayers.filter((p) => p.paidJackpot).length * 50
    const payout = calculateJackpotPayout(total, hand)
    const rolled = rollJackpotCarryover(
      jackpotCarryover,
      jackpotBaseline,
      state.livePlayers,
      payout,
    )
    jackpotCarryover = rolled.carryover
    jackpotBaseline = rolled.baseline
  } else {
    const carried = carryJackpotForward(
      jackpotCarryover,
      jackpotBaseline,
      state.livePlayers,
    )
    jackpotCarryover = carried.carryover
    jackpotBaseline = carried.baseline
  }

  const nextSlot = Math.min(active.seasonSlot + 1, 12)

  return {
    history,
    activeTournament: null,
    isActiveTournament: false,
    tournamentNumber: nextSlot,
    jackpotCarryover,
    jackpotBaseline,
    livePlayers: state.livePlayers,
  }
}

export function getNextSeasonSlot(
  history: CompletedTournament[],
  currentNumber: number,
): number {
  for (let slot = 1; slot <= 12; slot++) {
    if (!history.some((h) => h.seasonSlot === slot)) return slot
  }
  return Math.min(currentNumber, 12)
}
