import type { CompletedTournament, Player } from '../types'
import {
  calculatePrizePool,
  countBuyIns,
  getEntryFee,
  getPaidPlaceCount,
  getRebuyFee,
} from './finance'

export interface PlayerStats {
  playerId: string
  playerName: string
  gamesPlayed: number
  itmCount: number
  itmPercent: number
  ftCount: number
  ftPercent: number
  avgPosition: number
  avgPoints: number
  totalWon: number
  totalCost: number
  netProfit: number
  roiPercent: number
  rebuyIndex: number
  bubbleCount: number
  wins: number
  conversionRate: number
  form: number | null
}

interface PlayerGameRecord {
  completedAt: string
  placement: number | null
  points: number
  rebuys: number
  cost: number
  won: number
  itm: boolean
  finalTable: boolean
  bubble: boolean
  win: boolean
}

function resolvePlacement(
  tournament: CompletedTournament,
  playerId: string,
): number | null {
  const result = tournament.results.find((r) => r.playerId === playerId)
  if (result?.placement != null) return result.placement
  const snap = tournament.livePlayersSnapshot?.find((p) => p.playerId === playerId)
  return snap?.placement ?? null
}

function resolvePoints(tournament: CompletedTournament, playerId: string): number {
  return tournament.results.find((r) => r.playerId === playerId)?.points ?? 0
}

function resolveSnapshotPlayer(
  tournament: CompletedTournament,
  playerId: string,
) {
  return tournament.livePlayersSnapshot?.find((p) => p.playerId === playerId)
}

function resolvePrizeWon(tournament: CompletedTournament, playerId: string): number {
  if (Array.isArray(tournament.prizePayouts) && tournament.prizePayouts.length > 0) {
    return tournament.prizePayouts
      .filter((p) => p.playerId === playerId)
      .reduce((sum, p) => sum + p.amount, 0)
  }

  const snapshot = tournament.livePlayersSnapshot ?? []
  if (snapshot.length === 0) return 0
  const prizes = calculatePrizePool(snapshot, tournament.isDouble)
  const snap = snapshot.find((p) => p.playerId === playerId)
  if (!snap?.placement) return 0
  if (snap.placement === 1) return prizes.first
  if (snap.placement === 2) return prizes.second
  if (snap.placement === 3) return prizes.third
  return 0
}

function buildGameRecord(
  tournament: CompletedTournament,
  playerId: string,
): PlayerGameRecord | null {
  const snap = resolveSnapshotPlayer(tournament, playerId)
  const result = tournament.results.find((r) => r.playerId === playerId)
  if (!snap && !result) return null

  // DF / unpaid guest — exclude the whole tournament from this player's stats
  const isDf =
    result?.unpaidEntry === true ||
    (snap != null && snap.paidEntry === false)
  if (isDf) return null

  const placement = resolvePlacement(tournament, playerId)
  const points = resolvePoints(tournament, playerId)
  const rebuys = snap?.rebuys ?? 0
  const entryFee = getEntryFee(tournament.isDouble)
  const rebuyFee = getRebuyFee(tournament.isDouble)
  const cost = entryFee + rebuys * rebuyFee
  const won = resolvePrizeWon(tournament, playerId)

  const buyIns = countBuyIns(tournament.livePlayersSnapshot ?? [])
  const paidPlaces =
    tournament.prizePayouts?.filter((p) => p.amount > 0).length ||
    getPaidPlaceCount(buyIns) ||
    3

  const itm = placement != null && placement >= 1 && placement <= paidPlaces
  const finalTable = placement != null && placement >= 1 && placement <= 4
  const bubble = placement != null && placement === paidPlaces + 1
  const win = placement === 1

  return {
    completedAt: tournament.completedAt,
    placement,
    points,
    rebuys,
    cost,
    won,
    itm,
    finalTable,
    bubble,
    win,
  }
}

export function calculatePlayerStats(
  players: Player[],
  history: CompletedTournament[],
): PlayerStats[] {
  const sortedHistory = [...history].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  )

  return players
    .map((player) => {
      const games = sortedHistory
        .map((t) => buildGameRecord(t, player.id))
        .filter((g): g is PlayerGameRecord => g != null)

      const gamesPlayed = games.length
      const placed = games.filter((g) => g.placement != null)
      const itmCount = games.filter((g) => g.itm).length
      const ftCount = games.filter((g) => g.finalTable).length
      const wins = games.filter((g) => g.win).length
      const bubbleCount = games.filter((g) => g.bubble).length
      const totalWon = games.reduce((s, g) => s + g.won, 0)
      const totalCost = games.reduce((s, g) => s + g.cost, 0)
      const totalRebuys = games.reduce((s, g) => s + g.rebuys, 0)
      const totalPoints = games.reduce((s, g) => s + g.points, 0)

      const avgPosition =
        placed.length > 0
          ? placed.reduce((s, g) => s + (g.placement ?? 0), 0) / placed.length
          : 0

      const lastFive = placed.slice(-5)
      const form =
        lastFive.length > 0
          ? lastFive.reduce((s, g) => s + (g.placement ?? 0), 0) / lastFive.length
          : null

      const netProfit = totalWon - totalCost
      const roiPercent = totalCost > 0 ? (netProfit / totalCost) * 100 : 0

      return {
        playerId: player.id,
        playerName: player.name,
        gamesPlayed,
        itmCount,
        itmPercent: gamesPlayed > 0 ? (itmCount / gamesPlayed) * 100 : 0,
        ftCount,
        ftPercent: gamesPlayed > 0 ? (ftCount / gamesPlayed) * 100 : 0,
        avgPosition,
        avgPoints: gamesPlayed > 0 ? totalPoints / gamesPlayed : 0,
        totalWon,
        totalCost,
        netProfit,
        roiPercent,
        rebuyIndex: gamesPlayed > 0 ? totalRebuys / gamesPlayed : 0,
        bubbleCount,
        wins,
        conversionRate: ftCount > 0 ? (wins / ftCount) * 100 : 0,
        form,
      }
    })
    .filter((s) => s.gamesPlayed > 0)
}

export type StatsSortKey = keyof Pick<
  PlayerStats,
  | 'playerName'
  | 'gamesPlayed'
  | 'itmPercent'
  | 'ftPercent'
  | 'avgPosition'
  | 'avgPoints'
  | 'netProfit'
  | 'roiPercent'
  | 'rebuyIndex'
  | 'bubbleCount'
  | 'conversionRate'
  | 'form'
>

export function sortPlayerStats(
  rows: PlayerStats[],
  key: StatsSortKey,
  dir: 'asc' | 'desc',
): PlayerStats[] {
  const mult = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const av = a[key]
    const bv = b[key]
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    if (typeof av === 'string' && typeof bv === 'string') {
      return av.localeCompare(bv, 'cs') * mult
    }
    return ((av as number) - (bv as number)) * mult
  })
}
