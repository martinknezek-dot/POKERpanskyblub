import {
  formatBlinds,
  getBlindLevels,
  REBUY_LAST_LEVEL,
} from '../utils/blinds'

interface BlindStructureBoxProps {
  currentLevel?: number
}

const levels = getBlindLevels()

export default function BlindStructureBox({ currentLevel }: BlindStructureBoxProps) {
  return (
    <div>
      <h3 className="mb-1 font-display text-lg font-semibold text-casino-gold">
        Struktura blindů
      </h3>
      <p className="mb-3 text-xs text-gray-400">
        11 levelů · Level {REBUY_LAST_LEVEL} = poslední re-buy ★
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {levels.map((lvl) => (
          <div
            key={lvl.level}
            className={`rounded-lg px-2 py-1.5 text-center text-xs ${
              currentLevel !== undefined && lvl.level === currentLevel
                ? 'bg-casino-gold/30 font-bold text-casino-gold-light'
                : lvl.level === REBUY_LAST_LEVEL
                  ? 'border border-orange-400/60 bg-orange-500/10 text-orange-200'
                  : 'bg-casino-darker text-gray-400'
            }`}
          >
            Level {lvl.level}: {formatBlinds(lvl)}
            {lvl.level === REBUY_LAST_LEVEL && ' ★'}
          </div>
        ))}
      </div>
    </div>
  )
}
