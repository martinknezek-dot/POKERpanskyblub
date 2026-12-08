import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import {
  fetchGameState,
  fetchHallOfFameData,
  fetchLiveData,
  mapPlayer,
  mapVoteOption,
  updateGameState,
} from '../services/pokerApi'
import type {
  GameState,
  Player,
  VoteOption,
  VoteWeight,
  SeasonArchiveEntry,
  JackpotHistoryEntry,
} from '../types'

const REALTIME_CHANNEL_NAME = 'poker-realtime'

/** Debounce window so Strict Mode unmount→remount keeps the same channel alive. */
const CHANNEL_RELEASE_DELAY_MS = 150

export type RealtimeStatus = 'connecting' | 'subscribed' | 'error' | 'closed'

function mapSubscribeStatus(status: string): RealtimeStatus {
  switch (status) {
    case 'SUBSCRIBED':
      return 'subscribed'
    case 'TIMED_OUT':
    case 'CHANNEL_ERROR':
      return 'error'
    case 'CLOSED':
      return 'closed'
    default:
      return 'connecting'
  }
}

function mapVoteRow(v: {
  id: string
  vote_type: string
  label: string
  url?: string | null
  sort_date?: string | null
  player_votes?: Record<string, VoteWeight>
}): VoteOption {
  return mapVoteOption(v)
}

// --- Module-level singleton channel (survives React Strict Mode remounts) ---

let sharedChannel: RealtimeChannel | null = null
let channelRefCount = 0
let channelReleaseTimer: ReturnType<typeof setTimeout> | null = null

let onGameStateEvent: () => void = () => {}
let onPlayersEvent: () => void = () => {}
let onVotesEvent: () => void = () => {}
let onRealtimeStatusChange: (status: RealtimeStatus) => void = () => {}
let currentRealtimeStatus: RealtimeStatus = 'connecting'

function notifyRealtimeStatus(status: RealtimeStatus): void {
  currentRealtimeStatus = status
  onRealtimeStatusChange(status)
}

function createSharedChannel(): RealtimeChannel {
  notifyRealtimeStatus('connecting')

  const channel = supabase
    .channel(REALTIME_CHANNEL_NAME)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'poker_game_state' },
      () => {
        onGameStateEvent()
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'poker_players' },
      () => {
        onPlayersEvent()
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'poker_votes' },
      () => {
        onVotesEvent()
      },
    )
    .subscribe((status) => {
      notifyRealtimeStatus(mapSubscribeStatus(status))
    })

  return channel
}

function acquireSharedChannel(): void {
  if (channelReleaseTimer) {
    clearTimeout(channelReleaseTimer)
    channelReleaseTimer = null
  }

  channelRefCount += 1

  if (!sharedChannel) {
    sharedChannel = createSharedChannel()
  }
}

function releaseSharedChannel(): void {
  channelRefCount -= 1

  if (channelRefCount > 0) return

  channelReleaseTimer = setTimeout(() => {
    if (channelRefCount <= 0 && sharedChannel) {
      void supabase.removeChannel(sharedChannel)
      sharedChannel = null
      notifyRealtimeStatus('closed')
    }
    channelReleaseTimer = null
  }, CHANNEL_RELEASE_DELAY_MS)
}

// --- Hook ---

export function usePokerSync() {
  const [players, setPlayers] = useState<Player[]>([])
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [votes, setVotes] = useState<VoteOption[]>([])
  const [seasonArchives, setSeasonArchives] = useState<SeasonArchiveEntry[]>([])
  const [jackpotHistory, setJackpotHistory] = useState<JackpotHistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [hallOfFameLoading, setHallOfFameLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>('connecting')

  const refreshGameStateRef = useRef<() => Promise<void>>(async () => {})
  const refreshPlayersRef = useRef<() => Promise<void>>(async () => {})
  const refreshVotesRef = useRef<() => Promise<void>>(async () => {})

  const loadLive = useCallback(async () => {
    try {
      const data = await fetchLiveData()
      setPlayers(data.players)
      setGameState(data.gameState)
      setVotes(data.votes)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chyba načítání dat')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadHallOfFame = useCallback(async () => {
    setHallOfFameLoading(true)
    try {
      const data = await fetchHallOfFameData()
      setSeasonArchives(data.seasonArchives)
      setJackpotHistory(data.jackpotHistory)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chyba načítání síně slávy')
    } finally {
      setHallOfFameLoading(false)
    }
  }, [])

  const refreshGameState = useCallback(async () => {
    const next = await fetchGameState()
    if (next) setGameState(next)
  }, [])

  const refreshPlayers = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('poker_players')
      .select('*')
      .order('sort_order')

    if (fetchError) return
    if (!data) return

    setPlayers(
      data.map(mapPlayer),
    )
  }, [])

  const refreshVotes = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('poker_votes')
      .select('*')
      .order('created_at')

    if (fetchError) return
    if (!data) return

    setVotes(data.map(mapVoteRow))
  }, [])

  refreshGameStateRef.current = refreshGameState
  refreshPlayersRef.current = refreshPlayers
  refreshVotesRef.current = refreshVotes

  useEffect(() => {
    loadLive()
  }, [loadLive])

  useEffect(() => {
    onGameStateEvent = () => {
      void refreshGameStateRef.current()
    }
    onPlayersEvent = () => {
      void refreshPlayersRef.current()
    }
    onVotesEvent = () => {
      void refreshVotesRef.current()
    }
    onRealtimeStatusChange = (status) => {
      setRealtimeStatus(status)
    }

    acquireSharedChannel()
    setRealtimeStatus(currentRealtimeStatus)

    return () => {
      onRealtimeStatusChange = () => {}
      releaseSharedChannel()
    }
  }, [])

  const persistGameState = useCallback(async (next: GameState) => {
    setGameState(next)
    try {
      await updateGameState(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chyba ukládání')
      const recovered = await fetchGameState()
      if (recovered) setGameState(recovered)
    }
  }, [])

  return {
    players,
    setPlayers,
    gameState,
    setGameState,
    votes,
    setVotes,
    seasonArchives,
    jackpotHistory,
    loading,
    hallOfFameLoading,
    error,
    realtimeStatus,
    reload: loadLive,
    loadHallOfFame,
    persistGameState,
  }
}
