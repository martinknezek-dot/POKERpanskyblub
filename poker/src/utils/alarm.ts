export function playAlarmSound() {
  try {
    const ctx = new AudioContext()
    const playBeep = (startTime: number, freq: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.value = freq
      osc.type = 'square'
      gain.gain.setValueAtTime(0.3, startTime)
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration)
      osc.start(startTime)
      osc.stop(startTime + duration)
    }

    const now = ctx.currentTime
    for (let i = 0; i < 5; i++) {
      playBeep(now + i * 0.4, 880, 0.15)
      playBeep(now + i * 0.4 + 0.2, 1100, 0.15)
    }
  } catch {
    // Audio unavailable
  }
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatDateShortCzech(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  const days = [
    'Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota',
  ]
  return `${days[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`
}

export function formatDateLabelFromIso(iso: string): string {
  return formatDateShortCzech(iso)
}
