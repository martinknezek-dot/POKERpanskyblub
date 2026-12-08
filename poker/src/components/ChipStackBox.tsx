import { getChipsForDisplay, getStartingStack } from '../utils/chips'

interface ChipStackBoxProps {
  isDouble?: boolean
}

export default function ChipStackBox({ isDouble = false }: ChipStackBoxProps) {
  const chips = getChipsForDisplay(isDouble)
  const total = getStartingStack(isDouble)

  return (
    <div>
      <h3 className="mb-1 font-display text-lg font-semibold text-casino-gold">
        Startovní stack — rozložení žetonů
      </h3>
      <p className="mb-3 text-xs text-gray-400">
        Hodnota žetonů × počet kusů
        {isDouble && ' · Double turnaj přidává 1× 5000'}
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        {chips.map((chip) => (
          <div
            key={`${chip.value}-${chip.colorKey}`}
            className="flex items-center gap-2 rounded-lg border border-gray-700 bg-casino-darker/80 px-2.5 py-1.5"
          >
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ${chip.tailwindBg} ${chip.tailwindRing}`}
            >
              {chip.value >= 1000 ? `${chip.value / 1000}k` : chip.value}
            </span>
            <div className="text-left">
              <p className="text-sm font-medium text-white">
                {chip.count}× {chip.value.toLocaleString('cs-CZ')}
              </p>
              <p className="text-[11px] text-gray-400">{chip.labelCs}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-casino-gold/30 bg-casino-gold/10 px-3 py-2 text-center">
        <p className="text-xs uppercase tracking-wider text-gray-400">
          Celkový startovní stack
        </p>
        <p className="font-mono text-2xl font-bold text-casino-gold-light">
          {total.toLocaleString('cs-CZ')}
        </p>
      </div>
    </div>
  )
}
