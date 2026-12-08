import { supabase } from '../lib/supabase'
import type {
  ActiveTournament,
  CompletedTournament,
  FinalPokerDetails,
  GameState,
  JackpotHistoryEntry,
  LivePlayerState,
  Player,
  SavedPlace,
  SeasonArchiveEntry,
  StateBackup,
  StateBackupPayload,
  Tournament,
  VoteOption,
  VoteWeight,
  JackpotHand,
  VotingState,
} from '../types'
import {
  DEFAULT_LEAGUE_NAME,
  EMPTY_FINAL_DETAILS,
  MAX_PLAYERS,
  VOTE_WEIGHTS,
  CZECH_MONTHS,
} from '../types'
import type {
  ActiveTournamentRow,
  CompletedTournamentRow,
  LivePlayerRow,
  Database,
} from '../types/database'
import { calculateStandings, recalculateActiveResults } from '../utils/scoring'
import { buildSeasonView, getNextSeasonSlot } from '../utils/tournament'

const DEFAULT_PLAYERS = [
  'Jan Novák', 'Petra Svobodová', 'Tomáš Dvořák', 'Eva Horáková', 'Martin Černý',
  'Lucie Procházková', 'David Kučera', 'Kateřina Veselá', 'Jakub Němec', 'Anna Marková',
]

export function mapPlayer(row: {
  id: string
  name: string
  sort_order: number
  voting_token?: string
}): Player {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    votingToken: row.voting_token ?? '',
  }
}

function mapLivePlayer(row: LivePlayerRow): LivePlayerState {
  return {
    playerId: row.playerId,
    paidEntry: row.paidEntry,
    paidJackpot: row.paidJackpot,
    rebuys: row.rebuys,
    eliminated: row.eliminated,
    placement: row.placement,
    hitPoker: row.hitPoker ?? false,
    hitPostupka: row.hitPostupka ?? false,
  }
}

function mapVotingState(row?: {
  closed?: boolean
  winningDateId?: string | null
  winningLocationId?: string | null
}): VotingState {
  return {
    closed: row?.closed ?? false,
    winningDateId: row?.winningDateId ?? null,
    winningLocationId: row?.winningLocationId ?? null,
  }
}

function mapFinalDetails(row: {
  final_date?: string | null
  final_place_name?: string | null
  final_place_url?: string | null
  final_place_phone?: string | null
  final_place_address?: string | null
}): FinalPokerDetails {
  return {
    date: row.final_date ?? null,
    placeName: row.final_place_name ?? null,
    placeUrl: row.final_place_url ?? null,
    placePhone: row.final_place_phone ?? null,
    placeAddress: row.final_place_address ?? null,
  }
}

function mapCompleted(row: CompletedTournamentRow): CompletedTournament {
  return {
    seasonSlot: row.seasonSlot,
    month: row.month,
    isDouble: row.isDouble,
    completedAt: row.completedAt,
    results: row.results,
    prizePayouts: Array.isArray(row.prizePayouts) ? row.prizePayouts : [],
    jackpotWinners: Array.isArray(row.jackpotWinners) ? row.jackpotWinners : [],
    livePlayersSnapshot: (row.livePlayersSnapshot ?? []).map(mapLivePlayer),
  }
}

function mapStandingsSnapshot(
  snapshot:
    | Database['public']['Tables']['poker_season_archive']['Row']['standings_snapshot']
    | null
    | undefined,
): SeasonArchiveEntry['standingsSnapshot'] {
  if (!snapshot) return null
  return {
    tournaments: snapshot.tournaments ?? [],
    rows: snapshot.rows ?? [],
    games: Array.isArray(snapshot.games)
      ? snapshot.games.map(mapCompleted)
      : undefined,
  }
}

function mapActive(row: ActiveTournamentRow): ActiveTournament {
  return {
    seasonSlot: row.seasonSlot,
    isDouble: row.isDouble,
    results: row.results,
    jackpotClaims: row.jackpotClaims ?? [],
  }
}

function toLivePlayerRows(players: LivePlayerState[]): LivePlayerRow[] {
  return players.map((p) => ({ ...p }))
}

function toHistoryRows(history: CompletedTournament[]): CompletedTournamentRow[] {
  return history.map((h) => ({
    ...h,
    livePlayersSnapshot: toLivePlayerRows(h.livePlayersSnapshot),
  }))
}

function migrateLegacyTournaments(
  legacy: { id: number; month: string; isDouble: boolean; completed: boolean; results: CompletedTournament['results'] }[],
): CompletedTournament[] {
  return legacy
    .filter((t) => t.completed && t.results.length > 0)
    .map((t) => ({
      seasonSlot: t.id,
      month: t.month,
      isDouble: t.isDouble,
      completedAt: new Date().toISOString(),
      results: t.results,
      prizePayouts: [],
      jackpotWinners: [],
      livePlayersSnapshot: [],
    }))
}

export function getTournamentPlayers(players: Player[]): Player[] {
  return [...players].sort((a, b) => a.sortOrder - b.sortOrder).slice(0, MAX_PLAYERS)
}

export function rowToGameState(row: {
  league_name?: string
  season_year?: number
  is_active_tournament: boolean
  is_double_tournament: boolean
  tournament_number: number
  timer_seconds_left: number
  timer_is_running: boolean
  timer_current_level: number
  timer_level_duration: number
  timer_updated_at: string
  live_players: LivePlayerRow[]
  tournaments?: unknown[]
  tournament_history?: CompletedTournamentRow[]
  active_tournament?: ActiveTournamentRow | null
  jackpot_carryover?: number
  jackpot_baseline?: number
  voting_state?: {
    closed?: boolean
    winningDateId?: string | null
    winningLocationId?: string | null
  }
  final_date?: string | null
  final_place_name?: string | null
  final_place_url?: string | null
  final_place_phone?: string | null
  final_place_address?: string | null
  updated_at: string
}): GameState {
  let tournamentHistory = (row.tournament_history ?? []).map(mapCompleted)

  if (tournamentHistory.length === 0 && Array.isArray(row.tournaments)) {
    tournamentHistory = migrateLegacyTournaments(
      row.tournaments as Parameters<typeof migrateLegacyTournaments>[0],
    )
  }

  return {
    leagueName: row.league_name ?? DEFAULT_LEAGUE_NAME,
    seasonYear: row.season_year ?? new Date().getFullYear(),
    isActiveTournament: row.is_active_tournament,
    isDoubleTournament: row.is_double_tournament,
    tournamentNumber: row.tournament_number,
    timerSecondsLeft: row.timer_seconds_left,
    timerIsRunning: row.timer_is_running,
    timerCurrentLevel: row.timer_current_level,
    timerLevelDuration: row.timer_level_duration,
    timerUpdatedAt: row.timer_updated_at,
    livePlayers: (row.live_players ?? []).map(mapLivePlayer),
    tournamentHistory,
    activeTournament: row.active_tournament ? mapActive(row.active_tournament) : null,
    jackpotCarryover: row.jackpot_carryover ?? 0,
    jackpotBaseline: row.jackpot_baseline ?? 0,
    votingState: mapVotingState(row.voting_state),
    finalDetails: mapFinalDetails(row),
    updatedAt: row.updated_at,
  }
}

export function computeVoteScore(playerVotes: Record<string, VoteWeight>): number {
  return Object.values(playerVotes).reduce((sum, w) => sum + VOTE_WEIGHTS[w], 0)
}

export function normalizeVoteType(voteType: string): 'date' | 'place' {
  return voteType === 'date' ? 'date' : 'place'
}

export function mapVoteOption(row: {
  id: string
  vote_type: string
  label: string
  url?: string | null
  sort_date?: string | null
  player_votes?: Record<string, VoteWeight>
}): VoteOption {
  return {
    id: row.id,
    voteType: normalizeVoteType(row.vote_type),
    label: row.label,
    url: row.url ?? undefined,
    sortDate: row.sort_date ?? undefined,
    playerVotes: (row.player_votes ?? {}) as Record<string, VoteWeight>,
  }
}

function mapSavedPlace(row: {
  id: string
  name: string
  url?: string | null
  phone?: string | null
  address?: string | null
  created_at: string
}): SavedPlace {
  return {
    id: row.id,
    name: row.name,
    url: row.url ?? undefined,
    phone: row.phone ?? undefined,
    address: row.address ?? undefined,
    createdAt: row.created_at,
  }
}

/** Fetch the single game-state row — use for realtime (payload.new is often partial). */
export async function fetchGameState(): Promise<GameState | null> {
  const { data, error } = await supabase
    .from('poker_game_state')
    .select('*')
    .eq('id', 1)
    .single()

  if (error || !data) return null
  return rowToGameState(data)
}

export function getSeasonTournaments(state: GameState): Tournament[] {
  return buildSeasonView(state.tournamentHistory, state.activeTournament)
}

export function computeEffectiveSecondsLeft(state: GameState): number {
  if (!state.timerIsRunning) return state.timerSecondsLeft
  const elapsed = Math.floor(
    (Date.now() - new Date(state.timerUpdatedAt).getTime()) / 1000,
  )
  return Math.max(0, state.timerSecondsLeft - elapsed)
}

export async function fetchLiveData(): Promise<{
  players: Player[]
  gameState: GameState
  votes: VoteOption[]
}> {
  const [playersRes, stateRes, votesRes] = await Promise.all([
    supabase.from('poker_players').select('*').order('sort_order'),
    supabase.from('poker_game_state').select('*').eq('id', 1).single(),
    supabase.from('poker_votes').select('*').order('created_at'),
  ])

  if (playersRes.error) throw playersRes.error

  let players: Player[] = (playersRes.data ?? []).map(mapPlayer)

  if (players.length === 0) {
    players = await seedPlayers()
  }

  if (stateRes.error) {
    await supabase.from('poker_game_state').insert({ id: 1 })
    return fetchLiveData()
  }

  let gameState = rowToGameState(stateRes.data)
  const tournamentPlayers = getTournamentPlayers(players)

  if (gameState.livePlayers.length !== tournamentPlayers.length) {
    gameState = {
      ...gameState,
      livePlayers: syncLivePlayersWithRoster(gameState.livePlayers, tournamentPlayers),
    }
    await updateGameState(gameState)
  }

  if (gameState.tournamentNumber < 1) {
    gameState = { ...gameState, tournamentNumber: 1 }
    await updateGameState(gameState)
  }

  const votes: VoteOption[] = (votesRes.data ?? []).map(mapVoteOption)

  return { players, gameState, votes }
}

export async function fetchHallOfFameData(): Promise<{
  seasonArchives: SeasonArchiveEntry[]
  jackpotHistory: JackpotHistoryEntry[]
}> {
  const [archivesRes, jackpotRes] = await Promise.all([
    supabase.from('poker_season_archive').select('*').order('ended_at', { ascending: false }),
    supabase.from('poker_jackpot_history').select('*').order('won_at', { ascending: false }),
  ])

  const seasonArchives: SeasonArchiveEntry[] = archivesRes.error
    ? []
    : (archivesRes.data ?? []).map((a) => ({
        id: a.id,
        seasonLabel: a.season_label,
        endedAt: a.ended_at,
        topPlayers: a.top_players ?? [],
        standingsSnapshot: mapStandingsSnapshot(a.standings_snapshot),
      }))

  const jackpotHistory: JackpotHistoryEntry[] = jackpotRes.error
    ? []
    : (jackpotRes.data ?? []).map((j) => ({
        id: j.id,
        seasonSlot: j.season_slot,
        tournamentMonth: j.tournament_month,
        playerId: j.player_id ?? '',
        playerName: j.player_name,
        hand: j.hand,
        amount: j.amount,
        wonAt: j.won_at,
      }))

  return { seasonArchives, jackpotHistory }
}

/** @deprecated Use fetchLiveData + fetchHallOfFameData separately. */
export async function fetchAllData(): Promise<{
  players: Player[]
  gameState: GameState
  votes: VoteOption[]
  seasonArchives: SeasonArchiveEntry[]
  jackpotHistory: JackpotHistoryEntry[]
}> {
  const [live, hallOfFame] = await Promise.all([fetchLiveData(), fetchHallOfFameData()])
  return { ...live, ...hallOfFame }
}

async function seedPlayers(): Promise<Player[]> {
  const rows = DEFAULT_PLAYERS.map((name, i) => ({ name, sort_order: i }))
  const { data, error } = await supabase.from('poker_players').insert(rows).select()
  if (error) throw error
  return (data ?? []).map(mapPlayer)
}

export function generateVotingToken(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 10)
}

export async function resetPlayerVotingToken(playerId: string): Promise<string> {
  const newToken = generateVotingToken()
  const { data, error } = await supabase
    .from('poker_players')
    .update({ voting_token: newToken })
    .eq('id', playerId)
    .select('voting_token')
    .single()

  if (error) throw error
  return data.voting_token
}

export function buildFreshLivePlayers(players: Player[]): LivePlayerState[] {
  return getTournamentPlayers(players).map((p) => ({
    playerId: p.id,
    paidEntry: true,
    paidJackpot: true,
    rebuys: 0,
    eliminated: false,
    placement: null,
    hitPoker: false,
    hitPostupka: false,
  }))
}

export function syncLivePlayersWithRoster(
  existing: LivePlayerState[],
  players: Player[],
): LivePlayerState[] {
  const roster = getTournamentPlayers(players)
  const byId = Object.fromEntries(existing.map((p) => [p.playerId, p]))
  return roster.map(
    (p) =>
      byId[p.id] ?? {
        playerId: p.id,
        paidEntry: true,
        paidJackpot: true,
        rebuys: 0,
        eliminated: false,
        placement: null,
        hitPoker: false,
        hitPostupka: false,
      },
  )
}

export async function updateGameState(state: GameState): Promise<void> {
  const now = new Date().toISOString()
  const seasonView = buildSeasonView(state.tournamentHistory, state.activeTournament)

  const { error } = await supabase
    .from('poker_game_state')
    .update({
      league_name: state.leagueName,
      season_year: state.seasonYear,
      is_active_tournament: state.isActiveTournament,
      is_double_tournament: state.isDoubleTournament,
      tournament_number: state.tournamentNumber,
      timer_seconds_left: state.timerSecondsLeft,
      timer_is_running: state.timerIsRunning,
      timer_current_level: state.timerCurrentLevel,
      timer_level_duration: state.timerLevelDuration,
      timer_updated_at: state.timerUpdatedAt,
      live_players: toLivePlayerRows(state.livePlayers),
      tournament_history: toHistoryRows(state.tournamentHistory),
      active_tournament: state.activeTournament,
      tournaments: seasonView,
      jackpot_carryover: state.jackpotCarryover,
      jackpot_baseline: state.jackpotBaseline,
      voting_state: state.votingState,
      final_date: state.finalDetails.date,
      final_place_name: state.finalDetails.placeName,
      final_place_url: state.finalDetails.placeUrl,
      final_place_phone: state.finalDetails.placePhone,
      final_place_address: state.finalDetails.placeAddress,
      updated_at: now,
    })
    .eq('id', 1)

  if (error) throw error
}

export async function upsertPlayer(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('poker_players').update({ name }).eq('id', id)
  if (error) throw error
}

export async function addPlayer(name: string, sortOrder: number): Promise<Player> {
  if (sortOrder >= MAX_PLAYERS) {
    throw new Error(`Maximum ${MAX_PLAYERS} hráčů v turnaji`)
  }
  const { data, error } = await supabase
    .from('poker_players')
    .insert({ name, sort_order: sortOrder })
    .select()
    .single()
  if (error) throw error
  return mapPlayer(data)
}

export async function deletePlayer(playerId: string): Promise<void> {
  const { error } = await supabase.from('poker_players').delete().eq('id', playerId)
  if (error) throw error
}

export async function castWeightedVote(
  voteId: string,
  playerId: string,
  weight: VoteWeight,
): Promise<void> {
  const { data, error } = await supabase
    .from('poker_votes')
    .select('player_votes')
    .eq('id', voteId)
    .single()
  if (error) throw error

  const playerVotes = {
    ...((data?.player_votes ?? {}) as Record<string, VoteWeight>),
    [playerId]: weight,
  }

  const { error: updateError } = await supabase
    .from('poker_votes')
    .update({ player_votes: playerVotes, votes_count: computeVoteScore(playerVotes) })
    .eq('id', voteId)
  if (updateError) throw updateError
}

export async function fetchSavedPlaces(): Promise<SavedPlace[]> {
  const { data, error } = await supabase
    .from('poker_saved_places')
    .select('*')
    .order('name')

  if (error) throw error
  return (data ?? []).map(mapSavedPlace)
}

export async function insertSavedPlace(input: {
  name: string
  url?: string
  phone?: string
  address?: string
}): Promise<SavedPlace> {
  const { data, error } = await supabase
    .from('poker_saved_places')
    .insert({
      name: input.name.trim(),
      url: input.url?.trim() || null,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
    })
    .select()
    .single()

  if (error) throw error
  return mapSavedPlace(data)
}

export async function addVoteOption(
  voteType: 'date' | 'place',
  label: string,
  options?: { sortDate?: string; url?: string },
): Promise<void> {
  const { error } = await supabase.from('poker_votes').insert({
    vote_type: voteType,
    label,
    url: options?.url?.trim() || null,
    votes_count: 0,
    player_votes: {},
    sort_date: options?.sortDate ?? null,
  })
  if (error) throw error
}

export async function suggestPlaceOption(
  name: string,
  url?: string,
): Promise<void> {
  await addVoteOption('place', name.trim(), { url: url?.trim() })
}

/**
 * Deletes a single voting option (date or place).
 * Player votes for this option live in the same row's `player_votes` JSONB
 * column, so removing the row removes all cast votes for it too — no
 * separate votes table or foreign key cleanup is needed.
 */
export async function deleteVoteOption(optionId: string): Promise<void> {
  const { error } = await supabase.from('poker_votes').delete().eq('id', optionId)
  if (error) throw error
}

/** Finds a saved place matching a winning vote option's label (case-insensitive). */
function matchSavedPlace(
  label: string | undefined,
  savedPlaces: SavedPlace[],
): SavedPlace | undefined {
  if (!label) return undefined
  const needle = label.trim().toLowerCase()
  return savedPlaces.find((p) => p.name.trim().toLowerCase() === needle)
}

export async function closeVoting(
  dateVotes: VoteOption[],
  placeVotes: VoteOption[],
  savedPlaces: SavedPlace[] = [],
): Promise<{ votingState: VotingState; finalDetails: FinalPokerDetails }> {
  const bestDate = [...dateVotes].sort(
    (a, b) => computeVoteScore(b.playerVotes) - computeVoteScore(a.playerVotes),
  )[0]
  const bestPlace = [...placeVotes].sort(
    (a, b) => computeVoteScore(b.playerVotes) - computeVoteScore(a.playerVotes),
  )[0]

  const votingState: VotingState = {
    closed: true,
    winningDateId: bestDate?.id ?? null,
    winningLocationId: bestPlace?.id ?? null,
  }

  const matchedSaved = matchSavedPlace(bestPlace?.label, savedPlaces)

  const finalDetails: FinalPokerDetails = {
    date: bestDate?.label ?? null,
    placeName: bestPlace?.label ?? null,
    placeUrl: bestPlace?.url ?? matchedSaved?.url ?? null,
    placePhone: matchedSaved?.phone ?? null,
    placeAddress: matchedSaved?.address ?? null,
  }

  const { error } = await supabase
    .from('poker_game_state')
    .update({
      voting_state: votingState,
      final_date: finalDetails.date,
      final_place_name: finalDetails.placeName,
      final_place_url: finalDetails.placeUrl,
      final_place_phone: finalDetails.placePhone,
      final_place_address: finalDetails.placeAddress,
    })
    .eq('id', 1)
  if (error) throw error

  return { votingState, finalDetails }
}

export async function resetVotes(): Promise<void> {
  const { error: deleteError } = await supabase
    .from('poker_votes')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000')
  if (deleteError) throw deleteError

  const votingState: VotingState = {
    closed: false,
    winningDateId: null,
    winningLocationId: null,
  }
  const { error } = await supabase
    .from('poker_game_state')
    .update({
      voting_state: votingState,
      final_date: null,
      final_place_name: null,
      final_place_url: null,
      final_place_phone: null,
      final_place_address: null,
    })
    .eq('id', 1)
  if (error) throw error
}

export { EMPTY_FINAL_DETAILS }

export function createActiveTournament(seasonSlot: number, isDouble: boolean): ActiveTournament {
  return {
    seasonSlot,
    isDouble,
    results: [],
    jackpotClaims: [],
  }
}

export function upsertActiveElimination(
  active: ActiveTournament,
  livePlayers: LivePlayerState[],
  isDouble: boolean,
): ActiveTournament {
  return {
    ...active,
    results: recalculateActiveResults(livePlayers, isDouble),
  }
}

export function removeActiveElimination(
  active: ActiveTournament,
  livePlayers: LivePlayerState[],
  isDouble: boolean,
): ActiveTournament {
  return {
    ...active,
    results: recalculateActiveResults(livePlayers, isDouble),
  }
}

export function syncJackpotClaims(livePlayers: LivePlayerState[]): {
  playerId: string
  hand: JackpotHand
}[] {
  const claims: { playerId: string; hand: JackpotHand }[] = []
  for (const p of livePlayers) {
    if (p.hitPostupka) claims.push({ playerId: p.playerId, hand: 'postupka' })
    if (p.hitPoker) claims.push({ playerId: p.playerId, hand: 'poker' })
  }
  return claims
}

export function updateHistoricalPoints(
  history: CompletedTournament[],
  seasonSlot: number,
  playerId: string,
  points: number,
): CompletedTournament[] {
  return history.map((t) => {
    if (t.seasonSlot !== seasonSlot) return t
    const filtered = t.results.filter((r) => r.playerId !== playerId)
    if (points <= 0) return { ...t, results: filtered }
    const placement = t.isDouble
      ? Math.max(1, 11 - Math.round(points / 2))
      : Math.max(1, 11 - points)
    return {
      ...t,
      results: [...filtered, { playerId, placement, points }],
    }
  })
}

export async function archiveSeason(
  seasonLabel: string,
  topPlayers: SeasonArchiveEntry['topPlayers'],
  standingsSnapshot: SeasonArchiveEntry['standingsSnapshot'] = null,
): Promise<void> {
  const { error } = await supabase.from('poker_season_archive').insert({
    season_label: seasonLabel,
    top_players: topPlayers,
    standings_snapshot: standingsSnapshot,
  })
  if (error) throw error
}

export function buildStandingsSnapshot(
  standings: ReturnType<typeof calculateStandings>,
  tournaments: Tournament[],
  games: CompletedTournament[] = [],
): SeasonArchiveEntry['standingsSnapshot'] {
  return {
    tournaments: tournaments.map((t) => ({
      id: t.id,
      month: t.month,
      isDouble: t.isDouble,
      completed: t.completed,
    })),
    rows: standings.map((s) => ({
      playerId: s.player.id,
      name: s.player.name,
      tournamentPoints: s.tournamentPoints,
      countedIndices: [...s.countedIndices],
      totalScore: s.totalScore,
      pointDeficit: s.pointDeficit,
      unpaidFlags: tournaments.map((t) => {
        const result = t.results.find((r) => r.playerId === s.player.id)
        return Boolean(result?.unpaidEntry)
      }),
    })),
    games,
  }
}

export async function logJackpotHistory(
  winners: CompletedTournament['jackpotWinners'],
  seasonSlot: number,
  tournamentMonth: string,
  playerNames: Record<string, string>,
): Promise<void> {
  if (winners.length === 0) return
  const rows = winners.map((w) => ({
    season_slot: seasonSlot,
    tournament_month: tournamentMonth,
    player_id: w.playerId,
    player_name: playerNames[w.playerId] ?? 'Neznámý hráč',
    hand: w.hand,
    amount: w.amount,
  }))
  const { error } = await supabase.from('poker_jackpot_history').insert(rows)
  if (error) throw error
}

export async function prepareNewSeason(
  state: GameState,
  roster: Player[],
): Promise<GameState> {
  const preservedJackpot = state.jackpotCarryover + state.jackpotBaseline
  const tournaments = buildSeasonView(state.tournamentHistory, state.activeTournament)
  const standings = calculateStandings(getTournamentPlayers(roster), tournaments)
  const topPlayers = standings.slice(0, 3).map((s, i) => ({
    rank: i + 1,
    playerId: s.player.id,
    name: s.player.name,
    points: s.totalScore,
  }))
  const standingsSnapshot = buildStandingsSnapshot(
    standings,
    tournaments,
    state.tournamentHistory,
  )

  if (topPlayers.length > 0 || (standingsSnapshot?.rows && standingsSnapshot.rows.length > 0)) {
    await archiveSeason(
      `Sezóna ${state.seasonYear}`,
      topPlayers,
      standingsSnapshot,
    )
  }

  return {
    ...state,
    seasonYear: state.seasonYear + 1,
    isActiveTournament: false,
    isDoubleTournament: false,
    tournamentNumber: 1,
    tournamentHistory: [],
    activeTournament: null,
    livePlayers: buildFreshLivePlayers(roster),
    jackpotCarryover: preservedJackpot,
    jackpotBaseline: 0,
    timerCurrentLevel: 1,
    timerSecondsLeft: state.timerLevelDuration,
    timerIsRunning: false,
    timerUpdatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export function prepareStartTournament(
  state: GameState,
  roster: Player[],
  isDouble: boolean,
): GameState {
  const seasonSlot = getNextSeasonSlot(state.tournamentHistory, state.tournamentNumber)
  if (state.tournamentHistory.some((h) => h.seasonSlot === seasonSlot)) {
    throw new Error(`Turnaj pro slot ${seasonSlot} je již dokončen`)
  }

  return {
    ...state,
    isActiveTournament: true,
    isDoubleTournament: isDouble,
    tournamentNumber: seasonSlot,
    activeTournament: createActiveTournament(seasonSlot, isDouble),
    livePlayers: buildFreshLivePlayers(roster),
    timerCurrentLevel: 1,
    timerSecondsLeft: state.timerLevelDuration,
    timerIsRunning: false,
    timerUpdatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export function prepareAbortActive(state: GameState, roster: Player[]): GameState {
  return {
    ...state,
    isActiveTournament: false,
    isDoubleTournament: false,
    activeTournament: null,
    livePlayers: buildFreshLivePlayers(roster),
    timerCurrentLevel: 1,
    timerSecondsLeft: state.timerLevelDuration,
    timerIsRunning: false,
    timerUpdatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

async function collectFullStateSnapshot(): Promise<StateBackupPayload> {
  const [
    gameStateRes,
    playersRes,
    votesRes,
    placesRes,
    archiveRes,
    jackpotRes,
  ] = await Promise.all([
    supabase.from('poker_game_state').select('*').eq('id', 1).single(),
    supabase.from('poker_players').select('*').order('sort_order'),
    supabase.from('poker_votes').select('*').order('created_at'),
    supabase.from('poker_saved_places').select('*').order('created_at'),
    supabase.from('poker_season_archive').select('*').order('ended_at'),
    supabase.from('poker_jackpot_history').select('*').order('won_at'),
  ])

  if (gameStateRes.error || !gameStateRes.data) {
    throw gameStateRes.error ?? new Error('Nelze načíst game state pro zálohu')
  }
  if (playersRes.error) throw playersRes.error
  if (votesRes.error) throw votesRes.error
  if (placesRes.error) throw placesRes.error
  if (archiveRes.error) throw archiveRes.error
  if (jackpotRes.error) throw jackpotRes.error

  return {
    version: 1,
    game_state: gameStateRes.data as unknown as Record<string, unknown>,
    players: (playersRes.data ?? []) as unknown as Record<string, unknown>[],
    votes: (votesRes.data ?? []) as unknown as Record<string, unknown>[],
    saved_places: (placesRes.data ?? []) as unknown as Record<string, unknown>[],
    season_archive: (archiveRes.data ?? []) as unknown as Record<string, unknown>[],
    jackpot_history: (jackpotRes.data ?? []) as unknown as Record<string, unknown>[],
  }
}

function mapStateBackup(row: {
  id: string
  created_at: string
  tournament_id: number
  tournament_name: string
  payload: Record<string, unknown>
}): StateBackup {
  return {
    id: row.id,
    createdAt: row.created_at,
    tournamentId: row.tournament_id,
    tournamentName: row.tournament_name,
    payload: row.payload as unknown as StateBackupPayload,
  }
}

/** Snapshot all live tables after a tournament is finalized. */
export async function createTournamentBackup(
  tournamentId: number,
  tournamentName: string,
): Promise<StateBackup> {
  const payload = await collectFullStateSnapshot()
  const { data, error } = await supabase
    .from('poker_state_backups')
    .insert({
      tournament_id: tournamentId,
      tournament_name: tournamentName,
      payload: payload as unknown as Record<string, unknown>,
    })
    .select('*')
    .single()

  if (error || !data) throw error ?? new Error('Záloha se nepodařila uložit')
  return mapStateBackup(data)
}

export async function listStateBackups(): Promise<StateBackup[]> {
  const { data, error } = await supabase
    .from('poker_state_backups')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(mapStateBackup)
}

async function replaceTableRows(
  table:
    | 'poker_players'
    | 'poker_votes'
    | 'poker_saved_places'
    | 'poker_season_archive'
    | 'poker_jackpot_history',
  rows: Record<string, unknown>[],
): Promise<void> {
  const { error: deleteError } = await supabase
    .from(table)
    .delete()
    .not('id', 'is', null)

  if (deleteError) throw deleteError
  if (rows.length === 0) return

  const { error: insertError } = await supabase.from(table).insert(rows as never)
  if (insertError) throw insertError
}

/** Overwrite live DB tables with a backup payload (emergency restore). */
export async function restoreStateBackup(backupId: string): Promise<void> {
  const { data, error } = await supabase
    .from('poker_state_backups')
    .select('*')
    .eq('id', backupId)
    .single()

  if (error || !data) throw error ?? new Error('Záloha nenalezena')

  const payload = data.payload as unknown as StateBackupPayload
  if (!payload?.game_state || payload.version !== 1) {
    throw new Error('Neplatný formát zálohy')
  }

  const gs = { ...payload.game_state }
  delete gs.id

  const { error: stateError } = await supabase
    .from('poker_game_state')
    .update({
      ...gs,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', 1)

  if (stateError) throw stateError

  await replaceTableRows('poker_players', payload.players ?? [])
  await replaceTableRows('poker_votes', payload.votes ?? [])
  await replaceTableRows('poker_saved_places', payload.saved_places ?? [])
  await replaceTableRows('poker_season_archive', payload.season_archive ?? [])
  await replaceTableRows('poker_jackpot_history', payload.jackpot_history ?? [])
}

export { getNextSeasonSlot, CZECH_MONTHS }
