import { cfg } from './config.ts';
import { type Country, parseCountry } from './country.ts';
import { parseFiles } from './parse_files.ts';

const files = import.meta.glob('../../content/tour/*.json', { eager: true, import: 'default' });

/** The countries of the tour, in order. One without a file, or with a broken one, is left out, so that the rest can still be played. */
export function tour(): Country[] {
  const saved = parseFiles(files, parseCountry);
  return cfg('tour.order').flatMap((id) => saved.find((each) => each.id === id) ?? []);
}
