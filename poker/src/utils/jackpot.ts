import type { LivePlayerState } from '../types'
import { JACKPOT_FEE } from './finance'

export function getJackpotSessionTotal(livePlayers: LivePlayerState[]): number {
  return livePlayers.filter((p) => p.paidJackpot).length * JACKPOT_FEE
}

export function getJackpotPoolTotal(
  carryover: number,
  baseline: number,
  livePlayers: LivePlayerState[],
): number {
  return carryover + baseline + getJackpotSessionTotal(livePlayers)
}

export function rollJackpotCarryover(
  carryover: number,
  baseline: number,
  livePlayers: LivePlayerState[],
  payout: number,
): { carryover: number; baseline: number } {
  const total = getJackpotPoolTotal(carryover, baseline, livePlayers)
  const remaining = Math.max(0, total - payout)
  return { carryover: remaining, baseline: 0 }
}

export function carryJackpotForward(
  carryover: number,
  baseline: number,
  livePlayers: LivePlayerState[],
): { carryover: number; baseline: number } {
  const total = getJackpotPoolTotal(carryover, baseline, livePlayers)
  return { carryover: total, baseline: 0 }
}
