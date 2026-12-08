import type { Player, VoteOption, VotingState } from '../types'

export const VOTING_TOKEN_STORAGE_KEY = 'poker_voting_token'
/** Legacy alias kept in sync for older links / home-screen bookmarks. */
export const LEGACY_PLAYER_TOKEN_STORAGE_KEY = 'player_token'
const VOTING_TOKEN_COOKIE_NAME = 'poker_voting_token'
const VOTING_TOKEN_CACHE_NAME = 'poker-voting-auth-v1'
const VOTING_TOKEN_CACHE_KEY = '/__poker_player_token__'
const VOTING_TOKEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 400

export const VOTING_INVITATION_TEMPLATE =
  'Ahoj borci, je vypsané nové hlasování! Otevřete si svůj uložený odkaz a odhlasujte to. 😉'

function readTokenCookie(): string | null {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${VOTING_TOKEN_COOKIE_NAME}=([^;]*)`),
  )
  if (!match) return null
  try {
    return decodeURIComponent(match[1]).trim() || null
  } catch {
    return null
  }
}

function writeTokenCookie(token: string): void {
  document.cookie = `${VOTING_TOKEN_COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=${VOTING_TOKEN_COOKIE_MAX_AGE}; SameSite=Lax`
}

function clearTokenCookie(): void {
  document.cookie = `${VOTING_TOKEN_COOKIE_NAME}=; path=/; max-age=0`
}

/** Query `?token=` / `?player=` and hash `#token=` / `#player=` (iOS home-screen bookmark). */
export function readTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search)
  const fromQuery =
    params.get('token')?.trim() || params.get('player')?.trim() || null
  if (fromQuery) return fromQuery

  const rawHash = window.location.hash.replace(/^#/, '').trim()
  if (!rawHash) return null

  const hashParams = new URLSearchParams(
    rawHash.startsWith('?') ? rawHash.slice(1) : rawHash,
  )
  return (
    hashParams.get('token')?.trim() ||
    hashParams.get('player')?.trim() ||
    null
  )
}

function readTokenFromPersistenceOnly(): string | null {
  const primary = localStorage.getItem(VOTING_TOKEN_STORAGE_KEY)?.trim()
  if (primary) return primary

  const legacy = localStorage.getItem(LEGACY_PLAYER_TOKEN_STORAGE_KEY)?.trim()
  if (legacy) return legacy

  const session = sessionStorage.getItem(VOTING_TOKEN_STORAGE_KEY)?.trim()
  if (session) return session

  return readTokenCookie()
}

/**
 * Keeps `#token=` in the URL so iOS “Add to Home Screen” saves the credential
 * in the bookmark URL (standalone Web Clips do not share Safari localStorage).
 */
export function syncTokenToUrlHash(token: string): void {
  const params = new URLSearchParams(window.location.search)
  params.delete('token')
  params.delete('player')

  const hashParams = new URLSearchParams()
  hashParams.set('token', token)

  const query = params.toString()
  const nextHash = hashParams.toString()
  const nextUrl =
    window.location.pathname +
    (query ? `?${query}` : '') +
    `#${nextHash}`

  if (
    window.location.pathname +
      window.location.search +
      window.location.hash !==
    nextUrl
  ) {
    window.history.replaceState({}, '', nextUrl)
  }
}

function clearTokenFromUrl(): void {
  const params = new URLSearchParams(window.location.search)
  params.delete('token')
  params.delete('player')
  const query = params.toString()

  let hash = window.location.hash.replace(/^#/, '').trim()
  if (hash) {
    const hashParams = new URLSearchParams(hash)
    hashParams.delete('token')
    hashParams.delete('player')
    hash = hashParams.toString()
  }

  const cleanUrl =
    window.location.pathname +
    (query ? `?${query}` : '') +
    (hash ? `#${hash}` : '')

  if (window.location.pathname + window.location.search + window.location.hash !== cleanUrl) {
    window.history.replaceState({}, '', cleanUrl)
  }
}

async function writeTokenToSharedCache(token: string): Promise<void> {
  if (!('caches' in window)) return
  try {
    const cache = await caches.open(VOTING_TOKEN_CACHE_NAME)
    await cache.put(
      VOTING_TOKEN_CACHE_KEY,
      new Response(JSON.stringify({ token }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
  } catch {
    // Cache API unavailable or blocked — other layers still apply.
  }
}

async function readTokenFromSharedCache(): Promise<string | null> {
  if (!('caches' in window)) return null
  try {
    const cache = await caches.open(VOTING_TOKEN_CACHE_NAME)
    const response = await cache.match(VOTING_TOKEN_CACHE_KEY)
    if (!response) return null
    const body = (await response.json()) as { token?: string }
    return body.token?.trim() || null
  } catch {
    return null
  }
}

async function clearTokenFromSharedCache(): Promise<void> {
  if (!('caches' in window)) return
  try {
    const cache = await caches.open(VOTING_TOKEN_CACHE_NAME)
    await cache.delete(VOTING_TOKEN_CACHE_KEY)
  } catch {
    // ignore
  }
}

/** Writes token to every store available in the current browsing context. */
export function persistVotingTokenSync(token: string): void {
  localStorage.setItem(VOTING_TOKEN_STORAGE_KEY, token)
  localStorage.setItem(LEGACY_PLAYER_TOKEN_STORAGE_KEY, token)
  sessionStorage.setItem(VOTING_TOKEN_STORAGE_KEY, token)
  writeTokenCookie(token)
  void writeTokenToSharedCache(token)
}

/**
 * Synchronous startup bootstrap — call before React mounts.
 * Reads URL + local persistence, mirrors token into all stores, keeps `#token=` in URL.
 */
export function bootstrapVotingToken(): string | null {
  const token = readTokenFromUrl() ?? readTokenFromPersistenceOnly()
  if (!token) return null

  persistVotingTokenSync(token)
  syncTokenToUrlHash(token)
  return token
}

/**
 * iOS Safari ↔ standalone bridge: Cache Storage is shared between browser and
 * home-screen Web Clip even when localStorage is not. Call once on app startup.
 */
export async function hydrateVotingTokenFromSharedCache(): Promise<string | null> {
  const existing = getStoredVotingToken()
  if (existing) {
    persistVotingTokenSync(existing)
    syncTokenToUrlHash(existing)
    return existing
  }

  const cached = await readTokenFromSharedCache()
  if (!cached) return null

  persistVotingTokenSync(cached)
  syncTokenToUrlHash(cached)
  return cached
}

/**
 * @deprecated Use bootstrapVotingToken() — kept as alias for clarity at call sites.
 */
export function captureVotingTokenFromUrl(): void {
  bootstrapVotingToken()
}

export function getStoredVotingToken(): string | null {
  return readTokenFromPersistenceOnly()
}

export function clearStoredVotingToken(): void {
  localStorage.removeItem(VOTING_TOKEN_STORAGE_KEY)
  localStorage.removeItem(LEGACY_PLAYER_TOKEN_STORAGE_KEY)
  sessionStorage.removeItem(VOTING_TOKEN_STORAGE_KEY)
  clearTokenCookie()
  clearTokenFromUrl()
  void clearTokenFromSharedCache()
}

export function findPlayerByVotingToken(
  players: Player[],
  token: string,
): Player | null {
  return players.find((p) => p.votingToken === token) ?? null
}

export interface ResolveVerifiedVoterOptions {
  /** When false, token is never cleared (players still loading). */
  playersReady: boolean
}

/**
 * Resolves the player for a stored voting token.
 * Invalid tokens are cleared only after the roster fetch completes with data.
 */
export function resolveVerifiedVoter(
  players: Player[],
  options: ResolveVerifiedVoterOptions,
): Player | null {
  const token =
    readTokenFromUrl() ?? getStoredVotingToken()
  if (!token) return null

  if (!options.playersReady) {
    return null
  }

  const player = findPlayerByVotingToken(players, token)
  if (!player) {
    if (players.length > 0) {
      clearStoredVotingToken()
    }
    return null
  }

  persistVotingTokenSync(token)
  syncTokenToUrlHash(token)
  return player
}

export function isVotingRoundActive(
  votingState: VotingState,
  votes: VoteOption[],
): boolean {
  return !votingState.closed && votes.length > 0
}

export function isDateVote(vote: VoteOption): boolean {
  return vote.voteType === 'date'
}

export function isPlaceVote(vote: VoteOption): boolean {
  return vote.voteType === 'place'
}

export function splitVotesByCategory(votes: VoteOption[]): {
  dateVotes: VoteOption[]
  placeVotes: VoteOption[]
} {
  return {
    dateVotes: votes.filter(isDateVote),
    placeVotes: votes.filter(isPlaceVote),
  }
}

export function hasVotedOnAllDates(
  playerId: string,
  dateVotes: VoteOption[],
): boolean {
  if (dateVotes.length === 0) return true
  return dateVotes.every((v) => v.playerVotes[playerId] !== undefined)
}

export function hasVotedOnAtLeastOnePlace(
  playerId: string,
  placeVotes: VoteOption[],
): boolean {
  if (placeVotes.length === 0) return true
  return placeVotes.some((v) => v.playerVotes[playerId] !== undefined)
}

export function getPendingVoteCount(
  playerId: string,
  votes: VoteOption[],
): number {
  const { dateVotes, placeVotes } = splitVotesByCategory(votes)
  const pendingDates = dateVotes.filter(
    (v) => v.playerVotes[playerId] === undefined,
  ).length
  const placePending =
    placeVotes.length > 0 &&
    !hasVotedOnAtLeastOnePlace(playerId, placeVotes)
      ? 1
      : 0
  return pendingDates + placePending
}

export function hasCompletedAllVotes(
  playerId: string,
  votes: VoteOption[],
): boolean {
  if (votes.length === 0) return true
  const { dateVotes, placeVotes } = splitVotesByCategory(votes)
  return (
    hasVotedOnAllDates(playerId, dateVotes) &&
    hasVotedOnAtLeastOnePlace(playerId, placeVotes)
  )
}

export function getVotedOptionCount(
  playerId: string,
  votes: VoteOption[],
): number {
  return votes.filter((v) => v.playerVotes[playerId] !== undefined).length
}

export type PlayerVotingStatusKind = 'complete' | 'partial' | 'none' | 'inactive'

export interface PlayerVotingStatus {
  kind: PlayerVotingStatusKind
  pendingCount: number
}

export function getPlayerVotingStatus(
  playerId: string,
  votes: VoteOption[],
  votingState: VotingState,
): PlayerVotingStatus {
  if (votingState.closed || votes.length === 0) {
    return { kind: 'inactive', pendingCount: 0 }
  }

  const pendingCount = getPendingVoteCount(playerId, votes)
  const votedCount = getVotedOptionCount(playerId, votes)

  if (pendingCount === 0) {
    return { kind: 'complete', pendingCount: 0 }
  }
  if (votedCount === 0) {
    return { kind: 'none', pendingCount }
  }
  return { kind: 'partial', pendingCount }
}

/** Hash URL survives iOS “Add to Home Screen” — preferred for personal links. */
export function buildPlayerVotingUrl(token: string): string {
  return `${window.location.origin}/#token=${encodeURIComponent(token)}`
}

export async function copyTextToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
}
