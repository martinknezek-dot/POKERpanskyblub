import { useMemo, useState } from 'react'
import type { LivePlayerState, Player } from '../types'
import { getStartingStack } from '../utils/chips'
import {
  calculateAverageStack,
  calculateTotalChipsInPlay,
  REBUY_LAST_LEVEL,
} from '../utils/blinds'
import PokerTimer from './PokerTimer'
import ChipStackBox from './ChipStackBox'
import BlindStructureBox from './BlindStructureBox'
import TvModeOverlay from './TvModeOverlay'

interface LiveTournamentProps {
  players: Player[]
  livePlayers: LivePlayerState[]
  tournamentNumber: number
  isDouble: boolean
  isActive: boolean
  secondsLeft: number
  isRunning: boolean
  currentLevel: number
  levelDuration: number
  canControl: boolean
  canAdjustDuration: boolean
  onPlay: () => void
  onPause: () => void
  onSkip: () => void
  onPrevious: () => void
  onAdjustSeconds: (seconds: number) => void
  onAdjustDuration: (seconds: number) => void
}

export default function LiveTournament({
  players,
  livePlayers,
  tournamentNumber,
  isDouble,
  isActive,
  secondsLeft,
  isRunning,
  currentLevel,
  levelDuration,
  canControl,
  canAdjustDuration,
  onPlay,
  onPause,
  onSkip,
  onPrevious,
  onAdjustSeconds,
  onAdjustDuration,
}: LiveTournamentProps) {
  const [tvMode, setTvMode] = useState(false)
  const startingStack = getStartingStack(isDouble)
  const checkedInPlayers = livePlayers.filter((p) => p.paidEntry)
  const activePlayers = checkedInPlayers.filter((p) => !p.eliminated)
  const outOfGamePlayers = livePlayers.filter(
    (p) => p.eliminated || !p.paidEntry,
  )
  const checkedInPlayerIds = checkedInPlayers.map((p) => p.playerId)
  const rebuysByPlayer = Object.fromEntries(
    livePlayers.map((p) => [p.playerId, p.rebuys]),
  )

  const totalChips = useMemo(
    () =>
      calculateTotalChipsInPlay(
        checkedInPlayers.length,
        rebuysByPlayer,
        checkedInPlayerIds,
        startingStack,
      ),
    [checkedInPlayers.length, checkedInPlayerIds, rebuysByPlayer, startingStack],
  )

  const avgStack = useMemo(
    () => calculateAverageStack(totalChips, activePlayers.length),
    [totalChips, activePlayers.length],
  )

  const playerMap = Object.fromEntries(players.map((p) => [p.id, p]))

  if (!isActive) {
    return (
      <div className="rounded-xl border border-gray-700 bg-casino-card p-12 text-center">
        <p className="text-4xl">🃏</p>
        <h2 className="mt-4 font-display text-xl font-bold text-white">
          Žádný aktivní turnaj
        </h2>
        <p className="mt-2 text-gray-400">
          Administrátor musí nejdříve spustit turnaj v sekci Administrace.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Turnaj #{tournamentNumber}
            {isDouble && (
              <span className="ml-2 rounded bg-casino-gold/20 px-2 py-0.5 text-sm text-casino-gold">
                ★ DOUBLE · stack 10 300
              </span>
            )}
          </h2>
          <p className="text-sm text-gray-400">Živá hra probíhá</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setTvMode(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-casino-gold/40 bg-casino-gold/10 px-4 py-2 text-sm font-semibold text-casino-gold transition hover:bg-casino-gold/20"
          >
            <TvExpandIcon />
            Režim obrazovky
          </button>
          <div className="flex flex-wrap gap-4">
            <InfoPill
              label="Startovní stack"
              value={startingStack.toLocaleString('cs-CZ')}
            />
            <InfoPill
              label="Žetony ve hře"
              value={totalChips.toLocaleString('cs-CZ')}
            />
            <InfoPill
              label="Průměrný stack"
              value={avgStack.toLocaleString('cs-CZ')}
              highlight
            />
            <InfoPill
              label="Zbývá hráčů"
              value={`${activePlayers.length} / ${checkedInPlayers.length}`}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-casino-gold/30 bg-gradient-to-b from-casino-felt/30 to-casino-card p-8">
        <PokerTimer
          secondsLeft={secondsLeft}
          isRunning={isRunning}
          currentLevel={currentLevel}
          levelDuration={levelDuration}
          canControl={canControl}
          canAdjustDuration={canAdjustDuration}
          onPlay={onPlay}
          onPause={onPause}
          onSkip={onSkip}
          onPrevious={onPrevious}
          onAdjustSeconds={onAdjustSeconds}
          onAdjustDuration={onAdjustDuration}
        />
      </div>

      {currentLevel > REBUY_LAST_LEVEL && (
        <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-sm text-orange-300">
          ⚠ Období re-buyů skončilo (pouze levely 1–3). Aktuální level: {currentLevel}
        </div>
      )}

      <div className="rounded-xl border border-casino-gold/25 bg-casino-card/60 p-5 shadow-lg shadow-black/20 backdrop-blur">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChipStackBox isDouble={isDouble} />
          <BlindStructureBox currentLevel={currentLevel} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PlayerList
          title="Ve hře"
          players={activePlayers}
          playerMap={playerMap}
          startingStack={startingStack}
          variant="active"
        />
        <PlayerList
          title="Vyřazeni"
          players={[...outOfGamePlayers].sort(
            (a, b) => (b.placement ?? 0) - (a.placement ?? 0),
          )}
          playerMap={playerMap}
          startingStack={startingStack}
          variant="eliminated"
        />
      </div>

      {tvMode && (
        <TvModeOverlay
          tournamentNumber={tournamentNumber}
          isDouble={isDouble}
          secondsLeft={secondsLeft}
          isRunning={isRunning}
          currentLevel={currentLevel}
          playersRemaining={activePlayers.length}
          playersTotal={checkedInPlayers.length}
          averageStack={avgStack}
          totalChips={totalChips}
          canControl={canControl}
          onPlay={onPlay}
          onPause={onPause}
          onSkip={onSkip}
          onClose={() => setTvMode(false)}
        />
      )}
    </div>
  )
}

function TvExpandIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  )
}

function InfoPill({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-lg px-4 py-2 text-center ${
        highlight
          ? 'border border-casino-gold/40 bg-casino-gold/10'
          : 'border border-gray-700 bg-casino-card'
      }`}
    >
      <p className="text-xs text-gray-400">{label}</p>
      <p
        className={`font-mono text-lg font-bold ${highlight ? 'text-casino-gold' : 'text-white'}`}
      >
        {value}
      </p>
    </div>
  )
}

function PlayerList({
  title,
  players,
  playerMap,
  startingStack,
  variant,
}: {
  title: string
  players: LivePlayerState[]
  playerMap: Record<string, Player>
  startingStack: number
  variant: 'active' | 'eliminated'
}) {
  return (
    <div className="rounded-xl border border-gray-700 bg-casino-card">
      <div className="border-b border-gray-700 px-4 py-3">
        <h3 className="font-semibold text-gray-200">{title}</h3>
      </div>
      <ul className="divide-y divide-gray-800">
        {players.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-gray-500">Nikdo</li>
        ) : (
          players.map((lp) => {
            const player = playerMap[lp.playerId]
            return (
              <li
                key={lp.playerId}
                className="flex items-center justify-between px-4 py-3"
              >
                <div>
                  <span
                    className={
                      variant === 'eliminated' ? 'text-gray-500' : 'text-white'
                    }
                  >
                    {player?.name}
                  </span>
                  {!lp.paidEntry && (
                    <span className="ml-2 text-xs text-orange-400">DF</span>
                  )}
                  {lp.rebuys > 0 && (
                    <span className="ml-2 text-xs text-gray-400">
                      (+{lp.rebuys} re-buy)
                    </span>
                  )}
                </div>
                <div className="text-right text-sm">
                  {variant === 'eliminated' && lp.placement && (
                    <span className="text-gray-400">#{lp.placement}</span>
                  )}
                  {variant === 'active' && (
                    <span className="font-mono text-casino-gold-light">
                      {startingStack.toLocaleString('cs-CZ')}
                    </span>
                  )}
                </div>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
