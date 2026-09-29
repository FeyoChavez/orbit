/** Domain errors whose messages are safe to show to the user. */
export class CycleDomainError extends Error {}

export class CycleOverlapError extends CycleDomainError {
  constructor(existing: string) {
    super(`These dates overlap with “${existing}”. Cycles can't overlap.`);
  }
}
