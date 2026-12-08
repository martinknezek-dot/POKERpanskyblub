import { useMemo, useState } from 'react'
import type { CompletedTournament, Player, SeasonArchiveEntry } from '../types'
import {
  calculatePlayerStats,
  sortPlayerStats,
  type PlayerStats,
  type StatsSortKey,
} from '../utils/stats'
import { getLeagueBankDeduction } from '../utils/finance'

type StatsScope = 'current' | 'all'

interface StatisticsProps {
  players: Player[]
  tournamentHistory: CompletedTournament[]
  seasonArchives: SeasonArchiveEntry[]
  jackpotBank: number
  seasonYear: number
}

const COLUMNS: {
  key: StatsSortKey
  label: string
  title?: string
  align?: 'left' | 'right' | 'center'
}[] = [
  { key: 'playerName', label: 'Hráč', align: 'left' },
  { key: 'gamesPlayed', label: 'Hry', title: 'Počet odehraných turnajů', align: 'center' },
  { key: 'itmPercent', label: 'ITM %', title: 'In The Money — top placené pozice', align: 'right' },
  { key: 'ftPercent', label: 'FT %', title: 'Final Table — top 4', align: 'right' },
  { key: 'avgPosition', label: 'Ø Pozice', title: 'Průměrné umístění', align: 'right' },
  { key: 'avgPoints', label: 'Ø Body', title: 'Průměrný bodový zisk', align: 'right' },
  { key: 'netProfit', label: 'Čistý zisk', title: 'Výhry − vstupy a re-buye', align: 'right' },
  { key: 'roiPercent', label: 'ROI %', title: 'Return on Investment', align: 'right' },
  { key: 'rebuyIndex', label: 'Re-buy', title: 'Průměr re-buyů na turnaj', align: 'right' },
  { key: 'bubbleCount', label: 'Bubble', title: 'O jedno místo pod placenými', align: 'center' },
  { key: 'conversionRate', label: 'Conv %', title: 'FT → 1. místo', align: 'right' },
  { key: 'form', label: 'Forma', title: 'Průměr pozice za posledních 5 her', align: 'right' },
]

function formatPct(n: number): string {
  return `${n.toFixed(0)}%`
}

function formatNum(n: number, digits = 1): string {
  return n.toFixed(digits)
}

function formatKc(n: number): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}${Math.round(n).toLocaleString('cs-CZ')} Kč`
}

function cellValue(row: PlayerStats, key: StatsSortKey): string {
  switch (key) {
    case 'playerName':
      return row.playerName
    case 'gamesPlayed':
      return String(row.gamesPlayed)
    case 'itmPercent':
      return formatPct(row.itmPercent)
    case 'ftPercent':
      return formatPct(row.ftPercent)
    case 'avgPosition':
      return row.avgPosition > 0 ? formatNum(row.avgPosition) : '—'
    case 'avgPoints':
      return formatNum(row.avgPoints)
    case 'netProfit':
      return formatKc(row.netProfit)
    case 'roiPercent':
      return formatPct(row.roiPercent)
    case 'rebuyIndex':
      return formatNum(row.rebuyIndex, 2)
    case 'bubbleCount':
      return String(row.bubbleCount)
    case 'conversionRate':
      return formatPct(row.conversionRate)
    case 'form':
      return row.form != null ? formatNum(row.form) : '—'
    default:
      return '—'
  }
}

function cellClass(row: PlayerStats, key: StatsSortKey): string {
  if (key === 'netProfit') {
    if (row.netProfit > 0) return 'text-emerald-400'
    if (row.netProfit < 0) return 'text-red-400'
  }
  if (key === 'roiPercent') {
    if (row.roiPercent > 0) return 'text-emerald-400'
    if (row.roiPercent < 0) return 'text-red-400'
  }
  if (key === 'playerName') return 'font-medium text-white'
  return 'text-gray-200'
}

function collectArchivedGames(
  seasonArchives: SeasonArchiveEntry[],
): CompletedTournament[] {
  return seasonArchives.flatMap((a) => a.standingsSnapshot?.games ?? [])
}

function dedupeGames(games: CompletedTournament[]): CompletedTournament[] {
  const seen = new Set<string>()
  const out: CompletedTournament[] = []
  for (const g of games) {
    const key = `${g.completedAt}|${g.seasonSlot}|${g.month}|${g.isDouble ? 1 : 0}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(g)
  }
  return out
}

export default function Statistics({
  players,
  tournamentHistory,
  seasonArchives,
  jackpotBank,
  seasonYear,
}: StatisticsProps) {
  const [scope, setScope] = useState<StatsScope>('current')
  const [sortKey, setSortKey] = useState<StatsSortKey>('netProfit')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const scopedHistory = useMemo(() => {
    if (scope === 'current') return tournamentHistory
    const archived = collectArchivedGames(seasonArchives)
    return dedupeGames([...archived, ...tournamentHistory])
  }, [scope, tournamentHistory, seasonArchives])

  const stats = useMemo(
    () => calculatePlayerStats(players, scopedHistory),
    [players, scopedHistory],
  )

  const sorted = useMemo(
    () => sortPlayerStats(stats, sortKey, sortDir),
    [stats, sortKey, sortDir],
  )

  const leagueBankTotal = useMemo(
    () =>
      scopedHistory.reduce(
        (sum, t) => sum + getLeagueBankDeduction(t.isDouble),
        0,
      ),
    [scopedHistory],
  )

  const archivedGamesCount = useMemo(
    () => collectArchivedGames(seasonArchives).length,
    [seasonArchives],
  )

  const handleSort = (key: StatsSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'playerName' || key === 'avgPosition' || key === 'form' ? 'asc' : 'desc')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Statistiky</h2>
        <p className="text-sm text-gray-400">
          {scope === 'current'
            ? `Sezóna ${seasonYear} · metriky z dokončených turnajů`
            : 'Všechny hry · aktivní sezóna + archivované turnaje'}{' '}
          · kliknutím na sloupec seřadíte
        </p>
      </div>

      <div
        className="inline-flex rounded-full border border-gray-600 bg-casino-darker p-1"
        role="group"
        aria-label="Rozsah statistik"
      >
        <button
          type="button"
          onClick={() => setScope('current')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            scope === 'current'
              ? 'bg-casino-gold text-casino-darker shadow'
              : 'text-gray-300 hover:text-white'
          }`}
        >
          Aktuální sezóna
        </button>
        <button
          type="button"
          onClick={() => setScope('all')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            scope === 'all'
              ? 'bg-casino-gold text-casino-darker shadow'
              : 'text-gray-300 hover:text-white'
          }`}
        >
          Všechny hry
        </button>
      </div>

      {scope === 'all' && archivedGamesCount === 0 && seasonArchives.length > 0 && (
        <p className="text-xs text-amber-300/90">
          Starší archivy neobsahují detailní turnaje — „Všechny hry“ zatím kombinuje
          aktuální sezónu. Kompletní historie se uloží při příštím ukončení sezóny.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard
          label={scope === 'current' ? 'Dokončené turnaje' : 'Dokončené turnaje (celkem)'}
          value={String(scopedHistory.length)}
        />
        <SummaryCard
          label="Jackpot"
          value={`${jackpotBank.toLocaleString('cs-CZ')} Kč`}
        />
        <SummaryCard
          label={scope === 'current' ? 'Ligový bank (sezóna)' : 'Ligový bank (celkem)'}
          value={`${leagueBankTotal.toLocaleString('cs-CZ')} Kč`}
          highlight
        />
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-gray-700 bg-casino-card/60 px-6 py-10 text-center text-sm text-gray-500">
          Zatím nejsou data — statistiky se objeví po dokončení turnajů.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-casino-gold/20 bg-casino-card shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-gray-700 bg-casino-darker text-left text-xs uppercase tracking-wider text-gray-400">
                  {COLUMNS.map((col) => {
                    const active = sortKey === col.key
                    const isName = col.key === 'playerName'
                    return (
                      <th
                        key={col.key}
                        title={col.title}
                        className={`px-3 py-3 ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        } ${
                          isName
                            ? 'sticky left-0 z-20 border-r border-slate-700/50 bg-casino-darker shadow-[2px_0_6px_rgba(0,0,0,0.35)]'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className={`inline-flex items-center gap-1 transition hover:text-casino-gold ${
                            active ? 'text-casino-gold' : ''
                          }`}
                        >
                          {col.label}
                          <span className="text-[10px] opacity-70">
                            {active ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                          </span>
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, idx) => {
                  const stickyBg =
                    idx === 0 ? 'bg-[#1c2430]' : 'bg-casino-card'
                  return (
                  <tr
                    key={row.playerId}
                    className={`border-b border-gray-800 transition hover:bg-white/5 ${
                      idx === 0 ? 'bg-casino-gold/5' : ''
                    }`}
                  >
                    {COLUMNS.map((col) => {
                      const isName = col.key === 'playerName'
                      return (
                      <td
                        key={col.key}
                        className={`px-3 py-3 font-mono text-xs sm:text-sm ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        } ${cellClass(row, col.key)} ${
                          isName
                            ? `sticky left-0 z-10 border-r border-slate-700/50 font-sans shadow-[2px_0_6px_rgba(0,0,0,0.35)] ${stickyBg}`
                            : ''
                        }`}
                      >
                        {cellValue(row, col.key)}
                      </td>
                      )
                    })}
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-gray-700 bg-casino-card/50 p-4">
        <h3 className="mb-2 text-sm font-semibold text-gray-300">Legenda</h3>
        <ul className="grid gap-1 text-xs text-gray-400 sm:grid-cols-2">
          <li>• ITM % — podíl turnajů s výplatou (placené pozice)</li>
          <li>• FT % — podíl turnajů s umístěním v top 4</li>
          <li>• Čistý zisk — vyhrané ceny − vstupy a re-buye</li>
          <li>• ROI % — (zisk / náklady) × 100</li>
          <li>• Bubble — o 1 místo pod poslední placenou pozicí</li>
          <li>• Conv % — kolik top-4 finishů končí 1. místem</li>
          <li>• Forma — průměr pozice za posledních 5 her</li>
          <li>• Ligový bank — 100 Kč (200 Kč Double) z 1. místa</li>
          <li>• DF turnaje se do statistik nepočítají</li>
        </ul>
      </div>
    </div>
  )
}

function SummaryCard({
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
      className={`rounded-xl border p-4 ${
        highlight
          ? 'border-casino-gold/40 bg-casino-gold/10'
          : 'border-gray-700 bg-casino-card'
      }`}
    >
      <p className="text-xs text-gray-400">{label}</p>
      <p
        className={`mt-1 text-xl font-bold ${
          highlight ? 'text-casino-gold' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
