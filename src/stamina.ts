export const staminaCapacity = 3;
export const rechargeMilliseconds = 5_000;

export class HawkStamina {
  private reserve = staminaCapacity;
  private perchedAt: number | undefined;

  reset(now: number) {
    this.reserve = staminaCapacity;
    this.perchedAt = now;
  }

  available(now: number) {
    const rested = this.perchedAt === undefined ? 0 : Math.max(0, now - this.perchedAt);
    return Math.min(staminaCapacity, this.reserve + rested / rechargeMilliseconds);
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
