import type { VoteWeight, JackpotHand } from './index'

export interface LivePlayerRow {
  playerId: string
  paidEntry: boolean
  paidJackpot: boolean
  rebuys: number
  eliminated: boolean
  placement: number | null
  hitPoker?: boolean
  hitPostupka?: boolean
}

export interface TournamentResultRow {
  playerId: string
  placement: number | null
  points: number
  unpaidEntry?: boolean
}

export interface PrizePayoutRow {
  place: 1 | 2 | 3
  playerId: string
  amount: number
}

export interface JackpotWinnerRow {
  playerId: string
  hand: JackpotHand
  amount: number
}

export interface CompletedTournamentRow {
  seasonSlot: number
  month: string
  isDouble: boolean
  completedAt: string
  results: TournamentResultRow[]
  prizePayouts: PrizePayoutRow[]
  jackpotWinners: JackpotWinnerRow[]
  livePlayersSnapshot: LivePlayerRow[]
}

export interface ActiveTournamentRow {
  seasonSlot: number
  isDouble: boolean
  results: TournamentResultRow[]
  jackpotClaims: { playerId: string; hand: JackpotHand }[]
}

type PokerPlayersRow = {
  id: string
  name: string
  sort_order: number
  voting_token: string
  created_at: string
}

type PokerGameStateRow = {
  id: number
  league_name: string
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
  tournaments: unknown[]
  tournament_history: CompletedTournamentRow[]
  active_tournament: ActiveTournamentRow | null
  jackpot_carryover: number
  jackpot_baseline: number
  voting_state?: {
    closed: boolean
    winningDateId: string | null
    winningLocationId: string | null
  }
  final_date?: string | null
  final_place_name?: string | null
  final_place_url?: string | null
  final_place_phone?: string | null
  final_place_address?: string | null
  updated_at: string
}

type PokerVotesRow = {
  id: string
  vote_type: 'date' | 'place' | 'location'
  label: string
  url?: string | null
  votes_count: number
  player_votes: Record<string, VoteWeight>
  sort_date?: string | null
  created_at: string
}

type PokerSavedPlacesRow = {
  id: string
  name: string
  url: string | null
  phone: string | null
  address: string | null
  created_at: string
}

type PokerSeasonArchiveRow = {
  id: string
  season_label: string
  ended_at: string
  top_players: {
    rank: number
    playerId: string
    name: string
    points: number
  }[]
  standings_snapshot: {
    tournaments: {
      id: number
      month: string
      isDouble: boolean
      completed: boolean
    }[]
    rows: {
      playerId: string
      name: string
      tournamentPoints: number[]
      countedIndices: number[]
      totalScore: number
      pointDeficit: number
      unpaidFlags: boolean[]
    }[]
    games?: CompletedTournamentRow[]
  } | null
}

type PokerJackpotHistoryRow = {
  id: string
  season_slot: number
  tournament_month: string
  player_id: string | null
  player_name: string
  hand: 'poker' | 'postupka'
  amount: number
  won_at: string
}

type PokerStateBackupsRow = {
  id: string
  created_at: string
  tournament_id: number
  tournament_name: string
  payload: Record<string, unknown>
}

export type Database = {
  public: {
    Tables: {
      poker_players: {
        Row: PokerPlayersRow
        Insert: {
          id?: string
          name: string
          sort_order?: number
          voting_token?: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          sort_order?: number
          voting_token?: string
          created_at?: string
        }
        Relationships: []
      }
      poker_game_state: {
        Row: PokerGameStateRow
        Insert: {
          id?: number
          league_name?: string
          season_year?: number
          is_active_tournament?: boolean
          is_double_tournament?: boolean
          tournament_number?: number
          timer_seconds_left?: number
          timer_is_running?: boolean
          timer_current_level?: number
          timer_level_duration?: number
          timer_updated_at?: string
          live_players?: LivePlayerRow[]
          tournaments?: unknown[]
          tournament_history?: CompletedTournamentRow[]
          active_tournament?: ActiveTournamentRow | null
          jackpot_carryover?: number
          jackpot_baseline?: number
          voting_state?: PokerGameStateRow['voting_state']
          final_date?: string | null
          final_place_name?: string | null
          final_place_url?: string | null
          final_place_phone?: string | null
          final_place_address?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          league_name?: string
          season_year?: number
          is_active_tournament?: boolean
          is_double_tournament?: boolean
          tournament_number?: number
          timer_seconds_left?: number
          timer_is_running?: boolean
          timer_current_level?: number
          timer_level_duration?: number
          timer_updated_at?: string
          live_players?: LivePlayerRow[]
          tournaments?: unknown[]
          tournament_history?: CompletedTournamentRow[]
          active_tournament?: ActiveTournamentRow | null
          jackpot_carryover?: number
          jackpot_baseline?: number
          voting_state?: PokerGameStateRow['voting_state']
          final_date?: string | null
          final_place_name?: string | null
          final_place_url?: string | null
          final_place_phone?: string | null
          final_place_address?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      poker_votes: {
        Row: PokerVotesRow
        Insert: {
          id?: string
          vote_type: 'date' | 'place' | 'location'
          label: string
          url?: string | null
          votes_count?: number
          player_votes?: Record<string, VoteWeight>
          sort_date?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          vote_type?: 'date' | 'place' | 'location'
          label?: string
          url?: string | null
          votes_count?: number
          player_votes?: Record<string, VoteWeight>
          sort_date?: string | null
          created_at?: string
        }
        Relationships: []
      }
      poker_saved_places: {
        Row: PokerSavedPlacesRow
        Insert: {
          id?: string
          name: string
          url?: string | null
          phone?: string | null
          address?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          url?: string | null
          phone?: string | null
          address?: string | null
          created_at?: string
        }
        Relationships: []
      }
      poker_season_archive: {
        Row: PokerSeasonArchiveRow
        Insert: {
          id?: string
          season_label: string
          ended_at?: string
          top_players: PokerSeasonArchiveRow['top_players']
          standings_snapshot?: PokerSeasonArchiveRow['standings_snapshot']
        }
        Update: {
          id?: string
          season_label?: string
          ended_at?: string
          top_players?: PokerSeasonArchiveRow['top_players']
          standings_snapshot?: PokerSeasonArchiveRow['standings_snapshot']
        }
        Relationships: []
      }
      poker_jackpot_history: {
        Row: PokerJackpotHistoryRow
        Insert: {
          id?: string
          season_slot: number
          tournament_month: string
          player_id?: string | null
          player_name: string
          hand: 'poker' | 'postupka'
          amount?: number
          won_at?: string
        }
        Update: {
          id?: string
          season_slot?: number
          tournament_month?: string
          player_id?: string | null
          player_name?: string
          hand?: 'poker' | 'postupka'
          amount?: number
          won_at?: string
        }
        Relationships: []
      }
      poker_state_backups: {
        Row: PokerStateBackupsRow
        Insert: {
          id?: string
          created_at?: string
          tournament_id: number
          tournament_name: string
          payload: Record<string, unknown>
        }
        Update: {
          id?: string
          created_at?: string
          tournament_id?: number
          tournament_name?: string
          payload?: Record<string, unknown>
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
