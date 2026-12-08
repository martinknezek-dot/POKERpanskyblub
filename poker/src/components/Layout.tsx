import { useState } from 'react'
import type { TabId } from '../types'
import type { RealtimeStatus } from '../hooks/usePokerSync'
import AdminLoginModal from './AdminLoginModal'

const REALTIME_STATUS_UI: Record<
  RealtimeStatus,
  { dotClass: string; label: string; textClass: string }
> = {
  subscribed: {
    dotClass: 'animate-pulse bg-green-500',
    label: 'Realtime připojeno',
    textClass: 'text-green-400',
  },
  connecting: {
    dotClass: 'animate-pulse bg-amber-500',
    label: 'Připojování…',
    textClass: 'text-amber-400',
  },
  error: {
    dotClass: 'bg-red-500',
    label: 'Chyba připojení',
    textClass: 'text-red-400',
  },
  closed: {
    dotClass: 'bg-red-500',
    label: 'Odpojeno',
    textClass: 'text-red-400',
  },
}

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Přehled & Tabulka', icon: '📊' },
  { id: 'live', label: 'Živý turnaj', icon: '⏱️' },
  { id: 'stats', label: 'Statistiky', icon: '📈' },
  { id: 'halloffame', label: 'Síň slávy', icon: '🏆' },
  { id: 'admin', label: 'Administrace', icon: '💰' },
  { id: 'voting', label: 'Hlasování', icon: '🗳️' },
]

interface LayoutProps {
  activeTab: TabId
  onTabChange: (tab: TabId) => void
  realtimeStatus: RealtimeStatus
  leagueName: string
  seasonYear: number
  isAdmin: boolean
  navigationLocked?: boolean
  onAuthenticate: (pin: string) => boolean
  onLogoutAdmin: () => void
  verifiedPlayerName?: string | null
  onLogoutPlayer?: () => void
  onLeagueNameChange?: (name: string) => void
  children: React.ReactNode
}

export default function Layout({
  activeTab,
  onTabChange,
  realtimeStatus,
  leagueName,
  seasonYear,
  isAdmin,
  navigationLocked = false,
  onAuthenticate,
  onLogoutAdmin,
  verifiedPlayerName = null,
  onLogoutPlayer,
  onLeagueNameChange,
  children,
}: LayoutProps) {
  const [adminModalOpen, setAdminModalOpen] = useState(false)

  const visibleTabs = navigationLocked
    ? TABS.filter((tab) => tab.id === 'voting')
    : TABS

  const handleTabChange = (tab: TabId) => {
    if (navigationLocked && tab !== 'voting') return
    onTabChange(tab)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-casino-darker via-casino-dark to-casino-darker">
      <header className="border-b border-casino-gold/20 bg-casino-dark/80 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {isAdmin && onLeagueNameChange ? (
                <div className="flex max-w-md items-center gap-2">
                  <span className="text-2xl sm:text-3xl" aria-hidden>
                    ♣️ ♠️
                  </span>
                  <input
                    value={leagueName}
                    onChange={(e) => onLeagueNameChange(e.target.value)}
                    className="w-full border-b border-casino-gold/40 bg-transparent font-display text-2xl font-bold text-casino-gold outline-none sm:text-3xl"
                    aria-label="Název ligy"
                  />
                  <span className="text-2xl sm:text-3xl" aria-hidden>
                    ♥️ ♦️
                  </span>
                </div>
              ) : (
                <h1 className="font-display text-2xl font-bold text-casino-gold sm:text-3xl">
                  ♣️ ♠️ {leagueName} ♥️ ♦️
                </h1>
              )}
              <p className="text-sm text-gray-400">
                Sezóna {seasonYear} · 12 měsíčních turnajů
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {verifiedPlayerName && onLogoutPlayer && (
                <div className="flex items-center gap-2 rounded-lg border border-casino-gold/30 bg-casino-gold/5 px-3 py-1.5 text-sm">
                  <span className="text-gray-300">
                    Hráč:{' '}
                    <span className="font-medium text-casino-gold">
                      {verifiedPlayerName}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onLogoutPlayer}
                    className="text-gray-400 underline-offset-2 hover:text-white hover:underline"
                    title="Odhlásit se a použít jiný profil"
                  >
                    Odhlásit
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition ${
                  isAdmin
                    ? 'border-casino-gold/50 bg-casino-gold/10 text-casino-gold'
                    : 'border-gray-600 text-gray-300 hover:border-gray-500 hover:text-white'
                }`}
                title={isAdmin ? 'Admin přihlášen' : 'Admin přihlášení'}
              >
                <span aria-hidden>{isAdmin ? '🔓' : '🔑'}</span>
                {isAdmin ? 'Admin' : 'Admin'}
              </button>
              <div
                className={`flex items-center gap-2 text-sm ${REALTIME_STATUS_UI[realtimeStatus].textClass}`}
              >
                <span
                  className={`inline-block h-2 w-2 rounded-full ${REALTIME_STATUS_UI[realtimeStatus].dotClass}`}
                />
                {REALTIME_STATUS_UI[realtimeStatus].label}
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav className="border-b border-gray-800 bg-casino-card/50">
        {navigationLocked && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-sm text-amber-300">
            Dokončete hlasování — ostatní sekce budou dostupné po odevzdání všech hlasů.
          </div>
        )}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`whitespace-nowrap px-4 py-3 text-sm font-medium transition ${
                activeTab === tab.id
                  ? 'border-b-2 border-casino-gold text-casino-gold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>

      <footer className="mt-auto border-t border-gray-800 py-4 text-center text-xs text-gray-600">
        {leagueName} · Nejlepších 10 z 12 · Double turnaj dle vyhlášení
      </footer>

      <AdminLoginModal
        isOpen={adminModalOpen}
        isAdmin={isAdmin}
        onClose={() => setAdminModalOpen(false)}
        onAuthenticate={onAuthenticate}
        onLogout={onLogoutAdmin}
      />
    </div>
  )
}
