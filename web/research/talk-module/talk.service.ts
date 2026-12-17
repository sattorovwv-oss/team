import { ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { IncomingDto, TalkAnswerDto, TalkDto } from './talk.dto';

const TTL = 5 * 60_000; // ms without requests: the person has left
const MAX_PEOPLE = 200;
const MAX_WAITING = 50;

@Injectable()
export class TalkService {
  private readonly boxes = new Map<string, { key: string; at: number; waiting: IncomingDto[] }>();

  /** Passes my messages on and gives me the ones waiting for me. Memory only, no database. */
  exchange({ id, key, messages }: TalkDto): TalkAnswerDto {
    const now = Date.now();
    for (const [k, b] of this.boxes) if (now - b.at > TTL) this.boxes.delete(k);
    let box = this.boxes.get(id);
    // Ids are visible to everyone in /presence, so without the key anybody could read other people's messages.
    if (box && box.key !== key) throw new ForbiddenException('Wrong key');
    if (!box) {
      if (this.boxes.size >= MAX_PEOPLE) throw new ServiceUnavailableException('Too many people');
      this.boxes.set(id, (box = { key, at: now, waiting: [] }));
    }
    box.at = now;
    const missed: string[] = [];
    for (const { to, kind, data } of messages) {
      const other = this.boxes.get(to);
      if (!other || other === box || other.waiting.length >= MAX_WAITING) missed.push(to);
      else other.waiting.push({ from: id, kind, data });
    }
    return { messages: box.waiting.splice(0), missed };
  }
}
