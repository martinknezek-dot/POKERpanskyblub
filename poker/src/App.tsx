import { useCallback, useEffect, useRef, useState } from 'react'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import LiveTournament from './components/LiveTournament'
import AdminPanel from './components/AdminPanel'
import VotingSystem from './components/VotingSystem'
import HallOfFame from './components/HallOfFame'
import Statistics from './components/Statistics'
import { usePokerSync } from './hooks/usePokerSync'
import { useWakeLock } from './hooks/useWakeLock'
import type { SavePlaceFormValues } from './components/SavePlaceModal'
import {
  addPlayer,
  addVoteOption,
  castWeightedVote,
  closeVoting,
  deletePlayer,
  deleteVoteOption,
  fetchSavedPlaces,
  getSeasonTournaments,
  getTournamentPlayers,
  insertSavedPlace,
  logJackpotHistory,
  prepareAbortActive,
  prepareNewSeason,
  prepareStartTournament,
  removeActiveElimination,
  resetPlayerVotingToken,
  suggestPlaceOption,
  syncJackpotClaims,
  updateHistoricalPoints,
  upsertActiveElimination,
  upsertPlayer,
  computeEffectiveSecondsLeft,
  resetVotes,
  createTournamentBackup,
} from './services/pokerApi'
import type {
  FinalPokerDetails,
  GameState,
  LivePlayerState,
  SavedPlace,
  TabId,
  VoteWeight,
} from './types'
import { ADMIN_PIN, EMPTY_FINAL_DETAILS } from './types'
import { playAlarmSound } from './utils/alarm'
import { finalizeTournament } from './utils/tournament'
import { MAX_BLIND_LEVEL } from './utils/blinds'
import { calculatePrizePool } from './utils/finance'
import {
  getPaidActivePlayers,
  recalculateActiveResults,
  recalculatePlacements,
} from './utils/scoring'
import {
  clearStoredVotingToken,
  getStoredVotingToken,
  hasCompletedAllVotes,
  hydrateVotingTokenFromSharedCache,
  isVotingRoundActive,
  resolveVerifiedVoter,
} from './utils/votingAuth'

function App() {
  const {
    players,
    setPlayers,
    gameState,
    votes,
    setVotes,
    seasonArchives,
    jackpotHistory,
    hallOfFameLoading,
    loading,
    error,
    realtimeStatus,
    persistGameState,
    loadHallOfFame,
    reload,
  } = usePokerSync()

  const [activeTab, setActiveTab] = useState<TabId>('dashboard')
  const [isAdmin, setIsAdmin] = useState(
    () => sessionStorage.getItem('poker_admin') === '1',
  )
  const [setupIsDouble, setSetupIsDouble] = useState(false)
  const [displaySeconds, setDisplaySeconds] = useState(1200)
  const [verifiedVoter, setVerifiedVoter] = useState<ReturnType<typeof resolveVerifiedVoter>>(null)
  const [adminVoterId, setAdminVoterId] = useState('')
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([])
  const alarmLevelRef = useRef<number | null>(null)
  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState

  const tournamentPlayers = getTournamentPlayers(players)
  const seasonTournaments = gameState ? getSeasonTournaments(gameState) : []
  const verifiedVoterId = verifiedVoter?.id ?? null
  const actingVoterId = isAdmin && adminVoterId ? adminVoterId : verifiedVoterId
  const actingVoterName =
    (isAdmin
      ? tournamentPlayers.find((p) => p.id === adminVoterId)?.name
      : verifiedVoter?.name) ?? null
  const votingRoundActive = gameState
    ? isVotingRoundActive(gameState.votingState, votes)
    : false
  const voterHasPendingVotes =
    verifiedVoterId !== null &&
    votingRoundActive &&
    !hasCompletedAllVotes(verifiedVoterId, votes)
  const navigationLocked = !isAdmin && voterHasPendingVotes
  // Admins may keep editing votes/options even after voting has been closed,
  // all the way until the round is fully reset.
  const canCastVote = isAdmin
    ? Boolean(actingVoterId)
    : Boolean(verifiedVoterId && votingRoundActive && !gameState?.votingState.closed)
  const canSuggestPlace = Boolean(
    verifiedVoterId && !isAdmin && votingRoundActive && !gameState?.votingState.closed,
  )

  useEffect(() => {
    if (loading) return

    let cancelled = false

    void (async () => {
      await hydrateVotingTokenFromSharedCache()
      if (!cancelled) {
        setVerifiedVoter(resolveVerifiedVoter(players, { playersReady: true }))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [players, loading])

  useEffect(() => {
    if (!isAdmin) return
    if (!adminVoterId && tournamentPlayers.length > 0) {
      setAdminVoterId(tournamentPlayers[0].id)
    }
  }, [isAdmin, adminVoterId, tournamentPlayers])

  useEffect(() => {
    if (navigationLocked) {
      setActiveTab('voting')
    }
  }, [navigationLocked])

  const handleTabChange = useCallback(
    (tab: TabId) => {
      if (navigationLocked && tab !== 'voting') return
      setActiveTab(tab)
    },
    [navigationLocked],
  )

  useEffect(() => {
    if (activeTab === 'halloffame' || activeTab === 'stats') {
      void loadHallOfFame()
    }
  }, [activeTab, loadHallOfFame])

  useEffect(() => {
    if ((activeTab === 'admin' || activeTab === 'voting') && isAdmin) {
      void fetchSavedPlaces()
        .then(setSavedPlaces)
        .catch(() => setSavedPlaces([]))
    }
  }, [activeTab, isAdmin])

  useWakeLock(gameState?.timerIsRunning ?? false)

  useEffect(() => {
    alarmLevelRef.current = null
  }, [gameState?.timerCurrentLevel])

  useEffect(() => {
    if (!gameState) return

    const tick = () => {
      const current = gameStateRef.current
      if (!current) return

      const effective = computeEffectiveSecondsLeft(current)
      setDisplaySeconds(effective)

      if (
        effective <= 0 &&
        current.timerIsRunning &&
        alarmLevelRef.current !== current.timerCurrentLevel
      ) {
        playAlarmSound()
        alarmLevelRef.current = current.timerCurrentLevel
      }
    }

    tick()

    if (!gameState.timerIsRunning) return

    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [
    gameState?.timerSecondsLeft,
    gameState?.timerIsRunning,
    gameState?.timerUpdatedAt,
    gameState?.timerCurrentLevel,
    gameState?.timerLevelDuration,
  ])

  const patchState = useCallback(
    async (patch: Partial<GameState>) => {
      if (!gameState) return
      const now = new Date().toISOString()
      const next: GameState = { ...gameState, ...patch, updatedAt: now }
      await persistGameState(next)
    },
    [gameState, persistGameState],
  )

  const patchTimer = useCallback(
    async (patch: Partial<GameState>) => {
      if (!gameState) return
      const now = new Date().toISOString()
      const effective = computeEffectiveSecondsLeft(gameState)
      const next: GameState = {
        ...gameState,
        timerSecondsLeft: patch.timerSecondsLeft ?? effective,
        timerUpdatedAt: now,
        ...patch,
        updatedAt: now,
      }
      setDisplaySeconds(next.timerSecondsLeft)
      if (patch.timerCurrentLevel !== undefined) {
        alarmLevelRef.current = null
      }
      await persistGameState(next)
    },
    [gameState, persistGameState],
  )

  const handleAuthenticate = useCallback((pin: string) => {
    if (pin === ADMIN_PIN) {
      setIsAdmin(true)
      sessionStorage.setItem('poker_admin', '1')
      return true
    }
    return false
  }, [])

  const handleLogoutAdmin = useCallback(() => {
    setIsAdmin(false)
    sessionStorage.removeItem('poker_admin')
  }, [])

  const handleLogoutPlayer = useCallback(() => {
    clearStoredVotingToken()
    setVerifiedVoter(null)
  }, [])

  const handleLeagueNameChange = useCallback(
    (name: string) => void patchState({ leagueName: name }),
    [patchState],
  )

  const handleJackpotBaselineChange = useCallback(
    (value: number) => void patchState({ jackpotBaseline: value }),
    [patchState],
  )

  const handleSeasonYearChange = useCallback(
    (year: number) => void patchState({ seasonYear: year }),
    [patchState],
  )

  const handleStartTournament = useCallback(async () => {
    if (!gameState || !isAdmin) return
    try {
      const next = prepareStartTournament(
        gameState,
        getTournamentPlayers(players),
        setupIsDouble,
      )
      await persistGameState(next)
      alarmLevelRef.current = null
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Chyba při spuštění turnaje')
    }
  }, [gameState, isAdmin, players, setupIsDouble, persistGameState])

  const commitFinalize = useCallback(
    async (state: GameState) => {
      const active = state.activeTournament
      if (!active) return

      const withClaims: GameState = {
        ...state,
        activeTournament: {
          ...active,
          jackpotClaims: syncJackpotClaims(state.livePlayers),
        },
      }

      const result = finalizeTournament(withClaims)
      const completed = result.history.find(
        (h) => h.seasonSlot === active.seasonSlot,
      )

      if (completed && completed.jackpotWinners.length > 0) {
        const playerMap = Object.fromEntries(
          getTournamentPlayers(players).map((p) => [p.id, p.name]),
        )
        await logJackpotHistory(
          completed.jackpotWinners,
          completed.seasonSlot,
          completed.month,
          playerMap,
        )
      }

      await persistGameState({
        ...withClaims,
        tournamentHistory: result.history,
        activeTournament: result.activeTournament,
        isActiveTournament: result.isActiveTournament,
        tournamentNumber: result.tournamentNumber,
        jackpotCarryover: result.jackpotCarryover,
        jackpotBaseline: result.jackpotBaseline,
        timerIsRunning: false,
        timerUpdatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      // Full DB snapshot after successful finalize (non-blocking for tournament save)
      try {
        const tournamentName =
          completed?.month ??
          `Turnaj #${active.seasonSlot}`
        await createTournamentBackup(active.seasonSlot, tournamentName)
      } catch (e) {
        alert(
          e instanceof Error
            ? `Turnaj uložen, ale záloha selhala: ${e.message}`
            : 'Turnaj uložen, ale záloha selhala.',
        )
      }
    },
    [persistGameState, players],
  )

  const handleReloadAfterRestore = useCallback(async () => {
    await reload()
    await loadHallOfFame()
    try {
      setSavedPlaces(await fetchSavedPlaces())
    } catch {
      setSavedPlaces([])
    }
  }, [reload, loadHallOfFame])

  const handleFinalizeTournament = useCallback(async () => {
    if (!gameState || !isAdmin) return
    await commitFinalize(gameState)
  }, [gameState, isAdmin, commitFinalize])

  const handleAbortTournament = useCallback(async () => {
    if (!gameState || !isAdmin) return
    const next = prepareAbortActive(gameState, getTournamentPlayers(players))
    await persistGameState(next)
    setSetupIsDouble(false)
    alarmLevelRef.current = null
  }, [gameState, isAdmin, players, persistGameState])

  const handleStartNewSeason = useCallback(async () => {
    if (!gameState || !isAdmin) return
    const next = await prepareNewSeason(gameState, getTournamentPlayers(players))
    await persistGameState(next)
    setSetupIsDouble(false)
  }, [gameState, isAdmin, players, persistGameState])

  const handleUpdatePlayer = useCallback(
    async (playerId: string, updates: Partial<LivePlayerState>) => {
      if (!gameState?.isActiveTournament || !gameState.activeTournament) return

      let livePlayers = gameState.livePlayers.map((p) =>
        p.playerId === playerId ? { ...p, ...updates } : p,
      )

      if (updates.paidEntry === false) {
        livePlayers = livePlayers.map((p) =>
          p.playerId === playerId
            ? {
                ...p,
                hitPoker: false,
                hitPostupka: false,
                rebuys: 0,
                eliminated: false,
              }
            : p,
        )
      }

      livePlayers = recalculatePlacements(livePlayers)

      const activeTournament = {
        ...gameState.activeTournament,
        results: recalculateActiveResults(
          livePlayers,
          gameState.isDoubleTournament,
        ),
        jackpotClaims: syncJackpotClaims(livePlayers),
      }

      await patchState({ livePlayers, activeTournament })
    },
    [gameState, patchState],
  )

  const handleEliminate = useCallback(
    async (playerId: string) => {
      if (!gameState?.isActiveTournament || !gameState.activeTournament) return

      const lp = gameState.livePlayers.find((p) => p.playerId === playerId)
      if (!lp || lp.eliminated || !lp.paidEntry) return

      const livePlayers = recalculatePlacements(
        gameState.livePlayers.map((p) =>
          p.playerId === playerId ? { ...p, eliminated: true } : p,
        ),
      )

      let activeTournament = upsertActiveElimination(
        gameState.activeTournament,
        livePlayers,
        gameState.isDoubleTournament,
      )
      activeTournament = {
        ...activeTournament,
        jackpotClaims: syncJackpotClaims(livePlayers),
      }

      const remaining = getPaidActivePlayers(livePlayers)
      const allDone = remaining.length === 0

      const nextState: GameState = {
        ...gameState,
        livePlayers,
        activeTournament,
        timerIsRunning: allDone ? false : gameState.timerIsRunning,
      }

      if (allDone) {
        await commitFinalize(nextState)
      } else {
        await persistGameState({
          ...nextState,
          updatedAt: new Date().toISOString(),
        })
      }
    },
    [gameState, persistGameState, commitFinalize],
  )

  const handleUndoElimination = useCallback(
    async (playerId: string) => {
      if (!gameState?.isActiveTournament || !gameState.activeTournament) return

      const livePlayers = recalculatePlacements(
        gameState.livePlayers.map((p) =>
          p.playerId === playerId
            ? { ...p, eliminated: false, placement: null }
            : p,
        ),
      )

      const activeTournament = removeActiveElimination(
        gameState.activeTournament,
        livePlayers,
        gameState.isDoubleTournament,
      )

      await patchState({ livePlayers, activeTournament })
    },
    [gameState, patchState],
  )

  const handleEditPoints = useCallback(
    async (tournamentId: number, playerId: string, points: number) => {
      if (!gameState || !isAdmin) return
      const tournamentHistory = updateHistoricalPoints(
        gameState.tournamentHistory,
        tournamentId,
        playerId,
        points,
      )
      await patchState({ tournamentHistory })
    },
    [gameState, isAdmin, patchState],
  )

  const handleAddPlayer = useCallback(
    async (name: string) => {
      if (getTournamentPlayers(players).length >= 10) return
      const p = await addPlayer(name, players.length)
      setPlayers((prev) => [...prev, p])
      if (gameState) {
        const livePlayers = recalculatePlacements([
          ...gameState.livePlayers,
          {
            playerId: p.id,
            paidEntry: true,
            paidJackpot: true,
            rebuys: 0,
            eliminated: false,
            placement: null,
            hitPoker: false,
            hitPostupka: false,
          },
        ])
        await patchState({ livePlayers })
      }
    },
    [players, gameState, patchState, setPlayers],
  )

  const handleRenamePlayer = useCallback(
    async (playerId: string, name: string) => {
      await upsertPlayer(playerId, name)
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, name } : p)),
      )
    },
    [setPlayers],
  )

  const handleDeletePlayer = useCallback(
    async (playerId: string) => {
      await deletePlayer(playerId)
      setPlayers((prev) => prev.filter((p) => p.id !== playerId))
      if (gameState) {
        const livePlayers = recalculatePlacements(
          gameState.livePlayers.filter((lp) => lp.playerId !== playerId),
        )
        await patchState({ livePlayers })
      }
    },
    [gameState, patchState, setPlayers],
  )

  const handleCastVote = useCallback(
    async (voteId: string, weight: VoteWeight) => {
      if (!actingVoterId || !canCastVote) return
      await castWeightedVote(voteId, actingVoterId, weight)
    },
    [actingVoterId, canCastVote],
  )

  const handleAdminVoterChange = useCallback((playerId: string) => {
    setAdminVoterId(playerId)
  }, [])

  const handleResetPlayerToken = useCallback(
    async (playerId: string) => {
      const oldToken = players.find((p) => p.id === playerId)?.votingToken
      const newToken = await resetPlayerVotingToken(playerId)
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, votingToken: newToken } : p)),
      )
      if (oldToken && getStoredVotingToken() === oldToken) {
        clearStoredVotingToken()
        setVerifiedVoter(null)
      }
    },
    [players, setPlayers],
  )

  const handleAddDateOption = useCallback(async (label: string, sortDate: string) => {
    await addVoteOption('date', label, { sortDate })
  }, [])

  const handleAddPlaceOption = useCallback(async (name: string, url?: string) => {
    await addVoteOption('place', name, { url })
  }, [])

  const handleSuggestPlace = useCallback(async (name: string, url?: string) => {
    await suggestPlaceOption(name, url)
  }, [])

  const handleSavePlace = useCallback(async (values: SavePlaceFormValues) => {
    const saved = await insertSavedPlace(values)
    setSavedPlaces((prev) =>
      [...prev.filter((p) => p.id !== saved.id), saved].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    )
  }, [])

  const handleDeleteVoteOption = useCallback(
    async (voteId: string) => {
      if (!isAdmin) return
      await deleteVoteOption(voteId)
      setVotes((prev) => prev.filter((v) => v.id !== voteId))
    },
    [isAdmin, setVotes],
  )

  const handleCloseVoting = useCallback(async () => {
    if (!isAdmin || !gameState) return
    const dv = votes.filter((v) => v.voteType === 'date')
    const pv = votes.filter((v) => v.voteType === 'place')
    const { votingState, finalDetails } = await closeVoting(dv, pv, savedPlaces)
    await patchState({ votingState, finalDetails })
  }, [isAdmin, gameState, votes, savedPlaces, patchState])

  const handleResetVotes = useCallback(async () => {
    if (!isAdmin || !gameState) return
    await resetVotes()
    setVotes([])
    await patchState({
      votingState: {
        closed: false,
        winningDateId: null,
        winningLocationId: null,
      },
      finalDetails: EMPTY_FINAL_DETAILS,
    })
  }, [isAdmin, gameState, setVotes, patchState])

  const handleSaveFinalDetails = useCallback(
    async (details: FinalPokerDetails) => {
      if (!isAdmin) return
      await patchState({ finalDetails: details })
    },
    [isAdmin, patchState],
  )

  const canControlTimer = gameState?.isActiveTournament ?? false

  const handleTimerPlay = useCallback(async () => {
    if (!gameState || !canControlTimer) return
    const secs =
      displaySeconds <= 0 ? gameState.timerLevelDuration : displaySeconds
    alarmLevelRef.current = null
    await patchTimer({ timerSecondsLeft: secs, timerIsRunning: true })
  }, [gameState, canControlTimer, displaySeconds, patchTimer])

  const handleTimerPause = useCallback(async () => {
    if (!gameState || !canControlTimer) return
    await patchTimer({ timerIsRunning: false })
  }, [gameState, canControlTimer, patchTimer])

  const handleTimerSkip = useCallback(async () => {
    if (!gameState || !canControlTimer) return
    alarmLevelRef.current = null
    await patchTimer({
      timerCurrentLevel: Math.min(gameState.timerCurrentLevel + 1, MAX_BLIND_LEVEL),
      timerSecondsLeft: gameState.timerLevelDuration,
      timerIsRunning: false,
    })
  }, [gameState, canControlTimer, patchTimer])

  const handleTimerPrevious = useCallback(async () => {
    if (!gameState || !canControlTimer) return
    alarmLevelRef.current = null
    await patchTimer({
      timerCurrentLevel: Math.max(gameState.timerCurrentLevel - 1, 1),
      timerSecondsLeft: gameState.timerLevelDuration,
      timerIsRunning: false,
    })
  }, [gameState, canControlTimer, patchTimer])

  const handleAdjustSeconds = useCallback(
    async (seconds: number) => {
      if (!gameState || !canControlTimer) return
      alarmLevelRef.current = null
      await patchTimer({
        timerSecondsLeft: Math.max(0, seconds),
        timerIsRunning: false,
      })
    },
    [gameState, canControlTimer, patchTimer],
  )

  const handleAdjustDuration = useCallback(
    async (seconds: number) => {
      if (!gameState || !isAdmin) return
      await patchTimer({
        timerLevelDuration: seconds,
        timerSecondsLeft: seconds,
        timerIsRunning: false,
      })
    },
    [gameState, isAdmin, patchTimer],
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-casino-darker text-casino-gold">
        <p className="animate-pulse text-lg">Načítání ligy…</p>
      </div>
    )
  }

  if (error || !gameState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-casino-darker p-6 text-center">
        <p className="text-red-400">{error ?? 'Nepodařilo se načíst data'}</p>
        <p className="max-w-md text-sm text-gray-400">
          Spusťte SQL skripty v Supabase: schema.sql, migration_v2.sql … migration_v10.sql
        </p>
      </div>
    )
  }

  const dateVotes = votes.filter((v) => v.voteType === 'date')
  const placeVotes = votes.filter((v) => v.voteType === 'place')
  const jackpotBank = calculatePrizePool(
    gameState.livePlayers,
    gameState.isDoubleTournament,
    gameState.jackpotCarryover,
    gameState.jackpotBaseline,
  ).jackpotBank

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={handleTabChange}
      realtimeStatus={realtimeStatus}
      leagueName={gameState.leagueName}
      seasonYear={gameState.seasonYear}
      isAdmin={isAdmin}
      navigationLocked={navigationLocked}
      onAuthenticate={handleAuthenticate}
      onLogoutAdmin={handleLogoutAdmin}
      verifiedPlayerName={!isAdmin ? verifiedVoter?.name ?? null : null}
      onLogoutPlayer={!isAdmin && verifiedVoter ? handleLogoutPlayer : undefined}
      onLeagueNameChange={isAdmin ? handleLeagueNameChange : undefined}
    >
      {activeTab === 'dashboard' && (
        <Dashboard
          players={players}
          tournaments={seasonTournaments}
          tournamentHistory={gameState.tournamentHistory}
          currentTournamentNumber={gameState.tournamentNumber}
          isAdmin={isAdmin}
          votes={votes}
          votingState={gameState.votingState}
          finalDetails={gameState.finalDetails}
          onEditPoints={handleEditPoints}
        />
      )}

      {activeTab === 'stats' && (
        <Statistics
          players={tournamentPlayers}
          tournamentHistory={gameState.tournamentHistory}
          seasonArchives={seasonArchives}
          jackpotBank={jackpotBank}
          seasonYear={gameState.seasonYear}
        />
      )}

      {activeTab === 'halloffame' && (
        <HallOfFame
          seasonArchives={seasonArchives}
          jackpotHistory={jackpotHistory}
          seasonYear={gameState.seasonYear}
          loading={hallOfFameLoading}
        />
      )}

      {activeTab === 'live' && (
        <LiveTournament
          players={tournamentPlayers}
          livePlayers={gameState.livePlayers}
          tournamentNumber={gameState.tournamentNumber}
          isDouble={gameState.isDoubleTournament}
          isActive={gameState.isActiveTournament}
          secondsLeft={displaySeconds}
          isRunning={gameState.timerIsRunning}
          currentLevel={gameState.timerCurrentLevel}
          levelDuration={gameState.timerLevelDuration}
          canControl={canControlTimer}
          canAdjustDuration={isAdmin}
          onPlay={handleTimerPlay}
          onPause={handleTimerPause}
          onSkip={handleTimerSkip}
          onPrevious={handleTimerPrevious}
          onAdjustSeconds={handleAdjustSeconds}
          onAdjustDuration={handleAdjustDuration}
        />
      )}

      {activeTab === 'admin' && (
        <AdminPanel
          players={players}
          livePlayers={gameState.livePlayers}
          votes={votes}
          votingState={gameState.votingState}
          savedPlaces={savedPlaces}
          isDouble={gameState.isDoubleTournament}
          isActive={gameState.isActiveTournament}
          isAdmin={isAdmin}
          currentLevel={gameState.timerCurrentLevel}
          setupIsDouble={setupIsDouble}
          jackpotCarryover={gameState.jackpotCarryover}
          jackpotBaseline={gameState.jackpotBaseline}
          seasonYear={gameState.seasonYear}
          onSetupIsDoubleChange={setSetupIsDouble}
          onJackpotBaselineChange={handleJackpotBaselineChange}
          onSeasonYearChange={handleSeasonYearChange}
          onStartTournament={handleStartTournament}
          onFinalizeTournament={handleFinalizeTournament}
          onAbortTournament={handleAbortTournament}
          onStartNewSeason={handleStartNewSeason}
          onUpdatePlayer={handleUpdatePlayer}
          onEliminate={handleEliminate}
          onUndoElimination={handleUndoElimination}
          onAddPlayer={handleAddPlayer}
          onRenamePlayer={handleRenamePlayer}
          onDeletePlayer={handleDeletePlayer}
          onResetVotes={handleResetVotes}
          onResetPlayerToken={handleResetPlayerToken}
          onAddPlaceOption={handleAddPlaceOption}
          onReloadAfterRestore={handleReloadAfterRestore}
        />
      )}

      {activeTab === 'voting' && (
        <VotingSystem
          players={players}
          dateVotes={dateVotes}
          placeVotes={placeVotes}
          savedPlaces={savedPlaces}
          votingState={gameState.votingState}
          voterPlayerId={actingVoterId}
          voterName={actingVoterName}
          canCastVote={canCastVote}
          canSuggestPlace={canSuggestPlace}
          isAdmin={isAdmin}
          showVoterPicker={isAdmin}
          onVoterChange={handleAdminVoterChange}
          onCastVote={handleCastVote}
          onAddDateOption={handleAddDateOption}
          onAddPlaceOption={handleAddPlaceOption}
          onSuggestPlace={handleSuggestPlace}
          onSavePlace={handleSavePlace}
          onDeleteOption={handleDeleteVoteOption}
          onCloseVoting={handleCloseVoting}
          onResetVotes={handleResetVotes}
          finalDetails={gameState.finalDetails}
          onSaveFinalDetails={handleSaveFinalDetails}
          onLogoutPlayer={
            !isAdmin && verifiedVoter ? handleLogoutPlayer : undefined
          }
        />
      )}
    </Layout>
  )
}

export default App
