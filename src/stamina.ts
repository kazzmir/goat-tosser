export const staminaCapacity = 3;
export const rechargeMilliseconds = 5_000;

export class HawkStamina {
  private reserve: number;
  private perchedAt: number | undefined;

  constructor(readonly capacity = staminaCapacity, readonly rechargeMsPerBar = rechargeMilliseconds) {
    this.reserve = capacity;
  }

  reset(now: number, charge = this.capacity) {
    this.reserve = Math.min(this.capacity, Math.max(0, charge));
    this.perchedAt = now;
  }

  available(now: number) {
    const rested = this.perchedAt === undefined ? 0 : Math.max(0, now - this.perchedAt);
    return Math.min(this.capacity, this.reserve + rested / this.rechargeMsPerBar);
  }

  launch(now: number) {
    const available = this.available(now);
    if (available < 1) return false;
    this.reserve = available - 1;
    this.perchedAt = undefined;
    return true;
  }

  perch(now: number) {
    this.perchedAt ??= now;
  }
}
