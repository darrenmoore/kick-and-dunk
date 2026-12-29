/** The inside of a badge from only its right half, for a face that looks straight at you. */
export const mirrored = (half: string, middle = ''): string => `<g>${half}</g><g transform="scale(-1 1)">${half}</g>${middle}`;
