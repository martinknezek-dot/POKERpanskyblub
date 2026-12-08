export type TabId = 'dashboard' | 'live' | 'admin' | 'voting' | 'halloffame' | 'stats'

export type VoteWeight = 'yes' | 'maybe' | 'no'
export type JackpotHand = 'poker' | 'postupka'

export const VOTE_WEIGHTS: Record<VoteWeight, number> = {
  yes: 2,
  maybe: 1,
  no: 0,
}

export const MAX_PLAYERS = 10
export const DEFAULT_LEAGUE_NAME = 'Firemní Pokerová Liga'

export interface Player {
  id: string
  name: string
  sortOrder: number
  votingToken: string
}

export interface LivePlayerState {
  playerId: string
  paidEntry: boolean
  paidJackpot: boolean
  rebuys: number
  eliminated: boolean
  placement: number | null
  hitPoker: boolean
  hitPostupka: boolean
}

export interface TournamentResult {
  playerId: string
  placement: number | null
  points: number
  unpaidEntry?: boolean
}

export interface Tournament {
  id: number
  month: string
  isDouble: boolean
  completed: boolean
  results: TournamentResult[]
}

export interface PrizePayout {
  place: 1 | 2 | 3
  playerId: string
  amount: number
}

export interface JackpotWinnerRecord {
  playerId: string
  hand: JackpotHand
  amount: number
}

export interface CompletedTournament {
  seasonSlot: number
  month: string
  isDouble: boolean
  completedAt: string
  results: TournamentResult[]
  prizePayouts: PrizePayout[]
  jackpotWinners: JackpotWinnerRecord[]
  livePlayersSnapshot: LivePlayerState[]
}

export interface ActiveTournament {
  seasonSlot: number
  isDouble: boolean
  results: TournamentResult[]
  jackpotClaims: { playerId: string; hand: JackpotHand }[]
}

export interface VoteOption {
  id: string
  voteType: 'date' | 'place'
  label: string
  url?: string
  sortDate?: string
  playerVotes: Record<string, VoteWeight>
}

export interface SavedPlace {
  id: string
  name: string
  url?: string
  phone?: string
  address?: string
  createdAt: string
}

export interface VotingState {
  closed: boolean
  winningDateId: string | null
  winningLocationId: string | null
}

/**
 * Player-facing "confirmed" poker plan. Populated automatically from the
 * voting winners when voting closes, and freely editable afterwards by the
 * admin via the manual override form. All fields null = nothing confirmed yet.
 */
export interface FinalPokerDetails {
  date: string | null
  placeName: string | null
  placeUrl: string | null
  placePhone: string | null
  placeAddress: string | null
}

export const EMPTY_FINAL_DETAILS: FinalPokerDetails = {
  date: null,
  placeName: null,
  placeUrl: null,
  placePhone: null,
  placeAddress: null,
}

export interface SeasonArchiveStandingRow {
  playerId: string
  name: string
  tournamentPoints: number[]
  countedIndices: number[]
  totalScore: number
  pointDeficit: number
  unpaidFlags: boolean[]
}

export interface SeasonArchiveStandingsSnapshot {
  tournaments: {
    id: number
    month: string
    isDouble: boolean
    completed: boolean
  }[]
  rows: SeasonArchiveStandingRow[]
  /** Full completed tournaments for all-time stats (present on archives created after v10+). */
  games?: CompletedTournament[]
}

export interface SeasonArchiveEntry {
  id: string
  seasonLabel: string
  endedAt: string
  topPlayers: { rank: number; playerId: string; name: string; points: number }[]
  standingsSnapshot: SeasonArchiveStandingsSnapshot | null
}

export interface JackpotHistoryEntry {
  id: string
  seasonSlot: number
  tournamentMonth: string
  playerId: string
  playerName: string
  hand: JackpotHand
  amount: number
  wonAt: string
}

export interface GameState {
  leagueName: string
  seasonYear: number
  isActiveTournament: boolean
  isDoubleTournament: boolean
  tournamentNumber: number
  timerSecondsLeft: number
  timerIsRunning: boolean
  timerCurrentLevel: number
  timerLevelDuration: number
  timerUpdatedAt: string
  livePlayers: LivePlayerState[]
  tournamentHistory: CompletedTournament[]
  activeTournament: ActiveTournament | null
  jackpotCarryover: number
  jackpotBaseline: number
  votingState: VotingState
  finalDetails: FinalPokerDetails
  updatedAt: string
}

export const ADMIN_PIN =
  (import.meta.env.VITE_ADMIN_PASSWORD as string | undefined)?.trim() || '1234'
export const CZECH_MONTHS = [
  'Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
  'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec',
]
/** Fixed 3-letter Czech month labels for standings headers (avoids slice/translate glitches). */
export const CZECH_MONTH_SHORT = [
  'Led', 'Úno', 'Bře', 'Dub', 'Kvě', 'Čer',
  'Čec', 'Srp', 'Zář', 'Říj', 'Lis', 'Pro',
] as const

/** Full DB snapshot stored in poker_state_backups.payload */
export interface StateBackupPayload {
  version: 1
  game_state: Record<string, unknown>
  players: Record<string, unknown>[]
  votes: Record<string, unknown>[]
  saved_places: Record<string, unknown>[]
  season_archive: Record<string, unknown>[]
  jackpot_history: Record<string, unknown>[]
}

export interface StateBackup {
  id: string
  createdAt: string
  tournamentId: number
  tournamentName: string
  payload: StateBackupPayload
}
