import { rename, rm, writeFile } from 'node:fs/promises';

export const codeOf = (error: unknown): unknown => (error instanceof Error && 'code' in error ? error.code : undefined);

/** On Windows a file that something else has open just now cannot be read or replaced, which is over in a moment. */
export async function patiently<T>(work: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++) {
    try {
      return await work();
    } catch (error) {
      if (tries > 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(String(codeOf(error)))) throw error;
      await new Promise((done) => setTimeout(done, 25 * (tries + 1)));
    }
  }
}

/** Beside it first, and really on the disk before it takes the place of the old one, so that a file is never half written, whatever happens. */
export async function writeWhole(file: string, text: string): Promise<void> {
  const beside = `${file}.new`;
  try {
    await writeFile(beside, text, { flush: true });
    await patiently(() => rename(beside, file));
  } catch (error) {
    await rm(beside, { force: true });
    throw error;
  }
}
