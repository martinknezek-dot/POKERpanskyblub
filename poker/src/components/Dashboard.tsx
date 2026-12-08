import { useEffect, useState } from 'react'
import type {
  CompletedTournament,
  FinalPokerDetails,
  Player,
  Tournament,
  VoteOption,
  VotingState,
} from '../types'
import { MAX_PLAYERS, CZECH_MONTH_SHORT, CZECH_MONTHS } from '../types'
import { calculateStandings, COUNTED_TOURNAMENTS } from '../utils/scoring'
import { computeVoteScore, getTournamentPlayers } from '../services/pokerApi'
import { getLastCompletedTournament } from '../utils/tournament'
import { isVotingRoundActive } from '../utils/votingAuth'
import LastTournamentWinners from './LastTournamentWinners'

interface DashboardProps {
  players: Player[]
  tournaments: Tournament[]
  tournamentHistory: CompletedTournament[]
  currentTournamentNumber: number
  isAdmin: boolean
  votes: VoteOption[]
  votingState: VotingState
  finalDetails: FinalPokerDetails
  onEditPoints?: (
    tournamentId: number,
    playerId: string,
    points: number,
  ) => void
}

export default function Dashboard({
  players,
  tournaments,
  tournamentHistory,
  currentTournamentNumber,
  isAdmin,
  votes,
  votingState,
  finalDetails,
  onEditPoints,
}: DashboardProps) {
  const tournamentPlayers = getTournamentPlayers(players)
  const standings = calculateStandings(tournamentPlayers, tournaments)
  const lastTournament = getLastCompletedTournament(tournamentHistory)
  const editableTournamentId = lastTournament?.seasonSlot ?? null

  return (
    <div className="space-y-6">
      <NextPokerCard
        finalDetails={finalDetails}
        votingState={votingState}
        votes={votes}
      />

      <LastTournamentWinners
        lastTournament={lastTournament}
        players={tournamentPlayers}
      />

      {players.length > MAX_PLAYERS && (
        <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-sm text-orange-300">
          ⚠ V databázi je {players.length} hráčů — do turnaje se počítá jen prvních{' '}
          {MAX_PLAYERS} dle pořadí.
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-casino-gold/20 bg-casino-card">
        <div className="border-b border-gray-700 px-4 py-3">
          <h2
            className="font-display text-lg font-semibold text-casino-gold"
            lang="cs"
            translate="no"
          >
            Celkové pořadí
          </h2>
          <p className="text-xs text-gray-400">
            Double turnaje označeny ★ · Živé body z turnaje #{currentTournamentNumber}{' '}
            se aktualizují průběžně
          </p>
        </div>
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
                {tournaments.map((t) => {
                  const monthIdx = CZECH_MONTHS.indexOf(t.month)
                  const shortLabel =
                    monthIdx >= 0
                      ? CZECH_MONTH_SHORT[monthIdx]
                      : t.month.slice(0, 3)
                  return (
                  <th key={t.id} className="px-2 py-3 text-center">
                    <span
                      className={
                        t.isDouble
                          ? 'text-casino-gold'
                          : t.id === currentTournamentNumber && !t.completed
                            ? 'text-green-400'
                            : ''
                      }
                    >
                      {shortLabel}
                      {t.isDouble && ' ★'}
                      {t.id === currentTournamentNumber && !t.completed && ' ●'}
                    </span>
                  </th>
                  )
                })}
                <th className="px-4 py-3 text-right">Celkem</th>
                <th className="px-4 py-3 text-right">Ztráta</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((row, idx) => {
                const stickyBg =
                  idx < 3 ? 'bg-[#1c2430]' : 'bg-casino-card'
                return (
                <tr
                  key={row.player.id}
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
                    {row.player.name}
                  </td>
                  {tournaments.map((t, tIdx) => {
                    const pts = row.tournamentPoints[tIdx]
                    const isCounted = row.countedIndices.has(tIdx) && pts > 0
                    const isLive =
                      t.id === currentTournamentNumber && !t.completed
                    const result = t.results.find((r) => r.playerId === row.player.id)
                    const isUnpaid = result?.unpaidEntry

                    // Only the latest completed tournament may be edited
                    if (
                      isAdmin &&
                      onEditPoints &&
                      t.completed &&
                      t.id === editableTournamentId
                    ) {
                      return (
                        <td key={t.id} className="px-1 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            value={pts || ''}
                            placeholder="—"
                            onChange={(e) =>
                              onEditPoints(
                                t.id,
                                row.player.id,
                                parseInt(e.target.value) || 0,
                              )
                            }
                            className="w-12 rounded border border-gray-600 bg-casino-darker px-1 py-0.5 text-center text-xs text-white"
                          />
                        </td>
                      )
                    }

                    return (
                      <td
                        key={t.id}
                        className={`px-2 py-3 text-center ${
                          !t.completed && !isLive
                            ? 'text-gray-600'
                            : isUnpaid
                              ? 'text-orange-400'
                              : pts === 0 && (t.completed || isLive)
                                ? 'text-gray-600'
                                : isCounted
                                  ? 'font-semibold text-white'
                                  : 'text-gray-500 line-through'
                        } ${isLive && pts > 0 ? 'font-semibold text-green-400' : ''}`}
                      >
                        {isUnpaid
                          ? '0*'
                          : t.completed || (isLive && result)
                            ? pts > 0
                              ? pts
                              : isLive && result
                                ? '0'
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

      <div className="rounded-xl border border-gray-700 bg-casino-card/50 p-4">
        <h3 className="mb-2 text-sm font-semibold text-gray-300">
          Pravidla bodování
        </h3>
        <ul className="grid gap-1 text-xs text-gray-400 sm:grid-cols-2">
          <li>• 1. místo = 10 bodů, 2. = 9 bodů … 10. = 1 bod</li>
          <li>• Nezaplacený vstup (DF) = 0 bodů při vyřazení, bez re-buy a jackpotu</li>
          <li>• Double turnaj (★) zdvojnásobuje body dle vyhlášení</li>
          <li>
            • Do celkového součtu se počítá jen {COUNTED_TOURNAMENTS} nejlepších
            výsledků
          </li>
          <li className="text-gray-500 line-through sm:col-span-2">
            Nezapočítané výsledky jsou přeškrtnuté · 0* = nezaplacený vstup
          </li>
        </ul>
      </div>
    </div>
  )
}

/** Live-computed voting winners (highest score per category), used only to
 * detect if the admin's saved final details diverge from what players voted for. */
function computeVotingWinnerLabels(votes: VoteOption[]): {
  date: string | null
  place: string | null
} {
  const dateVotes = votes.filter((v) => v.voteType === 'date')
  const placeVotes = votes.filter((v) => v.voteType === 'place')
  const bestDate = [...dateVotes].sort(
    (a, b) => computeVoteScore(b.playerVotes) - computeVoteScore(a.playerVotes),
  )[0]
  const bestPlace = [...placeVotes].sort(
    (a, b) => computeVoteScore(b.playerVotes) - computeVoteScore(a.playerVotes),
  )[0]
  return { date: bestDate?.label ?? null, place: bestPlace?.label ?? null }
}

const mapyApiKey = import.meta.env.VITE_MAPY_CZ_API_KEY || ''

function buildMapyUrl(address: string): string {
  return `https://mapy.cz/zakladni?q=${encodeURIComponent(address)}`
}

/** Official static-map URL (REST API). Do NOT use frame.mapy.cz iframes —
 * framing mapy.com triggers cross-origin SecurityErrors and fails to load. */
function buildStaticMapUrl(lon: number, lat: number): string {
  const params = new URLSearchParams({
    lon: String(lon),
    lat: String(lat),
    zoom: '16',
    width: '320',
    height: '160',
    scale: '2',
    mapset: 'basic',
    lang: 'cs',
    markers: `color:red;size:normal;${lon},${lat}`,
    apikey: mapyApiKey,
  })
  return `https://api.mapy.com/v1/static/map?${params.toString()}`
}

function MapyMiniMap({ address }: { address: string }) {
  const [mapSrc, setMapSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!address.trim() || !mapyApiKey) {
      setFailed(true)
      setMapSrc(null)
      return
    }

    let cancelled = false
    setFailed(false)
    setMapSrc(null)

    const load = async () => {
      try {
        const geoUrl =
          `https://api.mapy.com/v1/geocode?` +
          new URLSearchParams({
            query: address,
            lang: 'cs',
            limit: '1',
            apikey: mapyApiKey,
          }).toString()

        const res = await fetch(geoUrl)
        if (!res.ok) throw new Error(`geocode ${res.status}`)
        const data = (await res.json()) as {
          items?: { position?: { lon: number; lat: number } }[]
        }
        const pos = data.items?.[0]?.position
        if (!pos) throw new Error('no geocode result')
        if (!cancelled) setMapSrc(buildStaticMapUrl(pos.lon, pos.lat))
      } catch {
        if (!cancelled) {
          setFailed(true)
          setMapSrc(null)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [address])

  const mapLink = buildMapyUrl(address)

  if (failed) {
    return (
      <a
        href={mapLink}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-[160px] w-full items-center justify-center rounded-lg border border-gray-700 bg-casino-darker text-center text-sm text-casino-gold hover:underline md:w-[320px]"
      >
        Otevřít v Mapy.cz →
      </a>
    )
  }

  if (!mapSrc) {
    return (
      <div className="flex h-[160px] w-full items-center justify-center rounded-lg border border-gray-700 bg-casino-darker text-sm text-gray-500 md:w-[320px]">
        Načítám mapu…
      </div>
    )
  }

  return (
    <a
      href={mapLink}
      target="_blank"
      rel="noopener noreferrer"
      className="relative block h-[160px] w-full overflow-hidden rounded-lg border border-gray-700 md:w-[320px]"
      title="Otevřít v Mapy.cz"
    >
      <img
        src={mapSrc}
        alt={`Mapa: ${address}`}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <img
        src="https://api.mapy.cz/img/api/logo-small.svg"
        alt="Mapy.com"
        className="pointer-events-none absolute bottom-1.5 left-1.5 h-4 opacity-90"
      />
    </a>
  )
}

function NextPokerCard({
  finalDetails,
  votingState,
  votes,
}: {
  finalDetails: FinalPokerDetails
  votingState: VotingState
  votes: VoteOption[]
}) {
  const hasFinalInfo = Boolean(finalDetails.date || finalDetails.placeName)
  const votingOpen = isVotingRoundActive(votingState, votes)

  if (!hasFinalInfo && votingOpen) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-casino-gold/25 bg-casino-card/60 p-5 shadow-lg shadow-black/20 backdrop-blur">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-casino-gold/10 blur-3xl" />
        <p className="relative text-sm text-gray-300">
          🗳️ Aktuálně probíhá hlasování o termínu a místě příštího pokeru. Hlasujte
          v záložce <span className="font-semibold text-casino-gold">Hlasování</span>!
        </p>
      </div>
    )
  }

  if (!hasFinalInfo) {
    return null
  }

  const winners = computeVotingWinnerLabels(votes)
  const dateMismatch =
    winners.date !== null && finalDetails.date !== null && finalDetails.date !== winners.date
  const placeMismatch =
    winners.place !== null &&
    finalDetails.placeName !== null &&
    finalDetails.placeName !== winners.place
  const hasMismatch = dateMismatch || placeMismatch

  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-6 shadow-lg backdrop-blur ${
        hasMismatch
          ? 'animate-alert-pulse border-2 bg-gradient-to-br from-casino-card via-casino-card to-casino-darker'
          : 'border border-casino-gold/40 bg-gradient-to-br from-casino-card via-casino-card to-casino-darker shadow-casino-gold/10'
      }`}
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-casino-gold/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-casino-gold/5 blur-3xl" />
      <div className="relative">
        {hasMismatch && (
          <div className="mb-4 animate-pulse rounded-lg border border-red-500/60 bg-red-500/10 px-4 py-2 text-center">
            <p className="text-sm font-bold tracking-wide text-red-400">
              🚨 !POZOR ZMĚNA! 🚨
            </p>
            <p className="mt-0.5 text-xs text-orange-300">
              Plán byl administrativně změněn oproti výsledkům hlasování.
            </p>
          </div>
        )}

        <div className="flex flex-col items-stretch justify-between gap-6 md:flex-row">
          <div className="md:w-[65%]">
            <p className="text-xs font-medium uppercase tracking-wider text-casino-gold/80">
              🃏 Příští poker
            </p>
            <h2 className="mt-1 font-display text-xl font-bold leading-snug text-white sm:text-2xl">
              Příští poker se bude konat
              {finalDetails.date && (
                <>
                  {' '}v <span className="text-casino-gold">{finalDetails.date}</span>
                </>
              )}
              {finalDetails.placeName && (
                <>
                  {' '}v{' '}
                  <span className="text-casino-gold">{finalDetails.placeName}</span>
                </>
              )}
            </h2>

            {(finalDetails.placeAddress ||
              finalDetails.placePhone ||
              finalDetails.placeUrl) && (
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-300">
                {finalDetails.placeAddress && (
                  <p className="flex items-center gap-1.5">
                    📍{' '}
                    <a
                      href={buildMapyUrl(finalDetails.placeAddress)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-200 hover:text-casino-gold hover:underline"
                      title="Otevřít v Mapy.cz"
                    >
                      {finalDetails.placeAddress}
                    </a>
                  </p>
                )}
                {finalDetails.placePhone && (
                  <p className="flex items-center gap-1.5">📞 {finalDetails.placePhone}</p>
                )}
                {finalDetails.placeUrl && (
                  <a
                    href={finalDetails.placeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 font-medium text-casino-gold hover:underline"
                  >
                    🔗 Web restaurace
                  </a>
                )}
              </div>
            )}
          </div>

          {finalDetails.placeAddress && (
            <MapyMiniMap address={finalDetails.placeAddress} />
          )}
        </div>
      </div>
    </div>
  )
}
