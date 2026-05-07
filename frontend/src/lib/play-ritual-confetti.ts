import type { Options as ConfettiOptions } from 'canvas-confetti';

/** Short celebratory burst — call after a confirmed ritual tx. */
export async function playRitualConfetti() {
  if (typeof window === 'undefined') return;
  const confetti = (await import('canvas-confetti')).default;

  const fire = (originX: number, opts: Partial<ConfettiOptions> = {}) =>
    void confetti({
      particleCount: 52,
      spread: 64,
      ticks: 260,
      gravity: 1.02,
      scalar: 1.05,
      disableForReducedMotion: true,
      colors: ['#34d399', '#22d3ee', '#a78bfa', '#fde68a', '#f0abfc'],
      origin: { x: originX, y: 0.58 },
      ...opts,
    });

  fire(0.22, { particleCount: 38, spread: 55 });
  fire(0.52, { particleCount: 72, spread: 78 });
  fire(0.8, { particleCount: 38, spread: 55 });
}
