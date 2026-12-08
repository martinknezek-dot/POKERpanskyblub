import { formatTime, playAlarmSound } from '../utils/alarm'
import {
  formatBlinds,
  getBlindLevels,
  MAX_BLIND_LEVEL,
  REBUY_LAST_LEVEL,
} from '../utils/blinds'

interface PokerTimerProps {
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

const levels = getBlindLevels()

export default function PokerTimer({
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
}: PokerTimerProps) {
  const current = levels[currentLevel - 1] ?? levels[0]
  const next = levels[currentLevel]

  const progress =
    levelDuration > 0
      ? ((levelDuration - secondsLeft) / levelDuration) * 100
      : 0

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="relative w-full max-w-md">
        <div className="absolute inset-0 rounded-full bg-casino-gold/10 blur-3xl" />
        <div
          className={`relative font-mono text-7xl font-bold tracking-wider sm:text-8xl ${
            secondsLeft === 0
              ? 'animate-pulse text-red-500'
              : secondsLeft <= 60
                ? 'text-orange-400'
                : 'text-casino-gold-light'
          }`}
        >
          {formatTime(secondsLeft)}
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-casino-card">
          <div
            className="h-full rounded-full bg-gradient-to-r from-casino-gold to-casino-gold-light transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {canControl && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <label className="text-xs text-gray-400">
            Upravit zbývající čas (min)
            <input
              type="number"
              min={0}
              max={120}
              defaultValue={Math.ceil(secondsLeft / 60)}
              key={`min-${secondsLeft}`}
              onChange={(e) => {
                const mins = parseInt(e.target.value) || 0
                onAdjustSeconds(mins * 60)
              }}
              className="ml-2 w-16 rounded border border-gray-600 bg-casino-darker px-2 py-1 text-center text-white"
            />
          </label>
          <label className="text-xs text-gray-400">
            Sekundy
            <input
              type="number"
              min={0}
              max={59}
              defaultValue={secondsLeft % 60}
              key={`sec-${secondsLeft}`}
              onChange={(e) => {
                const mins = Math.floor(secondsLeft / 60)
                const secs = parseInt(e.target.value) || 0
                onAdjustSeconds(mins * 60 + secs)
              }}
              className="ml-2 w-16 rounded border border-gray-600 bg-casino-darker px-2 py-1 text-center text-white"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-gray-700 bg-casino-card/50 px-4 py-3">
        {canAdjustDuration && (
          <label className="flex items-center gap-2 text-xs text-gray-400">
            <span>Délka levelu (min):</span>
            <input
              type="number"
              min={1}
              max={60}
              value={Math.round(levelDuration / 60)}
              onChange={(e) =>
                onAdjustDuration((parseInt(e.target.value) || 20) * 60)
              }
              className="w-16 rounded border border-gray-600 bg-casino-darker px-2 py-1 text-center text-white"
            />
          </label>
        )}
        <button
          type="button"
          onClick={() => playAlarmSound()}
          className="rounded-lg bg-purple-700/80 px-4 py-2 text-sm font-medium text-white hover:bg-purple-600"
        >
          🔊 Přehrát zvuk
        </button>
      </div>

      <div className="grid w-full max-w-lg grid-cols-2 gap-4">
        <div
          className={`rounded-xl border p-4 text-center ${
            current.level === REBUY_LAST_LEVEL
              ? 'border-orange-400 bg-orange-500/15 ring-2 ring-orange-400/50'
              : 'border-casino-gold/30 bg-casino-card'
          }`}
        >
          <p className="text-xs uppercase tracking-widest text-gray-400">
            Aktuální blindy
            {current.level === REBUY_LAST_LEVEL && (
              <span className="ml-1 block text-orange-300">
                ⏱ Poslední level pro re-buy
              </span>
            )}
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-casino-gold">
            Level {current.level}
          </p>
          <p className="text-xl text-white">{formatBlinds(current)}</p>
        </div>
        <div className="rounded-xl border border-gray-700 bg-casino-card/50 p-4 text-center">
          <p className="text-xs uppercase tracking-widest text-gray-400">
            Další blindy
          </p>
          {next ? (
            <>
              <p className="mt-1 font-display text-2xl font-bold text-gray-300">
                Level {next.level}
              </p>
              <p className="text-xl text-gray-400">{formatBlinds(next)}</p>
            </>
          ) : (
            <p className="mt-4 text-gray-500">Poslední level</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={onPlay}
          disabled={!canControl}
          className="rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white transition hover:bg-green-600 disabled:opacity-40"
        >
          ▶ Spustit
        </button>
        <button
          type="button"
          onClick={onPause}
          disabled={!canControl}
          className="rounded-lg bg-yellow-700 px-6 py-2.5 font-semibold text-white transition hover:bg-yellow-600 disabled:opacity-40"
        >
          ⏸ Pauza
        </button>
        <button
          type="button"
          onClick={onPrevious}
          disabled={!canControl || currentLevel <= 1}
          className="rounded-lg bg-gray-700 px-6 py-2.5 font-semibold text-white transition hover:bg-gray-600 disabled:opacity-40"
        >
          ◀ Předchozí level
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={!canControl || currentLevel >= MAX_BLIND_LEVEL}
          className="rounded-lg bg-gray-700 px-6 py-2.5 font-semibold text-white transition hover:bg-gray-600 disabled:opacity-40"
        >
          Další level ▶
        </button>
      </div>

      {isRunning && (
        <p className="text-xs text-green-400">● Timer běží · obrazovka zůstává aktivní</p>
      )}
    </div>
  )
}
