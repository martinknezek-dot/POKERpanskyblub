import { useState } from 'react'
import type {
  FinalPokerDetails,
  Player,
  SavedPlace,
  VoteOption,
  VoteWeight,
  VotingState,
} from '../types'
import { computeVoteScore } from '../services/pokerApi'
import SavePlaceModal, { type SavePlaceFormValues } from './SavePlaceModal'
import SuggestRestaurantModal from './SuggestRestaurantModal'

interface VotingSystemProps {
  players: Player[]
  dateVotes: VoteOption[]
  placeVotes: VoteOption[]
  savedPlaces: SavedPlace[]
  votingState: VotingState
  finalDetails: FinalPokerDetails
  voterPlayerId: string | null
  voterName: string | null
  canCastVote: boolean
  canSuggestPlace: boolean
  isAdmin: boolean
  showVoterPicker?: boolean
  onVoterChange?: (playerId: string) => void
  onCastVote: (voteId: string, weight: VoteWeight) => void
  onAddDateOption: (label: string, sortDate: string) => void
  onAddPlaceOption: (name: string, url?: string) => Promise<void>
  onSuggestPlace: (name: string, url?: string) => Promise<void>
  onSavePlace: (values: SavePlaceFormValues) => Promise<void>
  onDeleteOption: (voteId: string) => Promise<void>
  onCloseVoting: () => void
  onResetVotes: () => void
  onSaveFinalDetails: (details: FinalPokerDetails) => Promise<void>
  onLogoutPlayer?: () => void
}

function confirmDeleteOption(label: string): boolean {
  return window.confirm(
    `Opravdu chcete smazat "${label}"? Všechny odevzdané hlasy pro tuto možnost budou smazány.`,
  )
}

const WEIGHT_LABELS: Record<VoteWeight, string> = {
  yes: 'Ano (2 b.)',
  maybe: 'Možná (1 b.)',
  no: 'Ne (0 b.)',
}

export default function VotingSystem({
  players,
  dateVotes,
  placeVotes,
  savedPlaces,
  votingState,
  finalDetails,
  voterPlayerId,
  voterName,
  canCastVote,
  canSuggestPlace,
  isAdmin,
  showVoterPicker = false,
  onVoterChange,
  onCastVote,
  onAddDateOption,
  onAddPlaceOption,
  onSuggestPlace,
  onSavePlace,
  onDeleteOption,
  onCloseVoting,
  onResetVotes,
  onSaveFinalDetails,
  onLogoutPlayer,
}: VotingSystemProps) {
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [savePlaceOption, setSavePlaceOption] = useState<VoteOption | null>(null)

  const tournamentPlayers = [...players]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 10)

  const voterHeader = (
    <div className="mt-3 text-sm">
      {showVoterPicker && onVoterChange ? (
        <div>
          <label className="mb-1 block text-xs text-gray-400">Hlasuji jako</label>
          <select
            value={voterPlayerId ?? ''}
            onChange={(e) => onVoterChange(e.target.value)}
            className="rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white"
          >
            {tournamentPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-amber-400/90">
            Admin režim — hlasujete jménem vybraného hráče.
          </p>
        </div>
      ) : voterName ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white">
          <p>
            Hlasujete jako{' '}
            <span className="font-semibold text-casino-gold">{voterName}</span>
          </p>
          {onLogoutPlayer && (
            <button
              type="button"
              onClick={onLogoutPlayer}
              className="text-sm text-gray-400 underline-offset-2 hover:text-white hover:underline"
            >
              Odhlásit / jiný profil
            </button>
          )}
        </div>
      ) : (
        <p className="text-gray-400">
          Prohlížíte hlasování v režimu pouze pro čtení. Pro hlasování použijte
          osobní odkaz od administrátora.
        </p>
      )}
    </div>
  )

  // Non-admins lose the ability to vote/suggest once voting is closed — show
  // a minimal read-only summary. Admins keep full editing access below,
  // all the way until the round is reset.
  if (votingState.closed && !isAdmin) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Hlasování</h2>
          <p className="text-sm text-casino-gold">
            Hlasování je uzavřeno. Finální detaily najdete na Přehledu.
          </p>
        </div>

        {placeVotes.length > 0 && (
          <PlaceOptionsList
            title="Restaurace / místa v tomto kole"
            votes={placeVotes}
            players={tournamentPlayers}
            voterPlayerId={null}
            canCastVote={false}
            isAdmin={false}
            showVotingControls={false}
            onCastVote={onCastVote}
            onSavePlace={() => {}}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-10">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Hlasování</h2>
        <p className="text-sm text-gray-400">
          Termíny: hlasujte na všechny možnosti (Ano / Možná / Ne). Místa: stačí
          vybrat alespoň jednu restauraci.
        </p>
        <p className="mt-2 text-sm italic text-gray-500">
          Volba možná = nemůžu, ale jsem schopný si to zařídit
        </p>
        {votingState.closed && (
          <p className="mt-2 text-sm font-medium text-casino-gold">
            Hlasování je uzavřeno pro hráče — jako admin můžete stále upravovat
            možnosti a hlasy.
          </p>
        )}
        {voterHeader}
        {isAdmin && (
          <div className="mt-4 flex flex-wrap gap-3">
            {!votingState.closed && (
              <button
                type="button"
                onClick={onCloseVoting}
                className="rounded-lg bg-casino-gold px-4 py-2 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light"
              >
                Uzavřít hlasování
              </button>
            )}
            <button
              type="button"
              onClick={onResetVotes}
              className="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700/30"
            >
              Resetovat hlasování
            </button>
          </div>
        )}
      </div>

      {votingState.closed && isAdmin && (
        <FinalDetailsForm
          dateVotes={dateVotes}
          placeVotes={placeVotes}
          votingState={votingState}
          savedPlaces={savedPlaces}
          finalDetails={finalDetails}
          onSaveFinalDetails={onSaveFinalDetails}
        />
      )}

      <DateVoteSection
        votes={dateVotes}
        players={tournamentPlayers}
        voterPlayerId={voterPlayerId}
        canCastVote={canCastVote}
        isAdmin={isAdmin}
        onCastVote={onCastVote}
        onAddDateOption={onAddDateOption}
        onDeleteOption={onDeleteOption}
      />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-casino-gold">
            🍽️ Hlasování o místě
          </h3>
          {canSuggestPlace && (
            <button
              type="button"
              onClick={() => setSuggestOpen(true)}
              className="rounded-lg border border-casino-gold/40 bg-casino-gold/10 px-4 py-2 text-sm text-casino-gold hover:bg-casino-gold/20"
            >
              + Navrhnout restauraci
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500">
          Pro splnění hlasovací povinnosti stačí hlasovat pro alespoň jednu restauraci.
        </p>

        {isAdmin ? (
          <AddPlaceForm savedPlaces={savedPlaces} onAddPlaceOption={onAddPlaceOption} />
        ) : (
          <p className="rounded-xl border border-gray-700 bg-casino-card p-4 text-xs text-gray-500">
            Nová místa může přidat pouze administrátor (nebo hráč pomocí návrhu restaurace výše).
          </p>
        )}

        <PlaceOptionsList
          votes={placeVotes}
          players={tournamentPlayers}
          voterPlayerId={voterPlayerId}
          canCastVote={canCastVote}
          isAdmin={isAdmin}
          showVotingControls
          onCastVote={onCastVote}
          onSavePlace={(option) => setSavePlaceOption(option)}
          onDeleteOption={onDeleteOption}
        />
      </section>

      <SuggestRestaurantModal
        isOpen={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        onSubmit={onSuggestPlace}
      />

      <SavePlaceModal
        isOpen={savePlaceOption !== null}
        initialValues={{
          name: savePlaceOption?.label ?? '',
          url: savePlaceOption?.url,
        }}
        onClose={() => setSavePlaceOption(null)}
        onSubmit={onSavePlace}
      />
    </div>
  )
}

function sortDateVotes(votes: VoteOption[]): VoteOption[] {
  return [...votes].sort((a, b) => {
    const da = a.sortDate ?? a.label
    const db = b.sortDate ?? b.label
    return da.localeCompare(db)
  })
}

function DateVoteSection({
  votes,
  players,
  voterPlayerId,
  canCastVote,
  isAdmin,
  onCastVote,
  onAddDateOption,
  onDeleteOption,
}: {
  votes: VoteOption[]
  players: Player[]
  voterPlayerId: string | null
  canCastVote: boolean
  isAdmin: boolean
  onCastVote: (voteId: string, weight: VoteWeight) => void
  onAddDateOption: (label: string, sortDate: string) => void
  onDeleteOption: (voteId: string) => Promise<void>
}) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const value = (form.elements.namedItem('option') as HTMLInputElement).value
    if (!value.trim()) return
    const d = new Date(value + 'T12:00:00')
    const days = [
      'Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota',
    ]
    const label = `${days[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`
    onAddDateOption(label, value)
    form.reset()
  }

  return (
    <section className="space-y-4">
      <h3 className="font-display text-lg font-semibold text-casino-gold">
        📅 Hlasování o termínu
      </h3>

      {isAdmin ? (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-700 bg-casino-card p-4"
        >
          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-400">Nový termín</label>
            <input
              name="option"
              type="date"
              required
              className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:grayscale"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-casino-gold px-4 py-2 font-semibold text-casino-darker hover:bg-casino-gold-light"
          >
            Přidat
          </button>
        </form>
      ) : (
        <p className="rounded-xl border border-gray-700 bg-casino-card p-4 text-xs text-gray-500">
          Nové termíny může přidat pouze administrátor.
        </p>
      )}

      <VoteOptionsList
        votes={sortDateVotes(votes)}
        players={players}
        voterPlayerId={voterPlayerId}
        canCastVote={canCastVote}
        placeMode={false}
        isAdmin={isAdmin}
        onCastVote={onCastVote}
        onDeleteOption={onDeleteOption}
      />
    </section>
  )
}

function AddPlaceForm({
  savedPlaces,
  onAddPlaceOption,
}: {
  savedPlaces: SavedPlace[]
  onAddPlaceOption: (name: string, url?: string) => Promise<void>
}) {
  const [manualName, setManualName] = useState('')
  const [manualUrl, setManualUrl] = useState('')
  const [selectedSavedPlaceId, setSelectedSavedPlaceId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const showFeedback = (message: string) => {
    setFeedback(message)
    window.setTimeout(() => setFeedback(null), 2500)
  }

  const handleAddManual = async () => {
    if (!manualName.trim() || submitting) return
    setSubmitting(true)
    try {
      await onAddPlaceOption(manualName.trim(), manualUrl.trim() || undefined)
      setManualName('')
      setManualUrl('')
      showFeedback('Místo přidáno do hlasování')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddSaved = async () => {
    const place = savedPlaces.find((p) => p.id === selectedSavedPlaceId)
    if (!place || submitting) return
    setSubmitting(true)
    try {
      await onAddPlaceOption(place.name, place.url)
      setSelectedSavedPlaceId('')
      showFeedback(`„${place.name}“ přidáno do hlasování`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-xl border border-gray-700 bg-casino-card p-4">
      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-400">
        Přidat místo do hlasování
      </p>

      {feedback && <p className="mb-3 text-sm text-green-400">{feedback}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-400">Název</label>
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Název restaurace *"
              className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-400">Odkaz</label>
            <input
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="Odkaz na web (volitelné)"
              className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="button"
            disabled={!manualName.trim() || submitting}
            onClick={() => void handleAddManual()}
            className="rounded-lg bg-casino-gold px-4 py-2 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light disabled:cursor-not-allowed disabled:opacity-40"
          >
            Přidat
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-gray-400">Z uloženého adresáře</label>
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
          </div>
          <button
            type="button"
            disabled={!selectedSavedPlaceId || submitting}
            onClick={() => void handleAddSaved()}
            className="rounded-lg border border-casino-gold/40 px-4 py-2 text-sm text-casino-gold hover:bg-casino-gold/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Přidat
          </button>
        </div>
      </div>
      {savedPlaces.length === 0 && (
        <p className="mt-2 text-xs text-gray-500">
          Adresář je prázdný. Uložte místa z karty Hlasování pomocí „Uložit místo“.
        </p>
      )}
    </div>
  )
}

/** Finds a saved place matching a winning vote option's label (case-insensitive). */
function matchSavedPlace(
  label: string | undefined,
  savedPlaces: SavedPlace[],
): SavedPlace | undefined {
  if (!label) return undefined
  const needle = label.trim().toLowerCase()
  return savedPlaces.find((p) => p.name.trim().toLowerCase() === needle)
}

function FinalDetailsForm({
  dateVotes,
  placeVotes,
  votingState,
  savedPlaces,
  finalDetails,
  onSaveFinalDetails,
}: {
  dateVotes: VoteOption[]
  placeVotes: VoteOption[]
  votingState: VotingState
  savedPlaces: SavedPlace[]
  finalDetails: FinalPokerDetails
  onSaveFinalDetails: (details: FinalPokerDetails) => Promise<void>
}) {
  const winningDate = dateVotes.find((v) => v.id === votingState.winningDateId)
  const winningPlace = placeVotes.find((v) => v.id === votingState.winningLocationId)
  const matchedSaved = matchSavedPlace(winningPlace?.label, savedPlaces)

  const [date, setDate] = useState(finalDetails.date ?? winningDate?.label ?? '')
  const [placeName, setPlaceName] = useState(
    finalDetails.placeName ?? winningPlace?.label ?? '',
  )
  const [placeUrl, setPlaceUrl] = useState(
    finalDetails.placeUrl ?? winningPlace?.url ?? matchedSaved?.url ?? '',
  )
  const [placePhone, setPlacePhone] = useState(
    finalDetails.placePhone ?? matchedSaved?.phone ?? '',
  )
  const [placeAddress, setPlaceAddress] = useState(
    finalDetails.placeAddress ?? matchedSaved?.address ?? '',
  )
  const [selectedSavedPlaceId, setSelectedSavedPlaceId] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const alreadySaved = Boolean(finalDetails.date || finalDetails.placeName)

  const handleSelectSavedPlace = (placeId: string) => {
    setSelectedSavedPlaceId(placeId)
    const place = savedPlaces.find((p) => p.id === placeId)
    if (!place) return
    setPlaceName(place.name)
    setPlaceUrl(place.url ?? '')
    setPlacePhone(place.phone ?? '')
    setPlaceAddress(place.address ?? '')
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSaveFinalDetails({
        date: date.trim() || null,
        placeName: placeName.trim() || null,
        placeUrl: placeUrl.trim() || null,
        placePhone: placePhone.trim() || null,
        placeAddress: placeAddress.trim() || null,
      })
      setFeedback('Finální info uloženo')
      window.setTimeout(() => setFeedback(null), 2500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-casino-gold/40 bg-casino-gold/5 p-4">
      <h3 className="font-semibold text-casino-gold">📌 Zadat finální detaily</h3>
      <p className="mt-1 text-xs text-gray-400">
        Předvyplněno dle vítězů hlasování. Můžete kdykoliv upravit — hráči uvidí
        tyto detaily na Přehledu.
      </p>

      {feedback && <p className="mt-3 text-sm text-green-400">{feedback}</p>}

      <div className="mt-4">
        <label className="mb-1 block text-xs text-gray-400">
          Vybrat z uložených míst
        </label>
        <select
          value={selectedSavedPlaceId}
          onChange={(e) => handleSelectSavedPlace(e.target.value)}
          className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white sm:max-w-sm"
        >
          <option value="">— Vyberte uložené místo —</option>
          {savedPlaces.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
              {place.address ? ` · ${place.address}` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-gray-400">Termín</label>
          <input
            type="text"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            placeholder="např. Pátek 15.8."
            className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Název místa</label>
          <input
            type="text"
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            placeholder="Název restaurace"
            className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Odkaz</label>
          <input
            type="url"
            value={placeUrl}
            onChange={(e) => setPlaceUrl(e.target.value)}
            placeholder="Odkaz na web / mapu"
            className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-400">Telefon</label>
          <input
            type="text"
            value={placePhone}
            onChange={(e) => setPlacePhone(e.target.value)}
            placeholder="Telefonní číslo"
            className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs text-gray-400">Adresa</label>
          <input
            type="text"
            value={placeAddress}
            onChange={(e) => setPlaceAddress(e.target.value)}
            placeholder="Adresa restaurace"
            className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-sm text-white"
          />
        </div>
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSave()}
        className="mt-4 rounded-lg bg-casino-gold px-4 py-2 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? 'Ukládám…' : alreadySaved ? 'Změnit finální info' : 'Uložit finální info'}
      </button>
    </section>
  )
}

function PlaceOptionsList({
  title,
  votes,
  players,
  voterPlayerId,
  canCastVote,
  isAdmin,
  showVotingControls,
  onCastVote,
  onSavePlace,
  onDeleteOption,
}: {
  title?: string
  votes: VoteOption[]
  players: Player[]
  voterPlayerId: string | null
  canCastVote: boolean
  isAdmin: boolean
  showVotingControls: boolean
  onCastVote: (voteId: string, weight: VoteWeight) => void
  onSavePlace: (option: VoteOption) => void
  onDeleteOption?: (voteId: string) => Promise<void>
}) {
  const sorted = [...votes].sort(
    (a, b) => computeVoteScore(b.playerVotes) - computeVoteScore(a.playerVotes),
  )

  return (
    <div className="space-y-4">
      {title && <h4 className="text-sm font-medium text-gray-300">{title}</h4>}
      {sorted.length === 0 ? (
        <p className="text-sm text-gray-500">Zatím žádné restaurace / místa</p>
      ) : (
        sorted.map((option, idx) => (
          <div
            key={option.id}
            className={`rounded-xl border p-4 ${
              idx === 0 && computeVoteScore(option.playerVotes) > 0
                ? 'border-casino-gold/50 bg-casino-gold/5'
                : 'border-gray-700 bg-casino-card'
            }`}
          >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                {idx === 0 && computeVoteScore(option.playerVotes) > 0 && (
                  <span className="mb-1 inline-block rounded bg-casino-gold/20 px-2 py-0.5 text-xs text-casino-gold">
                    Vedoucí
                  </span>
                )}
                <p className="font-semibold text-white">{option.label}</p>
                {option.url && (
                  <a
                    href={option.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 block text-xs text-casino-gold hover:underline"
                  >
                    {option.url}
                  </a>
                )}
              </div>
              <div className="flex items-start gap-3">
                <div className="text-right">
                  <p className="text-2xl font-bold text-casino-gold">
                    {computeVoteScore(option.playerVotes)}
                  </p>
                  <p className="text-xs text-gray-500">bodů</p>
                </div>
                {isAdmin && onDeleteOption && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteOption(option.label)) {
                        void onDeleteOption(option.id)
                      }
                    }}
                    title="Smazat místo"
                    aria-label="Smazat místo"
                    className="rounded p-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  >
                    🗑️
                  </button>
                )}
              </div>
            </div>

            {showVotingControls && (
              <VoteOptionsList
                votes={[option]}
                players={players}
                voterPlayerId={voterPlayerId}
                canCastVote={canCastVote}
                placeMode
                hideCard
                onCastVote={onCastVote}
              />
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSavePlace(option)}
                className="mt-3 rounded border border-gray-600 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700/40"
              >
                Uložit místo
              </button>
            )}
          </div>
        ))
      )}
    </div>
  )
}

function VoteOptionsList({
  votes,
  players,
  voterPlayerId,
  canCastVote,
  placeMode,
  hideCard = false,
  isAdmin = false,
  onCastVote,
  onDeleteOption,
}: {
  votes: VoteOption[]
  players: Player[]
  voterPlayerId: string | null
  canCastVote: boolean
  placeMode: boolean
  hideCard?: boolean
  isAdmin?: boolean
  onCastVote: (voteId: string, weight: VoteWeight) => void
  onDeleteOption?: (voteId: string) => Promise<void>
}) {
  const playerMap = Object.fromEntries(players.map((p) => [p.id, p]))
  const maxScore = Math.max(...votes.map((v) => computeVoteScore(v.playerVotes)), 1)
  const voteWeights: VoteWeight[] = placeMode ? ['yes', 'no'] : ['yes', 'maybe', 'no']

  return (
    <div className="space-y-3">
      {votes.map((option) => {
        const score = computeVoteScore(option.playerVotes)
        const pct = (score / maxScore) * 100
        const myVote = voterPlayerId
          ? option.playerVotes[voterPlayerId]
          : undefined

        const inner = (
          <>
            {!hideCard && !placeMode && (
              <>
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold text-white">{option.label}</p>
                  <div className="flex items-start gap-3">
                    <div className="text-right">
                      <p className="text-2xl font-bold text-casino-gold">{score}</p>
                      <p className="text-xs text-gray-500">bodů</p>
                    </div>
                    {isAdmin && onDeleteOption && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteOption(option.label)) {
                            void onDeleteOption(option.id)
                          }
                        }}
                        title="Smazat termín"
                        aria-label="Smazat termín"
                        className="rounded p-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                </div>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-gray-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-casino-gold/60 to-casino-gold transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </>
            )}

            {hideCard && placeMode && (
              <div className="mb-3 h-2 overflow-hidden rounded-full bg-gray-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-casino-gold/60 to-casino-gold transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <div className="mb-3 flex flex-wrap gap-2">
              {voteWeights.map((w) => (
                <button
                  key={w}
                  type="button"
                  disabled={!canCastVote}
                  onClick={() => onCastVote(option.id, w)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    myVote === w
                      ? 'bg-casino-gold/30 text-casino-gold ring-1 ring-casino-gold/50'
                      : 'bg-gray-700 text-white hover:bg-gray-600'
                  }`}
                >
                  {placeMode && w === 'yes'
                    ? 'Ano (2 b.)'
                    : placeMode && w === 'no'
                      ? 'Ne (0 b.)'
                      : WEIGHT_LABELS[w]}
                </button>
              ))}
            </div>

            <VoteGroups playerVotes={option.playerVotes} playerMap={playerMap} />
          </>
        )

        if (hideCard) {
          return <div key={option.id}>{inner}</div>
        }

        return (
          <div
            key={option.id}
            className="rounded-xl border border-gray-700 bg-casino-card p-4"
          >
            {inner}
          </div>
        )
      })}
    </div>
  )
}

function VoteGroups({
  playerVotes,
  playerMap,
}: {
  playerVotes: Record<string, VoteWeight>
  playerMap: Record<string, Player>
}) {
  const groups: { weight: VoteWeight; label: string }[] = [
    { weight: 'yes', label: 'Ano' },
    { weight: 'maybe', label: 'Možná' },
    { weight: 'no', label: 'Ne' },
  ]

  const hasVotes = Object.keys(playerVotes).length > 0
  if (!hasVotes) {
    return <p className="text-xs text-gray-500">Zatím nikdo nehlasoval</p>
  }

  return (
    <div className="space-y-2 rounded-lg bg-casino-darker/50 p-3 text-xs">
      {groups.map(({ weight, label }) => {
        const names = Object.entries(playerVotes)
          .filter(([, w]) => w === weight)
          .map(([pid]) => playerMap[pid]?.name ?? 'Neznámý')
        if (names.length === 0) return null
        return (
          <p key={weight} className="text-gray-300">
            <span className="font-medium text-gray-400">{label}:</span>{' '}
            {names.join(', ')}
          </p>
        )
      })}
    </div>
  )
}
