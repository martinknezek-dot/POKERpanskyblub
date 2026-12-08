import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { formatTime } from '../utils/alarm'
import {
  formatBlinds,
  getBlindLevels,
  MAX_BLIND_LEVEL,
} from '../utils/blinds'

interface TvModeOverlayProps {
  tournamentNumber: number
  isDouble: boolean
  secondsLeft: number
  isRunning: boolean
  currentLevel: number
  playersRemaining: number
  playersTotal: number
  averageStack: number
  totalChips: number
  canControl: boolean
  onPlay: () => void
  onPause: () => void
  onSkip: () => void
  onClose: () => void
}

const levels = getBlindLevels()

export default function TvModeOverlay({
  tournamentNumber,
  isDouble,
  secondsLeft,
  isRunning,
  currentLevel,
  playersRemaining,
  playersTotal,
  averageStack,
  totalChips,
  canControl,
  onPlay,
  onPause,
  onSkip,
  onClose,
}: TvModeOverlayProps) {
  const current = levels[currentLevel - 1] ?? levels[0]
  const next = levels[currentLevel]
  const urgent = secondsLeft > 0 && secondsLeft <= 60
  const finished = secondsLeft === 0

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950 p-4 text-white sm:p-6 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Režim obrazovky"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(212,175,55,0.08)_0%,_transparent_55%)]" />

      <header className="relative z-10 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 sm:text-sm">
            Turnaj #{tournamentNumber}
            {isDouble ? ' · Double' : ''}
            {isRunning ? ' · ● Živě' : ''}
          </p>
          <p className="mt-1 font-display text-lg text-slate-300 sm:text-xl">
            Level {current.level}
            {current.isAllIn ? ' · All-in' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          aria-label="Zavřít režim obrazovky"
        >
          ✕ Zavřít
        </button>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center sm:gap-6">
        <p
          className={`font-mono text-7xl font-bold leading-none tracking-wider sm:text-8xl md:text-9xl ${
            finished
              ? 'animate-pulse text-red-500'
              : urgent
                ? 'animate-pulse text-orange-400'
                : 'text-amber-300'
          }`}
        >
          {formatTime(secondsLeft)}
        </p>

        <div className="mt-2 space-y-2 sm:mt-4">
          <p className="text-xs uppercase tracking-[0.25em] text-slate-500 sm:text-sm">
            Aktuální blindy
          </p>
          <p className="font-display text-4xl font-bold text-white sm:text-5xl md:text-6xl lg:text-7xl">
            {formatBlinds(current)}
          </p>
          <p className="text-lg text-slate-400 sm:text-xl md:text-2xl">
            {next ? (
              <>
                Příští:{' '}
                <span className="font-semibold text-slate-200">
                  {formatBlinds(next)}
                </span>
              </>
            ) : (
              <span className="text-slate-500">Poslední level</span>
            )}
          </p>
        </div>
      </main>

      <footer className="relative z-10 space-y-5 sm:space-y-6">
        <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-4 sm:gap-6 sm:pt-6">
          <TvStat
            label="Zbývá hráčů"
            value={`${playersRemaining} / ${playersTotal}`}
          />
          <TvStat
            label="Průměrný stack"
            value={averageStack.toLocaleString('cs-CZ')}
            highlight
          />
          <TvStat
            label="Žetony ve hře"
            value={totalChips.toLocaleString('cs-CZ')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          <TvControlButton
            label="Spustit"
            onClick={onPlay}
            disabled={!canControl || isRunning}
            variant="play"
          />
          <TvControlButton
            label="Zastavit"
            onClick={onPause}
            disabled={!canControl || !isRunning}
            variant="pause"
          />
          <TvControlButton
            label="Další level"
            onClick={onSkip}
            disabled={!canControl || currentLevel >= MAX_BLIND_LEVEL}
            variant="next"
          />
        </div>
      </footer>
    </div>,
    document.body,
  )
}

function TvStat({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className="text-center">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 sm:text-xs">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-base font-bold sm:text-xl md:text-2xl ${
          highlight ? 'text-amber-300' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  )
}

function TvControlButton({
  label,
  onClick,
  disabled,
  variant,
}: {
  label: string
  onClick: () => void
  disabled: boolean
  variant: 'play' | 'pause' | 'next'
}) {
  const styles =
    variant === 'play'
      ? 'bg-emerald-700 hover:bg-emerald-600'
      : variant === 'pause'
        ? 'bg-amber-700 hover:bg-amber-600'
        : 'bg-slate-700 hover:bg-slate-600'

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-12 min-w-[8.5rem] rounded-2xl px-5 py-3 text-base font-semibold text-white shadow-lg transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-14 sm:min-w-[10rem] sm:text-lg ${styles}`}
    >
      {label}
    </button>
  )
}
