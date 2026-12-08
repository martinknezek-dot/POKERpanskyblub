import type { LivePlayerState, TournamentResult } from '../types'
import type { Player, Tournament } from '../types'

export const TOTAL_TOURNAMENTS = 12
export const COUNTED_TOURNAMENTS = 10

export function placementPoints(placement: number, isDouble: boolean): number {
  if (placement < 1 || placement > 10) return 0
  const base = 11 - placement
  return isDouble ? base * 2 : base
}

/** Points from effective rank among paid eliminated players (1 = first out). */
export function pointsFromEliminationRank(rank: number, isDouble: boolean): number {
  if (rank < 1 || rank > 10) return 0
  const placement = 11 - rank
  return placementPoints(placement, isDouble)
}

export function getDfPlayers(livePlayers: LivePlayerState[]): LivePlayerState[] {
  return livePlayers.filter((p) => !p.paidEntry)
}

export function getPaidActivePlayers(livePlayers: LivePlayerState[]): LivePlayerState[] {
  return livePlayers.filter((p) => p.paidEntry && !p.eliminated)
}

/** Next placement for a paid player being eliminated (DF slots reserved at the bottom). */
export function getNextPaidEliminationPlacement(livePlayers: LivePlayerState[]): number {
  const total = livePlayers.length
  const dfCount = getDfPlayers(livePlayers).length
  const paidEliminatedCount = livePlayers.filter(
    (p) => p.paidEntry && p.eliminated,
  ).length
  return total - dfCount - paidEliminatedCount
}

/**
 * Assign tournament placements: DF players lock the lowest ranks, paid eliminations
 * fill upward. Preserves paid elimination order when DF status changes mid-game.
 */
export function recalculatePlacements(
  livePlayers: LivePlayerState[],
): LivePlayerState[] {
  const total = livePlayers.length
  if (total === 0) return livePlayers

  const orderIndex = new Map(livePlayers.map((p, i) => [p.playerId, i]))

  const dfPlayers = livePlayers
    .filter((p) => !p.paidEntry)
    .sort(
      (a, b) =>
        (orderIndex.get(a.playerId) ?? 0) - (orderIndex.get(b.playerId) ?? 0),
    )

  const paidEliminated = livePlayers
    .filter((p) => p.paidEntry && p.eliminated)
    .sort((a, b) => {
      const byPlacement = (b.placement ?? 0) - (a.placement ?? 0)
      if (byPlacement !== 0) return byPlacement
      return (
        (orderIndex.get(a.playerId) ?? 0) - (orderIndex.get(b.playerId) ?? 0)
      )
    })

  const paidSlots = total - dfPlayers.length
  const placementById = new Map<string, number | null>()

  dfPlayers.forEach((p, idx) => {
    placementById.set(p.playerId, total - idx)
  })

  paidEliminated.forEach((p, idx) => {
    placementById.set(p.playerId, paidSlots - idx)
  })

  return livePlayers.map((p) => {
    if (!p.paidEntry) {
      return { ...p, eliminated: false, placement: placementById.get(p.playerId) ?? null }
    }
    if (p.eliminated) {
      return { ...p, placement: placementById.get(p.playerId) ?? null }
    }
    return { ...p, placement: null }
  })
}

export function getPlayerTournamentPoints(
  playerId: string,
  tournament: Tournament,
): number {
  const result = tournament.results.find((r) => r.playerId === playerId)
  if (!result) return 0
  if (result.unpaidEntry || result.points === 0) return 0
  if (result.points > 0) return result.points
  if (result.placement === null) return 0
  return placementPoints(result.placement, tournament.isDouble)
}

export interface StandingRow {
  player: Player
  tournamentPoints: number[]
  countedIndices: Set<number>
  totalScore: number
  tournamentsPlayed: number
  pointDeficit: number
}

export function calculateStandings(
  players: Player[],
  tournaments: Tournament[],
): StandingRow[] {
  const rows = players
    .map((player) => {
      const tournamentPoints = tournaments.map((t) =>
        getPlayerTournamentPoints(player.id, t),
      )

      const indexed = tournamentPoints.map((pts, idx) => ({ pts, idx }))
      indexed.sort((a, b) => b.pts - a.pts)
      const countedIndices = new Set(
        indexed.slice(0, COUNTED_TOURNAMENTS).map((x) => x.idx),
      )
      const totalScore = indexed
        .slice(0, COUNTED_TOURNAMENTS)
        .reduce((sum, x) => sum + x.pts, 0)
      const tournamentsPlayed = tournamentPoints.filter((p) => p > 0).length

      return {
        player,
        tournamentPoints,
        countedIndices,
        totalScore,
        tournamentsPlayed,
        pointDeficit: 0,
      }
    })
    .sort((a, b) => b.totalScore - a.totalScore)

  const leaderScore = rows[0]?.totalScore ?? 0
  return rows.map((row) => ({
    ...row,
    pointDeficit: leaderScore - row.totalScore,
  }))
}

/** Recalculate live tournament results when DF status or placements change. */
export function recalculateActiveResults(
  livePlayers: LivePlayerState[],
  isDouble: boolean,
): TournamentResult[] {
  const ranked = livePlayers
    .filter((p) => p.placement != null)
    .sort((a, b) => (b.placement ?? 0) - (a.placement ?? 0))

  return ranked.map((p) => {
    if (!p.paidEntry) {
      return {
        playerId: p.playerId,
        placement: p.placement,
        points: 0,
        unpaidEntry: true,
      }
    }
    return {
      playerId: p.playerId,
      placement: p.placement,
      points: placementPoints(p.placement!, isDouble),
    }
  })
}
