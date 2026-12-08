import { useEffect, useRef } from 'react'

export function useWakeLock(isActive: boolean) {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)

  useEffect(() => {
    if (!isActive || !('wakeLock' in navigator)) return

    let cancelled = false

    const requestLock = async () => {
      try {
        if (cancelled) return
        wakeLockRef.current = await navigator.wakeLock.request('screen')
        wakeLockRef.current.addEventListener('release', () => {
          wakeLockRef.current = null
        })
      } catch {
        // Wake Lock denied or unsupported
      }
    }

    void requestLock()

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && isActive) {
        void requestLock()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      void wakeLockRef.current?.release()
      wakeLockRef.current = null
    }
  }, [isActive])
}
