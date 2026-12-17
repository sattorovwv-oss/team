import { Injectable } from '@nestjs/common';
import { PresenceDto } from './presence.dto';

const TTL = 8000; // ms without news: the person has left
const MAX = 200;

@Injectable()
export class PresenceService {
  private readonly people = new Map<string, { spot: PresenceDto; at: number }>();

  /** Saves my place and returns everyone else. Memory only, no database. */
  touch(me: PresenceDto): PresenceDto[] {
    const now = Date.now();
    for (const [id, p] of this.people) if (now - p.at > TTL) this.people.delete(id);
    if (this.people.has(me.id) || this.people.size < MAX) this.people.set(me.id, { spot: me, at: now });
    return [...this.people.values()].map((p) => p.spot).filter((s) => s.id !== me.id);
  }
}
