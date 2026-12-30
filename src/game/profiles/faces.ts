import { el } from '../../../tools/shared/dom.ts';
import { facesOf } from '../arcade/faces.ts';
import { teamPicture } from '../arcade/pictures.ts';
import { choiceCard } from '../menus/pieces/card.ts';
import { icon } from '../menus/pieces/icons.ts';
import { myPlayer } from '../my_player/kept.ts';
import { teamFrom, teamOfPerson } from '../my_player/team.ts';
import type { Profile } from './profiles.ts';

/** The face of each of them as an image, by the id of their profile. Drawn the first time, so ask before the page is shown. */
export function profileFaces(all: readonly Profile[]): ReadonlyMap<string, string> {
  const players = all.flatMap(({ id }) => { const its = teamOfPerson(id); const player = its && myPlayer.inTeam(its, id); return player ? [{ id, player }] : []; });
  const faces = facesOf(players.map(({ player }) => player));
  return new Map(players.flatMap(({ id, player }) => { const face = faces.get(player.id); return face === undefined ? [] : [[id, face] as const]; }));
}

/** Their team: the face of its star with the badge on it, and its name under them. */
export function faceCard({ club, number, color }: Pick<Profile, 'club' | 'number' | 'color'>, face: string | undefined, isPicked: boolean, onPress: () => void): HTMLButtonElement {
  const { name } = club;
  const card = choiceCard({ name, color, picture: face === undefined ? `<b>${number}</b>` : `<img src="${face}" alt="">` }, isPicked, onPress);
  card.classList.add('face-choice');
  const crest = el('span', { className: 'crest-small piece', innerHTML: teamPicture(teamFrom(club, '')) });
  crest.style.setProperty('--team', color);
  card.append(crest);
  // A long name gets smaller letters, so that nearly every card has one line.
  card.style.setProperty('--letters', String(Math.max(5, name.length)));
  return card;
}

export function newCard(onPress: () => void): HTMLButtonElement {
  const card = choiceCard({ name: 'New team', picture: icon('plus') }, false, onPress);
  card.classList.add('face-choice', 'new-one');
  card.style.setProperty('--letters', '10');
  return card;
}
