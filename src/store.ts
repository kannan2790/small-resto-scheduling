import { randomUUID } from 'node:crypto';
import { buildSeedRestaurant } from './seed.js';
import type { Restaurant } from './types.js';

/**
 * Data access goes through this interface so the backend can be swapped by config:
 * in-memory for local runs and CI, Firestore (or Cloud SQL) in GCP environments.
 * That swap is what keeps a QA environment from ever pointing at production data.
 */
export interface Store {
  get(id: string): Restaurant | undefined;
  save(r: Restaurant): void;
  createSeeded(): Restaurant;
}

export class MemoryStore implements Store {
  private data = new Map<string, Restaurant>();

  constructor() {
    this.save(buildSeedRestaurant('demo'));
  }

  get(id: string) {
    return this.data.get(id);
  }

  save(r: Restaurant) {
    this.data.set(r.id, r);
  }

  /** One isolated, freshly seeded restaurant per caller. Tests use this so parallel workers never share data. */
  createSeeded() {
    const r = buildSeedRestaurant(`r-${randomUUID()}`);
    this.save(r);
    return r;
  }
}
