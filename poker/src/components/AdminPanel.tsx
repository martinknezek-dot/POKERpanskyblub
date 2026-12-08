import { useCallback, useEffect, useState } from 'react'
import type {
  LivePlayerState,
  Player,
  SavedPlace,
  StateBackup,
  VoteOption,
  VotingState,
} from '../types'
import { MAX_PLAYERS } from '../types'
import {
  calculateJackpotPayout,
  calculatePrizePool,
  getEntryFee,
  getRebuyFee,
} from '../utils/finance'
import {
  getTournamentPlayers,
  listStateBackups,
  restoreStateBackup,
} from '../services/pokerApi'
import { REBUY_LAST_LEVEL } from '../utils/blinds'
import {
  getNextPaidEliminationPlacement,
  getPaidActivePlayers,
} from '../utils/scoring'
import {
  buildPlayerVotingUrl,
  copyTextToClipboard,
  getPlayerVotingStatus,
  VOTING_INVITATION_TEMPLATE,
} from '../utils/votingAuth'

interface AdminPanelProps {
  players: Player[]
  livePlayers: LivePlayerState[]
  votes: VoteOption[]
  votingState: VotingState
  savedPlaces: SavedPlace[]
  isDouble: boolean
  isActive: boolean
  isAdmin: boolean
  currentLevel: number
  setupIsDouble: boolean
  jackpotCarryover: number
  jackpotBaseline: number
  seasonYear: number
  onSetupIsDoubleChange: (v: boolean) => void
  onJackpotBaselineChange: (value: number) => void
  onSeasonYearChange: (year: number) => void
  onStartTournament: () => void
  onFinalizeTournament: () => void
  onAbortTournament: () => void
  onStartNewSeason: () => void
  onUpdatePlayer: (playerId: string, updates: Partial<LivePlayerState>) => void
  onEliminate: (playerId: string) => void
  onUndoElimination: (playerId: string) => void
  onAddPlayer: (name: string) => void
  onRenamePlayer: (playerId: string, name: string) => void
  onDeletePlayer: (playerId: string) => Promise<void>
  onResetVotes: () => void
  onResetPlayerToken: (playerId: string) => Promise<void>
  onAddPlaceOption: (name: string, url?: string) => Promise<void>
  onReloadAfterRestore: () => Promise<void>
}

export default function AdminPanel({
  players,
  livePlayers,
  votes,
  votingState,
  savedPlaces,
  isDouble,
  isActive,
  isAdmin,
  currentLevel,
  setupIsDouble,
  jackpotCarryover,
  jackpotBaseline,
  seasonYear,
  onSetupIsDoubleChange,
  onJackpotBaselineChange,
  onSeasonYearChange,
  onStartTournament,
  onFinalizeTournament,
  onAbortTournament,
  onStartNewSeason,
  onUpdatePlayer,
  onEliminate,
  onUndoElimination,
  onAddPlayer,
  onRenamePlayer,
  onDeletePlayer,
  onResetVotes,
  onResetPlayerToken,
  onAddPlaceOption,
  onReloadAfterRestore,
}: AdminPanelProps) {
  const [newPlayerName, setNewPlayerName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [baselineInput, setBaselineInput] = useState(jackpotBaseline)
  const [seasonYearInput, setSeasonYearInput] = useState(seasonYear)
  const [confirmSeason, setConfirmSeason] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null)
  const [resettingTokenId, setResettingTokenId] = useState<string | null>(null)
  const [deletingPlayerId, setDeletingPlayerId] = useState<string | null>(null)
  const [manualPlaceName, setManualPlaceName] = useState('')
  const [manualPlaceUrl, setManualPlaceUrl] = useState('')
  const [selectedSavedPlaceId, setSelectedSavedPlaceId] = useState('')
  const [placeAddFeedback, setPlaceAddFeedback] = useState<string | null>(null)
  const [backups, setBackups] = useState<StateBackup[]>([])
  const [backupsLoading, setBackupsLoading] = useState(false)
  const [backupsError, setBackupsError] = useState<string | null>(null)
  const [selectedBackupId, setSelectedBackupId] = useState('')
  const [restoringBackupId, setRestoringBackupId] = useState<string | null>(null)

  useEffect(() => {
    setBaselineInput(jackpotBaseline)
  }, [jackpotBaseline])

  useEffect(() => {
    setSeasonYearInput(seasonYear)
  }, [seasonYear])

  const tournamentPlayers = getTournamentPlayers(players)
  const entryFee = getEntryFee(isDouble)
  const rebuyFee = getRebuyFee(isDouble)
  const prizes = calculatePrizePool(
    livePlayers,
    isDouble,
    jackpotCarryover,
    jackpotBaseline,
  )

  const paidActivePlayers = getPaidActivePlayers(livePlayers)
  const nextPlacement = getNextPaidEliminationPlacement(livePlayers)

  const first = livePlayers.find((p) => p.placement === 1)
  const second = livePlayers.find((p) => p.placement === 2)
  const third = livePlayers.find((p) => p.placement === 3)

  const playerMap = Object.fromEntries(players.map((p) => [p.id, p]))
  const canManageGame = isActive
  const canAdminAction = isAdmin
  const canAddPlayer = tournamentPlayers.length < MAX_PLAYERS

  const showCopyFeedback = (message: string) => {
    setCopyFeedback(message)
    window.setTimeout(() => setCopyFeedback(null), 2500)
  }

  const handleCopyInvitation = async () => {
    await copyTextToClipboard(VOTING_INVITATION_TEMPLATE)
    showCopyFeedback('Výzva zkopírována do schránky')
  }

  const handleCopyPlayerLink = async (token: string) => {
    await copyTextToClipboard(buildPlayerVotingUrl(token))
    showCopyFeedback('Osobní odkaz zkopírován')
  }

  const handleResetToken = async (playerId: string) => {
    setResettingTokenId(playerId)
    try {
      await onResetPlayerToken(playerId)
      showCopyFeedback('Token resetován — starý odkaz již neplatí')
    } finally {
      setResettingTokenId(null)
    }
  }

  const handleDeletePlayer = async (player: Player) => {
    const confirmed = window.confirm(
      `Opravdu smazat hráče „${player.name}“? Tato akce je nevratná.`,
    )
    if (!confirmed) return
    setDeletingPlayerId(player.id)
    try {
      await onDeletePlayer(player.id)
      if (editingId === player.id) setEditingId(null)
      showCopyFeedback(`Hráč „${player.name}“ smazán`)
    } finally {
      setDeletingPlayerId(null)
    }
  }

  const showPlaceFeedback = (message: string) => {
    setPlaceAddFeedback(message)
    window.setTimeout(() => setPlaceAddFeedback(null), 2500)
  }

  const handleAddManualPlace = async () => {
    if (!manualPlaceName.trim()) return
    await onAddPlaceOption(manualPlaceName.trim(), manualPlaceUrl.trim() || undefined)
    setManualPlaceName('')
    setManualPlaceUrl('')
    showPlaceFeedback('Místo přidáno do hlasování')
  }

  const handleAddSavedPlace = async () => {
    const place = savedPlaces.find((p) => p.id === selectedSavedPlaceId)
    if (!place) return
    await onAddPlaceOption(place.name, place.url)
    showPlaceFeedback(`„${place.name}“ přidáno do hlasování`)
  }

  const loadBackups = useCallback(async () => {
    setBackupsLoading(true)
    setBackupsError(null)
    try {
      const rows = await listStateBackups()
      setBackups(rows)
      setSelectedBackupId((prev) =>
        prev && rows.some((b) => b.id === prev) ? prev : (rows[0]?.id ?? ''),
      )
    } catch (e) {
      setBackupsError(
        e instanceof Error ? e.message : 'Nepodařilo se načíst zálohy',
      )
      setBackups([])
    } finally {
      setBackupsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    void loadBackups()
  }, [isAdmin, loadBackups])

  const handleRestoreBackup = async () => {
    if (!selectedBackupId || !isAdmin) return
    const selected = backups.find((b) => b.id === selectedBackupId)
    if (!selected) return

    const label = `${selected.tournamentName} (#${selected.tournamentId}) · ${new Date(
      selected.createdAt,
    ).toLocaleString('cs-CZ')}`

    const confirmed = window.confirm(
      `OBNOVA ZE ZÁLOHY\n\n` +
        `${label}\n\n` +
        `Toto PŘEPÍŠE aktuální živá data (game state, hráče, hlasy, jackpot historii, …).\n` +
        `Akce je nevratná bez jiné zálohy. Pokračovat?`,
    )
    if (!confirmed) return

    const doubleConfirm = window.confirm(
      'Opravdu obnovit databázi ze zvolené zálohy?',
    )
    if (!doubleConfirm) return

    setRestoringBackupId(selectedBackupId)
    setBackupsError(null)
    try {
      await restoreStateBackup(selectedBackupId)
      await onReloadAfterRestore()
      await loadBackups()
      showCopyFeedback('Databáze obnovena ze zálohy')
    } catch (e) {
      setBackupsError(
        e instanceof Error ? e.message : 'Obnova ze zálohy selhala',
      )
    } finally {
      setRestoringBackupId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Administrace</h2>
          <p className="text-sm text-gray-400">
            {isActive
              ? `Aktivní turnaj · ${isDouble ? '200 Kč vstup' : '100 Kč vstup'}`
              : 'Žádný aktivní turnaj'}
          </p>
        </div>
        {canAdminAction && (
          <span className="rounded-full bg-casino-gold/20 px-3 py-1 text-xs text-casino-gold">
            ✓ Admin přihlášen
          </span>
        )}
      </div>

      {!canAdminAction && !isActive && (
        <div className="rounded-xl border border-gray-700 bg-casino-card/60 px-6 py-8 text-center">
          <p className="text-gray-300">
            Pro správu turnaje se přihlaste tlačítkem{' '}
            <span className="font-semibold text-casino-gold">Admin</span> v pravém
            horním rohu.
          </p>
        </div>
      )}

      {canAdminAction && !isActive && (
        <div className="space-y-4 rounded-xl border border-casino-gold/30 bg-casino-gold/5 p-4">
          <h3 className="font-semibold text-casino-gold">Nastavení turnaje</h3>
          <p className="text-xs text-gray-400">
            Všichni hráči budou mít výchozí zaplacené vstupné i jackpot.
          </p>
          <label className="flex items-center gap-2 text-sm text-gray-200">
            <input
              type="checkbox"
              checked={setupIsDouble}
              onChange={(e) => onSetupIsDoubleChange(e.target.checked)}
              className="h-4 w-4 accent-casino-gold"
            />
            Vyhlásit jako Double Tournament (200 Kč vstup, body ×2, stack 10 300)
          </label>
          <button
            type="button"
            onClick={onStartTournament}
            className="rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-600"
          >
            ▶ Spustit turnaj
          </button>
        </div>
      )}

      {canAdminAction && (
        <div className="flex flex-wrap gap-3">
          {isActive && (
            <button
              type="button"
              onClick={onFinalizeTournament}
              className="rounded-lg border border-casino-gold/50 px-4 py-2 text-sm text-casino-gold hover:bg-casino-gold/10"
            >
              Ukončit a uložit turnaj
            </button>
          )}
          {isActive && (
            <button
              type="button"
              onClick={onAbortTournament}
              className="rounded-lg border border-orange-500/50 px-4 py-2 text-sm text-orange-400 hover:bg-orange-500/10"
            >
              Zrušit aktivní turnaj (bez uložení)
            </button>
          )}
          <button
            type="button"
            onClick={onResetVotes}
            className="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700/30"
          >
            Resetovat hlasování
          </button>
          {!confirmSeason ? (
            <button
              type="button"
              onClick={() => setConfirmSeason(true)}
              className="rounded-lg border border-red-500/50 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10"
            >
              Začít novou sezónu
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2">
              <span className="text-xs text-red-300">
                Smaže body a historii. Top 3 se uloží do Síně slávy. Jackpot zůstane. Potvrdit?
              </span>
              <button
                type="button"
                onClick={() => {
                  onStartNewSeason()
                  setConfirmSeason(false)
                }}
                className="rounded bg-red-600 px-3 py-1 text-xs text-white"
              >
                Ano, nová sezóna
              </button>
              <button
                type="button"
                onClick={() => setConfirmSeason(false)}
                className="text-xs text-gray-400"
              >
                Zrušit
              </button>
            </div>
          )}
        </div>
      )}

      {canAdminAction && !votingState.closed && (
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
          <h3 className="mb-1 font-semibold text-purple-300">
            🍽️ Přidat místo do aktivního hlasování
          </h3>
          <p className="mb-4 text-xs text-gray-400">
            Ručně nebo z uloženého adresáře. Hráči musí hlasovat alespoň pro jedno místo.
          </p>

          {placeAddFeedback && (
            <p className="mb-3 text-sm text-green-400">{placeAddFeedback}</p>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-gray-700 bg-casino-card p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-400">
                Ruční přidání
              </p>
              <div className="space-y-2">
                <input
                  type="text"
                  value={manualPlaceName}
                  onChange={(e) => setManualPlaceName(e.target.value)}
                  placeholder="Název restaurace *"
                  className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
                />
                <input
                  type="url"
                  value={manualPlaceUrl}
                  onChange={(e) => setManualPlaceUrl(e.target.value)}
                  placeholder="Odkaz na web (volitelné)"
                  className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
                />
                <button
                  type="button"
                  disabled={!manualPlaceName.trim()}
                  onClick={() => void handleAddManualPlace()}
                  className="rounded-lg bg-purple-700 px-4 py-2 text-sm text-white hover:bg-purple-600 disabled:opacity-40"
                >
                  Přidat do hlasování
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-gray-700 bg-casino-card p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-400">
                Z uloženého adresáře
              </p>
              <div className="space-y-2">
                <select
                  value={selectedSavedPlaceId}
                  onChange={(e) => setSelectedSavedPlaceId(e.target.value)}
                  className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
                >
                  <option value="">— Vyberte místo —</option>
                  {savedPlaces.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                      {place.address ? ` · ${place.address}` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedSavedPlaceId}
                  onClick={() => void handleAddSavedPlace()}
                  className="rounded-lg bg-purple-700 px-4 py-2 text-sm text-white hover:bg-purple-600 disabled:opacity-40"
                >
                  Přidat vybrané místo
                </button>
                {savedPlaces.length === 0 && (
                  <p className="text-xs text-gray-500">
                    Adresář je prázdný. Uložte místa z karty Hlasování.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isActive && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <FinanceCard label="Celkový bank" value={`${prizes.totalBank} Kč`} />
            <FinanceCard
              label="Jackpot bank"
              value={`${prizes.jackpotBank} Kč`}
              highlight
            />
            <FinanceCard
              label="Do ligového banku"
              value={`${prizes.leagueBank} Kč`}
              sub={isDouble ? 'Double · 200 Kč z 1. místa' : '100 Kč z 1. místa'}
            />
            <FinanceCard label="Vstupné" value={`${entryFee} Kč`} />
            <FinanceCard
              label="Re-buy"
              value={`${rebuyFee} Kč`}
              sub={`Pouze levely 1–${REBUY_LAST_LEVEL} (nyní: ${currentLevel})`}
            />
          </div>

          <div className="rounded-xl border border-casino-gold/30 bg-casino-gold/5 p-4">
            <h3 className="mb-1 font-semibold text-casino-gold">Rozdělení výher</h3>
            <p className="mb-3 text-xs text-gray-400">
              Buy-iny: {prizes.buyInCount}
              {prizes.usedFallback ? ' · fallback 50/30/20' : ' · tabulka výplat'}
              {isDouble ? ' · Double ×2' : ''}
              {' · '}
              Do ligového banku: {prizes.leagueBank.toLocaleString('cs-CZ')} Kč
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {prizes.third > 0 && (
                <PrizeSlot
                  place="3."
                  player={
                    third
                      ? (playerMap[third.playerId]?.name ?? '?')
                      : '—'
                  }
                  amount={prizes.third}
                  note="3. místo"
                />
              )}
              {prizes.second > 0 && (
                <PrizeSlot
                  place="2."
                  player={
                    second
                      ? (playerMap[second.playerId]?.name ?? '?')
                      : '—'
                  }
                  amount={prizes.second}
                  note="2. místo"
                />
              )}
              {prizes.first > 0 && (
                <PrizeSlot
                  place="1."
                  player={
                    first
                      ? (playerMap[first.playerId]?.name ?? '?')
                      : '—'
                  }
                  amount={prizes.first}
                  note={`po odvodu ${prizes.leagueBank} Kč do lig. banku`}
                />
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-700 bg-casino-card">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700 text-left text-xs uppercase tracking-wider text-gray-400">
                    <th className="sticky left-0 z-20 border-r border-slate-700/50 bg-casino-card px-3 py-3 shadow-[2px_0_6px_rgba(0,0,0,0.35)]">
                      Hráč
                    </th>
                    <th className="px-2 py-3 text-center">Vstup</th>
                    <th className="px-2 py-3 text-center">Jackpot</th>
                    <th className="px-2 py-3 text-center">Re-buy</th>
                    <th className="px-2 py-3 text-center">Poker</th>
                    <th className="px-2 py-3 text-center">Postupka</th>
                    <th className="px-2 py-3 text-center">Stav</th>
                    <th className="px-3 py-3 text-right">Akce</th>
                  </tr>
                </thead>
                <tbody>
                  {livePlayers.map((lp) => {
                    const player = playerMap[lp.playerId]
                    const rebuyAllowed =
                      currentLevel <= REBUY_LAST_LEVEL &&
                      !lp.eliminated &&
                      lp.paidEntry &&
                      canManageGame
                    const isDf = !lp.paidEntry
                    return (
                      <tr key={lp.playerId} className="border-b border-gray-800">
                        <td className="sticky left-0 z-10 border-r border-slate-700/50 bg-casino-card px-3 py-3 font-medium text-white shadow-[2px_0_6px_rgba(0,0,0,0.35)]">
                          {player?.name}
                          {lp.placement != null && (
                            <span className="ml-2 text-xs text-casino-gold">
                              #{lp.placement}
                            </span>
                          )}
                          {!lp.paidEntry && (
                            <span className="ml-1 text-xs text-orange-400">DF</span>
                          )}
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={lp.paidEntry}
                            disabled={!canManageGame}
                            onChange={(e) =>
                              onUpdatePlayer(lp.playerId, { paidEntry: e.target.checked })
                            }
                            className="h-4 w-4 accent-casino-gold"
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={lp.paidJackpot}
                            disabled={!canManageGame}
                            onChange={(e) =>
                              onUpdatePlayer(lp.playerId, { paidJackpot: e.target.checked })
                            }
                            className="h-4 w-4 accent-casino-gold"
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            value={lp.rebuys}
                            disabled={!rebuyAllowed}
                            onChange={(e) =>
                              onUpdatePlayer(lp.playerId, {
                                rebuys: Math.max(0, parseInt(e.target.value) || 0),
                              })
                            }
                            className="w-14 rounded border border-gray-600 bg-casino-darker px-1 py-1 text-center text-white disabled:opacity-40"
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={lp.hitPoker}
                            disabled={!canManageGame || isDf}
                            onChange={(e) =>
                              onUpdatePlayer(lp.playerId, { hitPoker: e.target.checked })
                            }
                            className="h-4 w-4 accent-purple-500 disabled:opacity-40"
                            title={isDf ? 'DF hráč nemůže claimovat jackpot' : 'Poker (kare)'}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={lp.hitPostupka}
                            disabled={!canManageGame || isDf}
                            onChange={(e) =>
                              onUpdatePlayer(lp.playerId, { hitPostupka: e.target.checked })
                            }
                            className="h-4 w-4 accent-purple-500 disabled:opacity-40"
                            title={isDf ? 'DF hráč nemůže claimovat jackpot' : 'Postupka v barvě'}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          {isDf ? (
                            <span className="font-semibold text-orange-400">DF</span>
                          ) : lp.eliminated ? (
                            <span className="text-orange-400">Vyřazen</span>
                          ) : (
                            <span className="text-green-400">Aktivní</span>
                          )}
                        </td>
                        <td className="space-x-1 px-3 py-3 text-right">
                          {lp.eliminated && (
                            <button
                              type="button"
                              onClick={() => onUndoElimination(lp.playerId)}
                              className="rounded bg-blue-700/80 px-2 py-1 text-xs text-white hover:bg-blue-600"
                            >
                              Zpět do hry
                            </button>
                          )}
                          {!lp.eliminated &&
                            !isDf &&
                            paidActivePlayers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => onEliminate(lp.playerId)}
                                className="rounded bg-red-700/80 px-2 py-1 text-xs text-white hover:bg-red-600"
                              >
                                Vyřadit (#{nextPlacement})
                              </button>
                            )}
                          {!lp.eliminated &&
                            !isDf &&
                            paidActivePlayers.length === 1 && (
                              <button
                                type="button"
                                onClick={() => onEliminate(lp.playerId)}
                                className="rounded bg-casino-gold/80 px-2 py-1 text-xs text-casino-darker hover:bg-casino-gold"
                              >
                                Korunovat 🏆
                              </button>
                            )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <JackpotMilestones
            livePlayers={livePlayers}
            playerMap={playerMap}
            jackpotBank={prizes.jackpotBank}
          />
        </>
      )}

      {canAdminAction && (
        <div className="rounded-xl border border-casino-gold/30 bg-casino-gold/5 p-4">
          <h3 className="mb-1 font-semibold text-casino-gold">Aktivní sezóna</h3>
          <p className="mb-3 text-xs text-gray-400">
            Rok sezóny se zobrazí v hlavičce („Sezóna {seasonYear}“) a použije se při
            archivaci do Síně slávy.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm text-gray-300">
              Rok sezóny
              <input
                type="number"
                min={2020}
                max={2100}
                value={seasonYearInput}
                onChange={(e) => setSeasonYearInput(parseInt(e.target.value) || seasonYear)}
                className="ml-2 w-24 rounded border border-gray-600 bg-casino-darker px-2 py-1.5 text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => onSeasonYearChange(seasonYearInput)}
              className="rounded-lg bg-casino-gold px-4 py-1.5 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light"
            >
              Uložit rok
            </button>
          </div>
        </div>
      )}

      {canAdminAction && (
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
          <h3 className="mb-3 font-semibold text-purple-300">Jackpot — globální stav</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-casino-card p-3">
              <p className="text-xs text-gray-400">Přenos z minulých turnajů</p>
              <p className="text-lg font-bold text-purple-300">
                {jackpotCarryover.toLocaleString('cs-CZ')} Kč
              </p>
            </div>
            <div className="rounded-lg bg-casino-card p-3">
              <p className="text-xs text-gray-400">Výchozí baseline (admin)</p>
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={baselineInput}
                  onChange={(e) => setBaselineInput(parseInt(e.target.value) || 0)}
                  className="w-24 rounded border border-gray-600 bg-casino-darker px-2 py-1 text-white"
                />
                <button
                  type="button"
                  onClick={() => onJackpotBaselineChange(baselineInput)}
                  className="rounded bg-purple-700 px-2 py-1 text-xs text-white hover:bg-purple-600"
                >
                  Uložit
                </button>
              </div>
            </div>
            <div className="rounded-lg bg-casino-card p-3">
              <p className="text-xs text-gray-400">Celkový jackpotový bank</p>
              <p className="text-lg font-bold text-casino-gold-light">
                {prizes.jackpotBank.toLocaleString('cs-CZ')} Kč
              </p>
            </div>
          </div>
        </div>
      )}

      {canAdminAction && (
        <div className="rounded-xl border border-casino-gold/30 bg-casino-card p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-casino-gold">
                Správa hráčů a hlasování ({tournamentPlayers.length}/{MAX_PLAYERS})
              </h3>
              <p className="text-xs text-gray-400">
                Správa jmen, osobních odkazů a tokenů. Sdílejte pouze osobní odkazy.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyInvitation()}
              className="rounded-lg border border-casino-gold/40 px-4 py-2 text-sm text-casino-gold hover:bg-casino-gold/10"
            >
              Kopírovat výzvu
            </button>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Jméno nového hráče"
              disabled={!canAddPlayer}
              className="min-w-[12rem] flex-1 rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white disabled:opacity-40"
            />
            <button
              type="button"
              disabled={!canAddPlayer || !newPlayerName.trim()}
              onClick={() => {
                if (newPlayerName.trim()) {
                  onAddPlayer(newPlayerName.trim())
                  setNewPlayerName('')
                }
              }}
              className="rounded-lg bg-gray-700 px-4 py-2 text-sm text-white hover:bg-gray-600 disabled:opacity-40"
            >
              Přidat hráče
            </button>
          </div>

          {copyFeedback && (
            <p className="mb-3 text-sm text-green-400">{copyFeedback}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700 text-left text-xs uppercase tracking-wider text-gray-400">
                  <th className="px-3 py-3">Hráč</th>
                  <th className="px-3 py-3">Stav hlasování</th>
                  <th className="px-3 py-3 text-right">Akce</th>
                </tr>
              </thead>
              <tbody>
                {tournamentPlayers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-gray-500">
                      Zatím žádní hráči — přidejte prvního výše.
                    </td>
                  </tr>
                ) : (
                  tournamentPlayers.map((player) => {
                    const status = getPlayerVotingStatus(
                      player.id,
                      votes,
                      votingState,
                    )
                    const isEditing = editingId === player.id

                    return (
                      <tr key={player.id} className="border-b border-gray-800">
                        <td className="px-3 py-3">
                          {isEditing ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="min-w-[8rem] flex-1 rounded border border-gray-600 bg-casino-darker px-2 py-1 text-white"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (editName.trim()) {
                                    onRenamePlayer(player.id, editName.trim())
                                  }
                                  setEditingId(null)
                                }}
                                className="text-xs font-medium text-casino-gold hover:underline"
                              >
                                Uložit
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="text-xs text-gray-400 hover:text-white"
                              >
                                Zrušit
                              </button>
                            </div>
                          ) : (
                            <span className="font-medium text-white">{player.name}</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {status.kind === 'complete' && (
                            <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-400">
                              Odhlasováno
                            </span>
                          )}
                          {status.kind === 'partial' && (
                            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400">
                              Hlasování nedokončeno ({status.pendingCount})
                            </span>
                          )}
                          {status.kind === 'none' && (
                            <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-400">
                              Nehlasoval
                            </span>
                          )}
                          {status.kind === 'inactive' && (
                            <span className="rounded bg-gray-500/15 px-2 py-0.5 text-xs font-medium text-gray-500">
                              Hlasování neaktivní
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={!player.votingToken}
                              onClick={() => void handleCopyPlayerLink(player.votingToken)}
                              className="inline-flex items-center gap-1 rounded bg-gray-700 px-2 py-1 text-xs text-white hover:bg-gray-600 disabled:opacity-40"
                              title="Kopírovat osobní odkaz"
                            >
                              <span aria-hidden>📋</span>
                              Kopírovat odkaz
                            </button>
                            <button
                              type="button"
                              disabled={resettingTokenId === player.id}
                              onClick={() => void handleResetToken(player.id)}
                              className="rounded bg-orange-800/80 px-2 py-1 text-xs text-white hover:bg-orange-700 disabled:opacity-40"
                              title="Resetovat token"
                            >
                              {resettingTokenId === player.id ? '…' : 'Reset tokenu'}
                            </button>
                            <button
                              type="button"
                              disabled={isEditing}
                              onClick={() => {
                                setEditingId(player.id)
                                setEditName(player.name)
                              }}
                              className="rounded bg-gray-700 px-2 py-1 text-xs text-white hover:bg-gray-600 disabled:opacity-40"
                            >
                              Upravit
                            </button>
                            <button
                              type="button"
                              disabled={deletingPlayerId === player.id}
                              onClick={() => void handleDeletePlayer(player)}
                              className="rounded bg-red-800/80 px-2 py-1 text-xs text-white hover:bg-red-700 disabled:opacity-40"
                            >
                              {deletingPlayerId === player.id ? '…' : 'Smazat'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canAdminAction && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-red-300">Zálohy a Obnova</h3>
              <p className="mt-1 text-xs text-gray-400">
                Automatická záloha celého stavu DB po ukončení turnaje. Obnova
                přepíše živá data — jen pro nouzové situace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadBackups()}
              disabled={backupsLoading}
              className="rounded border border-gray-600 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700/40 disabled:opacity-40"
            >
              {backupsLoading ? 'Načítám…' : 'Obnovit seznam'}
            </button>
          </div>

          {backupsError && (
            <p className="mb-3 text-sm text-red-400">{backupsError}</p>
          )}

          {backupsLoading && backups.length === 0 ? (
            <p className="text-sm text-gray-500">Načítám zálohy…</p>
          ) : backups.length === 0 ? (
            <p className="text-sm text-gray-500">
              Zatím žádné zálohy. Vzniknou automaticky po ukončení turnaje.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-lg border border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-700 text-left text-xs uppercase tracking-wider text-gray-500">
                      <th className="px-3 py-2">Vybrat</th>
                      <th className="px-3 py-2">Vytvořeno</th>
                      <th className="px-3 py-2">Turnaj</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backups.map((b) => (
                      <tr
                        key={b.id}
                        className={`border-b border-gray-800 ${
                          selectedBackupId === b.id ? 'bg-red-500/10' : ''
                        }`}
                      >
                        <td className="px-3 py-2">
                          <input
                            type="radio"
                            name="backup-select"
                            checked={selectedBackupId === b.id}
                            onChange={() => setSelectedBackupId(b.id)}
                            className="accent-red-400"
                          />
                        </td>
                        <td className="px-3 py-2 text-gray-300">
                          {new Date(b.createdAt).toLocaleString('cs-CZ')}
                        </td>
                        <td className="px-3 py-2 text-white">
                          #{b.tournamentId} · {b.tournamentName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                disabled={!selectedBackupId || restoringBackupId !== null}
                onClick={() => void handleRestoreBackup()}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-40"
              >
                {restoringBackupId
                  ? 'Obnovuji…'
                  : 'Obnovit ze zálohy'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function FinanceCard({
  label,
  value,
  highlight,
  sub,
}: {
  label: string
  value: string
  highlight?: boolean
  sub?: string
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        highlight
          ? 'border-casino-gold/40 bg-casino-gold/10'
          : 'border-gray-700 bg-casino-card'
      }`}
    >
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`text-xl font-bold ${highlight ? 'text-casino-gold' : 'text-white'}`}>
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-gray-500">{sub}</p>}
    </div>
  )
}

function PrizeSlot({
  place,
  player,
  amount,
  note,
}: {
  place: string
  player: string
  amount: number
  note: string
}) {
  return (
    <div className="rounded-lg bg-casino-card p-3">
      <p className="text-xs text-gray-400">
        {place} — {note}
      </p>
      <p className="font-medium text-white">{player}</p>
      <p className="text-lg font-bold text-casino-gold-light">{amount} Kč</p>
    </div>
  )
}

function JackpotMilestones({
  livePlayers,
  playerMap,
  jackpotBank,
}: {
  livePlayers: LivePlayerState[]
  playerMap: Record<string, Player>
  jackpotBank: number
}) {
  const pokerWinners = livePlayers.filter((p) => p.hitPoker)
  const postupkaWinners = livePlayers.filter((p) => p.hitPostupka)
  const sfPayout = calculateJackpotPayout(jackpotBank, 'straight-flush')
  const quadsPayout = calculateJackpotPayout(jackpotBank, 'quads')

  return (
    <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
      <h3 className="mb-3 font-semibold text-purple-300">
        Jackpot — milníky této noci
      </h3>
      <p className="mb-3 text-sm text-gray-400">
        Zaškrtněte hráče, kteří trefili prémiovou kombinaci. Při ukončení turnaje se
        záznam uloží do historie.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-casino-card p-3">
          <p className="text-sm font-medium text-purple-300">Postupka v barvě — 100%</p>
          <p className="text-lg font-bold text-white">
            {sfPayout.toLocaleString('cs-CZ')} Kč
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {postupkaWinners.length > 0
              ? postupkaWinners.map((p) => playerMap[p.playerId]?.name).join(', ')
              : 'Zatím nikdo'}
          </p>
        </div>
        <div className="rounded-lg bg-casino-card p-3">
          <p className="text-sm font-medium text-purple-300">Poker (kare) — 50%</p>
          <p className="text-lg font-bold text-white">
            {quadsPayout.toLocaleString('cs-CZ')} Kč
          </p>
          <p className="mt-1 text-xs text-gray-400">
            {pokerWinners.length > 0
              ? pokerWinners.map((p) => playerMap[p.playerId]?.name).join(', ')
              : 'Zatím nikdo'}
          </p>
        </div>
      </div>
    </div>
  )
}
