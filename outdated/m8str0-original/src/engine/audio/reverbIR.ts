// ============================================================================
// REVERBIR.TS — Programmatic impulse response synthesis (no audio files needed)
// Mined from cavity_instrument.html reverb construction
// ============================================================================

export function buildImpulseResponse(
  ctx: AudioContext,
  decaySeconds: number,
  roomSize: number
): AudioBuffer {
  const sampleRate   = ctx.sampleRate;
  const length       = Math.floor(sampleRate * decaySeconds);
  const buffer       = ctx.createBuffer(2, length, sampleRate);
  const attack       = Math.floor(length * 0.01 * roomSize);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t       = i / sampleRate;
      const env     = i < attack
        ? i / attack
        : Math.exp(-3 * (t - attack / sampleRate) / decaySeconds);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buffer;
}
