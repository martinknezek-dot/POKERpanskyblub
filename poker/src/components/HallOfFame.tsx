import { useEffect, useMemo, useState } from 'react'
import type {
  SeasonArchiveEntry,
  SeasonArchiveStandingsSnapshot,
  JackpotHistoryEntry,
} from '../types'
import { CZECH_MONTHS, CZECH_MONTH_SHORT } from '../types'

const ALL_TIME_VALUE = '__all_time__'

interface HallOfFameProps {
  seasonArchives: SeasonArchiveEntry[]
  jackpotHistory: JackpotHistoryEntry[]
  seasonYear: number
  loading?: boolean
}

function monthShortLabel(month: string, tournamentId: number): string {
  const idx = CZECH_MONTHS.indexOf(month)
  if (idx >= 0) return CZECH_MONTH_SHORT[idx]
  if (tournamentId >= 1 && tournamentId <= 12) return CZECH_MONTH_SHORT[tournamentId - 1]
  return month.slice(0, 3)
}

function buildAllTimeSnapshot(
  archives: SeasonArchiveEntry[],
): SeasonArchiveStandingsSnapshot | null {
  const withData = archives.filter((a) => a.standingsSnapshot?.rows?.length)
  if (withData.length === 0) return null

  const byPlayer = new Map<
    string,
    {
      playerId: string
      name: string
      totalScore: number
      seasons: number
    }
  >()

  for (const archive of withData) {
    for (const row of archive.standingsSnapshot!.rows) {
      const key = row.playerId || row.name
      const existing = byPlayer.get(key)
      if (existing) {
        existing.totalScore += row.totalScore
        existing.seasons += 1
      } else {
        byPlayer.set(key, {
          playerId: row.playerId,
          name: row.name,
          totalScore: row.totalScore,
          seasons: 1,
        })
      }
    }
  }

  const sorted = [...byPlayer.values()].sort((a, b) => b.totalScore - a.totalScore)
  const leader = sorted[0]?.totalScore ?? 0

  return {
    tournaments: withData.map((a, i) => ({
      id: i + 1,
      month: a.seasonLabel.replace(/^Sezóna\s+/i, 'S'),
      isDouble: false,
      completed: true,
    })),
    rows: sorted.map((p) => {
      const pointsByArchive = withData.map((a) => {
        const match = a.standingsSnapshot!.rows.find(
          (r) => (r.playerId || r.name) === (p.playerId || p.name),
        )
        return match?.totalScore ?? 0
      })
      return {
        playerId: p.playerId,
        name: p.name,
        tournamentPoints: pointsByArchive,
        countedIndices: pointsByArchive
          .map((pts, idx) => (pts > 0 ? idx : -1))
          .filter((idx) => idx >= 0),
        totalScore: p.totalScore,
        pointDeficit: leader - p.totalScore,
        unpaidFlags: pointsByArchive.map(() => false),
      }
    }),
  }
}

function ArchivedStandingsTable({
  snapshot,
  allTime,
}: {
  snapshot: SeasonArchiveStandingsSnapshot
  allTime?: boolean
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-casino-gold/20 bg-casino-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" lang="cs" translate="no">
          <thead>
            <tr className="border-b border-gray-700 text-left text-xs uppercase tracking-wider text-gray-400">
              <th className="sticky left-0 z-20 w-12 min-w-12 bg-casino-card px-3 py-3">
                #
              </th>
              <th className="sticky left-12 z-20 border-r border-slate-700/50 bg-casino-card px-4 py-3 shadow-[2px_0_6px_rgba(0,0,0,0.35)]">
                Hráč
              </th>
              {snapshot.tournaments.map((t) => (
                <th key={t.id} className="px-2 py-3 text-center">
                  <span className={t.isDouble ? 'text-casino-gold' : ''}>
                    {allTime ? t.month : monthShortLabel(t.month, t.id)}
                    {t.isDouble && ' ★'}
                  </span>
                </th>
              ))}
              <th className="px-4 py-3 text-right">Celkem</th>
              <th className="px-4 py-3 text-right">Ztráta</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.rows.map((row, idx) => {
              const stickyBg = idx < 3 ? 'bg-[#1c2430]' : 'bg-casino-card'
              const counted = new Set(row.countedIndices)
              return (
                <tr
                  key={row.playerId || `${row.name}-${idx}`}
                  className={`border-b border-gray-800 transition hover:bg-white/5 ${
                    idx < 3 ? 'bg-casino-gold/5' : ''
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 w-12 min-w-12 px-3 py-3 font-bold text-casino-gold ${stickyBg}`}
                  >
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                  </td>
                  <td
                    className={`sticky left-12 z-10 border-r border-slate-700/50 px-4 py-3 font-medium text-white shadow-[2px_0_6px_rgba(0,0,0,0.35)] ${stickyBg}`}
                  >
                    {row.name}
                  </td>
                  {snapshot.tournaments.map((t, tIdx) => {
                    const pts = row.tournamentPoints[tIdx] ?? 0
                    const isCounted = counted.has(tIdx) && pts > 0
                    const isUnpaid = row.unpaidFlags[tIdx]
                    return (
                      <td
                        key={t.id}
                        className={`px-2 py-3 text-center ${
                          !t.completed
                            ? 'text-gray-600'
                            : isUnpaid
                              ? 'text-orange-400'
                              : pts === 0
                                ? 'text-gray-600'
                                : isCounted || allTime
                                  ? 'font-semibold text-white'
                                  : 'text-gray-500 line-through'
                        }`}
                      >
                        {isUnpaid
                          ? '0*'
                          : t.completed
                            ? pts > 0
                              ? pts
                              : '—'
                            : '·'}
                      </td>
                    )
                  })}
                  <td className="px-4 py-3 text-right text-lg font-bold text-casino-gold-light">
                    {row.totalScore}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-gray-400">
                    {row.pointDeficit === 0
                      ? idx === 0
                        ? '—'
                        : '0'
                      : `-${row.pointDeficit}`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function HallOfFame({
  seasonArchives,
  jackpotHistory,
  seasonYear: _seasonYear,
  loading,
}: HallOfFameProps) {
  const archivesWithSnapshot = useMemo(
    () => seasonArchives.filter((a) => a.standingsSnapshot?.rows?.length),
    [seasonArchives],
  )
  const allTimeSupported = archivesWithSnapshot.length > 0
  const latestArchiveId = seasonArchives[0]?.id ?? ''

  const [selectedArchiveId, setSelectedArchiveId] = useState('')
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    if (!selectedArchiveId && latestArchiveId) {
      setSelectedArchiveId(latestArchiveId)
    }
  }, [latestArchiveId, selectedArchiveId])

  const handleSeasonChange = (value: string) => {
    setSwitching(true)
    setSelectedArchiveId(value)
    window.setTimeout(() => setSwitching(false), 220)
  }

  const selectedSnapshot = useMemo(() => {
    if (selectedArchiveId === ALL_TIME_VALUE) {
      return buildAllTimeSnapshot(seasonArchives)
    }
    return (
      seasonArchives.find((a) => a.id === selectedArchiveId)?.standingsSnapshot ??
      null
    )
  }, [seasonArchives, selectedArchiveId])

  /** Top 3 cards: all archived seasons (never filter by active seasonYear). */
  const archivesToShow = useMemo(() => {
    if (selectedArchiveId === ALL_TIME_VALUE || !selectedArchiveId) {
      return seasonArchives
    }
    const selected = seasonArchives.find((a) => a.id === selectedArchiveId)
    return selected ? [selected] : seasonArchives
  }, [seasonArchives, selectedArchiveId])

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-700 bg-casino-card p-8 text-center text-gray-400">
        Načítání síně slávy…
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-white" lang="cs" translate="no">
          Síň slávy
        </h2>
        <p className="text-sm text-gray-400">
          Archiv předchozích sezón a historie jackpotových výher
        </p>
      </div>

      <section className="rounded-xl border border-casino-gold/30 bg-casino-gold/5 p-5">
        <h3
          className="mb-4 font-display text-lg font-semibold text-casino-gold"
          lang="cs"
          translate="no"
        >
          🏅 Top 3 hráči minulých sezón
        </h3>
        {archivesToShow.length === 0 ? (
          <p className="text-sm text-gray-500">
            Zatím nebyly archivovány žádné předchozí sezóny.
          </p>
        ) : (
          <div className="space-y-4">
            {archivesToShow.map((season) => (
              <div
                key={season.id}
                className="rounded-lg border border-gray-700 bg-casino-card p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white" lang="cs" translate="no">
                    {season.seasonLabel}
                  </p>
                  <p className="text-xs text-gray-500">
                    Ukončeno{' '}
                    {new Date(season.endedAt).toLocaleDateString('cs-CZ', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                {season.topPlayers.length === 0 ? (
                  <p className="text-sm text-gray-500">Žádní hráči v archivu.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {season.topPlayers.map((p) => (
                      <div
                        key={p.rank}
                        className="rounded-lg bg-casino-darker/80 px-3 py-2"
                      >
                        <p className="text-xs text-gray-400">
                          {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : '🥉'}{' '}
                          {p.rank}. místo
                        </p>
                        <p className="font-medium text-white">{p.name}</p>
                        <p className="text-sm font-bold text-casino-gold">
                          {p.points} bodů
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-5">
        <h3
          className="mb-4 font-display text-lg font-semibold text-purple-300"
          lang="cs"
          translate="no"
        >
          💎 Historické jackpoty
        </h3>
        {jackpotHistory.length === 0 ? (
          <p className="text-sm text-gray-500">Zatím žádný jackpot nebyl vyhran.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" lang="cs" translate="no">
              <thead>
                <tr className="border-b border-gray-700 text-left text-xs uppercase tracking-wider text-gray-400">
                  <th className="sticky left-0 z-20 border-r border-slate-700/50 bg-casino-card px-3 py-2 shadow-[2px_0_6px_rgba(0,0,0,0.35)]">
                    Hráč
                  </th>
                  <th className="px-3 py-2">Turnaj</th>
                  <th className="px-3 py-2">Kombinace</th>
                  <th className="px-3 py-2 text-right">Částka</th>
                  <th className="px-3 py-2">Datum</th>
                </tr>
              </thead>
              <tbody>
                {[...jackpotHistory]
                  .sort(
                    (a, b) =>
                      new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime(),
                  )
                  .map((entry) => (
                    <tr key={entry.id} className="border-b border-gray-800">
                      <td className="sticky left-0 z-10 border-r border-slate-700/50 bg-casino-card px-3 py-3 font-medium text-white shadow-[2px_0_6px_rgba(0,0,0,0.35)]">
                        {entry.playerName}
                      </td>
                      <td className="px-3 py-3 text-gray-300">
                        #{entry.seasonSlot} · {entry.tournamentMonth}
                      </td>
                      <td className="px-3 py-3 text-purple-200">
                        {entry.hand === 'postupka'
                          ? 'Postupka v barvě'
                          : 'Poker (kare)'}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-purple-300">
                        {entry.amount.toLocaleString('cs-CZ')} Kč
                      </td>
                      <td className="px-3 py-3 text-gray-400">
                        {new Date(entry.wonAt).toLocaleDateString('cs-CZ')}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-casino-gold/20 bg-casino-card/40 p-5">
        <h3
          className="mb-1 font-display text-lg font-semibold text-casino-gold"
          lang="cs"
          translate="no"
        >
          📊 Archivované celkové pořadí
        </h3>
        <p className="mb-4 text-xs text-gray-400">
          Kompletní tabulka bodů z ukončených sezón
        </p>

        {seasonArchives.length === 0 ? (
          <p className="rounded-lg border border-gray-700 bg-casino-card px-4 py-8 text-center text-sm text-gray-500">
            Zatím nebyly archivovány žádné předchozí sezóny.
          </p>
        ) : (
          <>
            <div className="mb-4">
              <label
                htmlFor="archived-season-select"
                className="mb-1 block text-xs text-gray-400"
              >
                Vybrat sezónu
              </label>
              <select
                id="archived-season-select"
                value={selectedArchiveId}
                onChange={(e) => handleSeasonChange(e.target.value)}
                className="w-full max-w-sm rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
                lang="cs"
                translate="no"
              >
                {seasonArchives.map((archive) => (
                  <option key={archive.id} value={archive.id}>
                    {archive.seasonLabel}
                    {!archive.standingsSnapshot?.rows?.length
                      ? ' (pouze Top 3)'
                      : ''}
                  </option>
                ))}
                {allTimeSupported && (
                  <option value={ALL_TIME_VALUE}>Celkový přehled (All-Time)</option>
                )}
              </select>
            </div>

            {switching ? (
              <div className="rounded-lg border border-gray-700 bg-casino-card px-4 py-10 text-center text-sm text-gray-400">
                Načítám pořadí…
              </div>
            ) : selectedSnapshot ? (
              <ArchivedStandingsTable
                snapshot={selectedSnapshot}
                allTime={selectedArchiveId === ALL_TIME_VALUE}
              />
            ) : (
              <p className="rounded-lg border border-gray-700 bg-casino-card px-4 py-8 text-center text-sm text-gray-500">
                Pro tuto sezónu je v archivu pouze Top 3. Kompletní tabulka se uloží
                při příštím ukončení sezóny.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
