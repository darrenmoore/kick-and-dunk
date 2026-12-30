import { ID, isFields, isPerson, type Person } from './person.ts';

/** The server's copies. Whatever is not a proper answer is `undefined`: no server, an old one, one that stops half way, or a page instead of data. */
export interface Copies {
  all(): Promise<ReadonlyMap<string, Person> | undefined>;
  /** 'kept', or who is there already when that is newer or somebody else. */
  keep(id: string, person: Person): Promise<'kept' | Person | undefined>;
}

/** The game waits this long for the server before it opens. */
const OPEN_MS = 1500;
const KEEP_MS = 5000;

export function askServer(base = '', openMs = OPEN_MS): Copies {
  return {
    async all() {
      try {
        const answer = await fetch(`${base}/api/progress`, { cache: 'no-store', signal: AbortSignal.timeout(openMs) });
        const people: unknown = answer.ok ? await answer.json() : undefined;
        if (!isFields(people)) return undefined;
        const all = Object.entries(people).filter((each): each is [string, Person] => ID.test(each[0]) && isPerson(each[1]));
        return all.length === Object.keys(people).length ? new Map(all) : undefined;
      } catch {
        return undefined;
      }
    },
    async keep(id, person) {
      try {
        const answer = await fetch(`${base}/api/progress/${id}`, {
          // So that it still arrives when the page is being closed.
          method: 'PUT', keepalive: true, signal: AbortSignal.timeout(KEEP_MS),
          headers: { 'content-type': 'application/json' }, body: JSON.stringify(person),
        });
        const body: unknown = await answer.json();
        if (answer.status === 409) return isPerson(body) ? body : undefined;
        return answer.ok && isFields(body) && body.save === person.save ? 'kept' : undefined;
      } catch {
        return undefined;
      }
    },
  };
}
