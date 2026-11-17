/**
 * Serialises async work per key. Payment decisions for one grant run one at a time,
 * so two concurrent payments cannot both pass the balance check.
 */
export class KeyedMutex {
  tails = new Map();

  async run(key, fn) {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(fn);
    this.tails.set(key, current);
    try {
      return await current;
    } finally {
      if (this.tails.get(key) === current) this.tails.delete(key);
    }
  }
}
