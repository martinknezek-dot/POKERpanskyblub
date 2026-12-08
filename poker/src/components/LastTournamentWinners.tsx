import type { CompletedTournament, LivePlayerState, Player, PrizePayout } from '../types'
import { calculatePrizePool } from '../utils/finance'

interface LastTournamentWinnersProps {
  lastTournament: CompletedTournament | undefined
  players: Player[]
}

const PLACE_LABELS: Record<1 | 2 | 3, string> = {
  1: '🥇 1. místo',
  2: '🥈 2. místo',
  3: '🥉 3. místo',
}

function resolvePayouts(tournament: CompletedTournament): PrizePayout[] {
  if (Array.isArray(tournament.prizePayouts) && tournament.prizePayouts.length > 0) {
    return [...tournament.prizePayouts].sort((a, b) => a.place - b.place)
  }

  const snapshot: LivePlayerState[] = Array.isArray(tournament.livePlayersSnapshot)
    ? tournament.livePlayersSnapshot
    : []

  if (snapshot.length === 0) return []

  const prizes = calculatePrizePool(snapshot, tournament.isDouble)
  const payouts: PrizePayout[] = []
  const first = snapshot.find((p) => p.placement === 1)
  const second = snapshot.find((p) => p.placement === 2)
  const third = snapshot.find((p) => p.placement === 3)

  if (first && prizes.first > 0) {
    payouts.push({ place: 1, playerId: first.playerId, amount: prizes.first })
  }
  if (second && prizes.second > 0) {
    payouts.push({ place: 2, playerId: second.playerId, amount: prizes.second })
  }
  if (third && prizes.third > 0) {
    payouts.push({ place: 3, playerId: third.playerId, amount: prizes.third })
  }

  return payouts
}

export default function LastTournamentWinners({
  lastTournament,
  players,
}: LastTournamentWinnersProps) {
  const playerMap = Object.fromEntries(players.map((p) => [p.id, p]))

  if (!lastTournament) {
    return (
      <div className="rounded-xl border border-gray-700 bg-casino-card/50 p-4">
        <h3 className="mb-2 font-display text-lg font-semibold text-gray-300">
          Výherci posledního turnaje
        </h3>
        <p className="text-sm text-gray-500">Zatím žádný dokončený turnaj.</p>
      </div>
    )
  }

  const payouts = resolvePayouts(lastTournament)
  const jackpotWinners = Array.isArray(lastTournament.jackpotWinners)
    ? lastTournament.jackpotWinners
    : []

  return (
    <div className="rounded-xl border-2 border-casino-gold/40 bg-casino-gold/5 p-5 shadow-lg shadow-casino-gold/5">
      <h3 className="mb-1 font-display text-lg font-semibold text-casino-gold">
        Výherci posledního turnaje
      </h3>
      <p className="mb-4 text-xs text-gray-400">
        Turnaj #{lastTournament.seasonSlot} · {lastTournament.month}
        {lastTournament.isDouble && ' ★ Double'} · Vyplatit na začátku další session
      </p>

      {payouts.length === 0 ? (
        <p className="text-sm text-gray-500">Žádné výherní pozice nezaznamenány.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {payouts.map((p) => (
            <div
              key={p.place}
              className="rounded-lg border border-gray-700 bg-casino-card p-3"
            >
              <p className="text-xs text-gray-400">{PLACE_LABELS[p.place]}</p>
              <p className="font-medium text-white">
                {playerMap[p.playerId]?.name ?? 'Neznámý hráč'}
              </p>
              <p className="text-xl font-bold text-casino-gold-light">
                {p.amount.toLocaleString('cs-CZ')} Kč
              </p>
            </div>
          ))}
        </div>
      )}

      {jackpotWinners.length > 0 ? (
        <div className="mt-4 border-t border-gray-700 pt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-purple-300">
            Jackpot — kdo vyhrál a čím
          </p>
          <ul className="space-y-2 text-sm">
            {jackpotWinners.map((w, i) => (
              <li
                key={i}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-purple-500/10 px-3 py-2"
              >
                <span className="text-white">
                  {playerMap[w.playerId]?.name ?? 'Neznámý hráč'}
                </span>
                <span className="text-purple-200">
                  {w.hand === 'postupka' ? 'Postupka v barvě' : 'Poker (kare)'}
                </span>
                <span className="font-semibold text-purple-300">
                  {w.amount.toLocaleString('cs-CZ')} Kč
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 border-t border-gray-700 pt-3 text-xs text-gray-500">
          Jackpot v tomto turnaji nebyl vyhran.
        </p>
      )}
    </div>
  )
}
