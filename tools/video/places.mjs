// Where things are, seen from the top folder of the project, which is where `npm run video` starts.
/** Everything on the way to a video. It can be thrown away: the game is copied and filmed again. */
export const WORK = 'temp/video';
export const CLIPS = `${WORK}/clips`;
/** The game as it was when the moments were found. Films are made from this, so that nobody's work can break one halfway. */
export const GAME = `${WORK}/game`;
export const MOMENTS = `${GAME}/moments`;
export const VIDEOS = 'docs/marketing/videos';
/** Neither the game (5280, 3280) nor its browser tests (5290, 3290). */
export const PORT = 5390;
