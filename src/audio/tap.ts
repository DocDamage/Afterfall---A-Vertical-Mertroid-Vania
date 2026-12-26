/**
 * The original transport is kept byte for byte and hands out nothing but its context. While it builds its graph, this
 * notes the nodes that later layers need: the sum of all music, that of the ambience, and the final limiter.
 */
export interface Tap { music: GainNode; master: GainNode; air: GainNode } // prettier-ignore
export async function tapped<T>(build: () => Promise<T>): Promise<[T, Tap | null]> {
  const p = globalThis.BaseAudioContext?.prototype
  if (!p) return [await build(), null]
  const gain = p.createGain
  const shaper = p.createWaveShaper
  const made: GainNode[] = []
  let on = false
  p.createWaveShaper = function () {
    on = true
    return shaper.call(this)
  }
  p.createGain = function () {
    const g = gain.call(this)
    // Master, music, effects and ambience are the first four nodes behind the limiter.
    if (on && made.length < 4) made.push(g)
    return g
  }
  try {
    const x = await build()
    return [x, made.length === 4 ? { master: made[0]!, music: made[1]!, air: made[3]! } : null]
  } finally {
    p.createGain = gain
    p.createWaveShaper = shaper
  }
}
/** One more level behind a node, which the transport itself knows nothing about. */
export function veil(ctx: BaseAudioContext, from: AudioNode, to: AudioNode): GainNode {
  const g = ctx.createGain()
  from.disconnect()
  from.connect(g)
  g.connect(to)
  return g
}
/** A low-pass and one soft reflection between two nodes that were connected directly. */
export function room(ctx: BaseAudioContext, from: AudioNode, to: AudioNode) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 19000
  const delay = ctx.createDelay(1)
  delay.delayTime.value = 0.139
  const wet = ctx.createGain()
  wet.gain.value = 0
  from.disconnect()
  from.connect(filter)
  filter.connect(to)
  filter.connect(delay)
  delay.connect(wet)
  wet.connect(to)
  return (under: boolean, hall: boolean) => {
    filter.frequency.setTargetAtTime(under ? 850 : 19000, ctx.currentTime, 0.09)
    wet.gain.setTargetAtTime(hall ? 0.21 : 0, ctx.currentTime, 0.12)
  }
}
