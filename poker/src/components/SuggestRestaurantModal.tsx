import { useEffect, useRef, useState } from 'react'

interface SuggestRestaurantModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (name: string, url?: string) => Promise<void>
}

export default function SuggestRestaurantModal({
  isOpen,
  onClose,
  onSubmit,
}: SuggestRestaurantModalProps) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setName('')
      setUrl('')
      setError(null)
      window.setTimeout(() => nameRef.current?.focus(), 0)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(name.trim(), url.trim() || undefined)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nepodařilo se uložit návrh')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-casino-gold/30 bg-casino-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-lg font-bold text-casino-gold">
          Navrhnout restauraci
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          Návrh se okamžitě přidá do hlasování o místě.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-gray-400">Název *</label>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white"
              placeholder="např. U Fleků"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-400">Odkaz na web</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white"
              placeholder="https://…"
            />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-casino-gold px-4 py-2 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light disabled:opacity-50"
            >
              {submitting ? 'Ukládám…' : 'Odeslat návrh'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300"
            >
              Zrušit
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
