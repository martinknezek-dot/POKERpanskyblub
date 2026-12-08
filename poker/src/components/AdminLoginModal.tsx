import { useEffect, useRef, useState } from 'react'

interface AdminLoginModalProps {
  isOpen: boolean
  isAdmin: boolean
  onClose: () => void
  onAuthenticate: (pin: string) => boolean
  onLogout: () => void
}

export default function AdminLoginModal({
  isOpen,
  isAdmin,
  onClose,
  onAuthenticate,
  onLogout,
}: AdminLoginModalProps) {
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setPin('')
      setPinError(false)
      window.setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isAdmin) {
      onLogout()
      onClose()
      return
    }
    const ok = onAuthenticate(pin)
    if (ok) {
      setPin('')
      setPinError(false)
      onClose()
      return
    }
    setPinError(true)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-casino-gold/30 bg-casino-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="admin-login-title"
          className="font-display text-lg font-bold text-casino-gold"
        >
          {isAdmin ? 'Admin přihlášen' : 'Admin přihlášení'}
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          {isAdmin
            ? 'Jste přihlášeni jako administrátor.'
            : 'Zadejte PIN pro přístup k administraci.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {!isAdmin && (
            <div>
              <label htmlFor="header-admin-pin" className="mb-1 block text-xs text-gray-400">
                Admin PIN
              </label>
              <input
                ref={inputRef}
                id="header-admin-pin"
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value)
                  setPinError(false)
                }}
                placeholder="••••"
                className="w-full rounded border border-gray-600 bg-casino-darker px-3 py-2 text-white"
                autoComplete="off"
              />
              {pinError && (
                <p className="mt-1 text-sm text-red-400">Nesprávný PIN</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {isAdmin ? (
              <button
                type="submit"
                className="rounded-lg bg-red-700/80 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
              >
                Odhlásit admina
              </button>
            ) : (
              <button
                type="submit"
                className="rounded-lg bg-casino-gold px-4 py-2 text-sm font-semibold text-casino-darker hover:bg-casino-gold-light"
              >
                Přihlásit
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700/30"
            >
              Zavřít
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
