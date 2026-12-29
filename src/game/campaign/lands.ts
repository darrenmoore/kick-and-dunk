/** The world as a toy: rough outlines, in degrees east and north. Each part of the world has a bright colour of its own. */
interface Land { color: string; dark: string; shape: readonly (readonly [east: number, north: number])[] }

const land = (color: string, dark: string, numbers: string): Land => ({
  color, dark, shape: numbers.trim().split(/\s+/).map((pair) => { const [east = 0, north = 0] = pair.split(',').map(Number); return [east, north] as const; }),
});

const PINK = ['#ff8f8a', '#f0706f'] as const, GREEN = ['#5fd86a', '#3dbd52'] as const, SUN = ['#ffc24a', '#f5a12e'] as const;
const LIME = ['#a6e35a', '#7ecb3c'] as const, LILAC = ['#c39bff', '#a678f0'] as const, ORANGE = ['#ff9f5a', '#f27f3a'] as const, SNOW = ['#ffffff', '#d5ecff'] as const;

export const LANDS: readonly Land[] = [
  // North and Middle America, and Greenland.
  land(...PINK, `-168,66 -156,71 -130,70 -115,68 -95,68 -94,60 -88,57 -82,55 -80,51 -78,58 -77,62 -70,61 -64,58 -56,52 -60,47 -66,44 -70,42 -74,40 -76,35 -81,31
    -80,25 -83,29 -90,30 -97,27 -97,21 -94,18 -90,21 -87,21 -88,16 -83,14 -83,10 -77,8 -83,7 -90,13 -97,15 -105,19 -109,24 -113,31 -117,33 -122,37 -124,43 -125,49 -133,56 -145,60 -152,58 -162,55 -158,60 -166,62`),
  land(...PINK, '-84,23 -77,21 -74,19 -78,19'), land(...PINK, '-90,74 -78,83 -65,82 -75,75 -62,67 -72,64 -80,70'),
  land(...SNOW, '-55,82 -30,83 -20,78 -22,71 -40,65 -44,60 -52,65 -55,71 -68,77'),
  land(...GREEN, '-78,8 -72,12 -62,10 -52,5 -50,0 -35,-6 -39,-15 -42,-23 -48,-27 -54,-34 -58,-38 -65,-43 -69,-52 -73,-53 -75,-46 -73,-37 -70,-20 -76,-14 -81,-5 -79,2'),
  land(...SUN, '-6,36 10,37 20,32 32,31 37,21 43,12 51,11 41,-3 40,-15 35,-24 28,-33 18,-34 12,-17 13,-6 9,3 -5,5 -13,9 -17,15 -16,22 -10,30'),
  land(...SUN, '49,-12 51,-16 47,-25 44,-24 44,-17'),
  // Europe, up to the Urals, and then Asia over it.
  land(...LILAC, '-9,37 -9,43 -2,44 -2,48 3,51 8,54 9,57 12,54 20,55 22,59 29,60 24,61 22,64 25,66 18,61 17,57 13,56 10,59 5,60 5,62 14,68 25,71 40,67 62,69 62,50 48,42 38,45 33,46 30,45 28,42 23,40 23,37 19,41 13,45 18,40 16,38 12,42 8,44 3,42 0,39 -5,36'),
  land(...LILAC, '-6,50 2,51 0,54 -2,58 -6,58 -4,54'), land(...LILAC, '-10,52 -6,52 -6,55 -10,54'), land(...LILAC, '-23,64 -14,64 -14,66 -23,66'),
  land(...LIME, `60,69 68,73 80,73 100,78 113,74 140,73 160,70 179,69 178,63 165,60 162,55 156,51 156,58 162,61 150,59 140,54 141,48 135,43 128,39 129,35 126,35 125,39 121,40 118,38 122,37 119,34 122,30 117,23 108,21 106,18
    109,12 105,9 103,11 100,13 100,8 104,1 101,3 98,9 97,16 94,16 91,22 87,21 80,15 80,10 77,8 73,17 72,21 67,25 57,26 51,28 48,30 56,25 59,22 55,17 44,13 39,21 35,28 34,32 36,36 27,37 27,41 35,42 41,41 50,45 60,52`),
  // Islands are a little bigger than they should be, or nobody would see them.
  land(...LIME, '128,30 130,35 134,37 138,38 140,42 139,45 146,46 147,43 143,41 144,37 142,33 136,32 132,31'), land(...LIME, '119,25 122,26 121,21'), land(...LIME, '79,10 83,8 81,5'),
  land(...ORANGE, '94,7 105,-2 107,-7 101,-4'), land(...ORANGE, '105,-6 116,-7 115,-10 106,-9'), land(...ORANGE, '108,2 117,8 120,5 117,-5 110,-4'), land(...ORANGE, '119,2 125,2 122,-6 119,-5'),
  land(...ORANGE, '119,19 123,19 127,7 121,6 119,12'), land(...ORANGE, '130,0 141,-2 151,-10 143,-9 137,-8 132,-4'),
  land(...ORANGE, '113,-22 122,-17 130,-11 137,-12 140,-17 142,-10 146,-19 154,-26 150,-38 144,-39 138,-35 131,-31 118,-35 114,-33'), land(...ORANGE, '145,-41 149,-41 147,-44'),
  land(...ORANGE, '172,-34 179,-38 176,-42 167,-47 170,-42'),
];

/** Snow all round the bottom, down from here, and a little on the very top. */
export const SNOW_FROM = { south: -70, north: 84 };
/** Whoever lives on an island that is on no real map gets one, in degrees across. */
export const ISLAND = { color: LIME[0], dark: LIME[1], across: 17 };
