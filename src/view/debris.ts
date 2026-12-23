import type RAPIER from '@dimforge/rapier2d-compat'

export interface Chip { body: RAPIER.RigidBody; size: number; life: number; tile: number } // prettier-ignore

/** Falling rubble. It has its own physics world and can never touch the game's collisions. */
export class Debris {
  chips: Chip[] = []
  cap = 36
  private lib: typeof RAPIER | null = null
  private world: RAPIER.World | null = null
  private acc = 0
  private r = 1
  async load() {
    try {
      const lib = (await import('@dimforge/rapier2d-compat')).default
      await lib.init()
      this.lib = lib
      this.world = new lib.World({ x: 0, y: -30 })
      this.world.timestep = 1 / 60
      // The first step of touching bodies translates the whole solver and takes about 50 ms. It happens here, unseen.
      this.burst(0, 0, 1, 8)
      for (let i = 0; i < 12; i++) this.world.step()
      this.clear()
    } catch {
      // Rubble is decoration. Play continues without it.
      this.lib = null
    }
  }
  private rnd() {
    return (this.r = (this.r * 48271) % 2147483647) / 2147483647
  }
  burst(x: number, y: number, w: number, n: number, g = 1) {
    const L = this.lib
    const W = this.world
    if (!L || !W) return
    W.gravity = { x: 0, y: -30 * g }
    for (let i = 0; i < n && this.chips.length < this.cap; i++) {
      const size = 0.28 + this.rnd() * 0.5
      const body = W.createRigidBody(
        L.RigidBodyDesc.dynamic()
          .setTranslation(x + (this.rnd() - 0.5) * w, y - this.rnd() * 0.5)
          .setLinvel((this.rnd() - 0.5) * 7, this.rnd() * 5 * g)
          .setAngvel((this.rnd() - 0.5) * 12),
      )
      W.createCollider(L.ColliderDesc.cuboid(size / 2, size / 2).setRestitution(0.3), body)
      this.chips.push({ body, size, life: 1.5, tile: Math.floor(this.rnd() * 4) })
    }
  }
  step(dt: number) {
    const W = this.world
    if (!W || !this.chips.length) return
    this.acc = Math.min(0.1, this.acc + dt)
    while (this.acc >= 1 / 60) {
      W.step()
      this.acc -= 1 / 60
    }
    for (const c of this.chips) c.life -= dt
    for (const c of this.chips.filter((q) => q.life <= 0)) W.removeRigidBody(c.body)
    this.chips = this.chips.filter((q) => q.life > 0)
  }
  clear() {
    for (const c of this.chips) this.world?.removeRigidBody(c.body)
    this.chips = []
  }
  dispose() {
    this.clear()
    this.world?.free()
    this.world = null
  }
}
