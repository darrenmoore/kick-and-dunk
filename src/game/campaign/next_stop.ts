import { tour } from '../../content/country_files.ts';
import { isChampion, nextPlace, progress } from './progress.ts';
import { cupPicture, flagPicture } from './stamp.ts';

/** What waits for her on the tour, for the title: the flag of the country she plays next, and her cup once she has been round the world. */
export function nextPrize(): string | undefined {
  const countries = tour();
  const next = nextPlace(countries.map(({ id }) => id), progress.now());
  const country = countries.find(({ id }) => id === next);
  if (country) return flagPicture(country);
  return isChampion(countries, progress.now()) ? cupPicture() : undefined;
}
