/** The musical material, kept free of Web Audio so it can be tested on its own. Notes are MIDI numbers. */

export const STEPS_PER_BAR = 16;
const BEATS_PER_MINUTE = 88;
export const STEP_DURATION = 60 / BEATS_PER_MINUTE / 4;

export interface Chord {
  bass: number;
  notes: readonly [number, number, number, number];
}

export const PROGRESSION: readonly Chord[] = [
  { bass: 36, notes: [52, 55, 59, 62] }, // Cmaj9
  { bass: 33, notes: [52, 55, 59, 60] }, // Am9
  { bass: 41, notes: [52, 55, 57, 60] }, // Fmaj9
  { bass: 43, notes: [53, 57, 59, 64] }, // G13
  { bass: 40, notes: [50, 55, 59, 62] }, // Em7
  { bass: 33, notes: [52, 55, 60, 64] }, // Am7
  { bass: 38, notes: [52, 53, 57, 60] }, // Dm9
  { bass: 43, notes: [53, 57, 60, 62] } // G9sus4
];

export interface Layers {
  drums: boolean;
  lead: boolean;
  sparkle: boolean;
}

/** The arrangement fills out as the tower grows. */
export function layersForHeight(height: number): Layers {
  return { drums: height >= 4, lead: height >= 8, sparkle: height >= 26 };
}

/** C major pentatonic, which fits every chord above. */
export const LEAD_SCALE: readonly number[] = [69, 72, 74, 76, 79, 81, 84, 86, 88];
const LEAD_RHYTHMS: ReadonlyArray<readonly number[]> = [
  [0, 3, 6, 10],
  [0, 4, 6, 12],
  [2, 6, 8, 11],
  [0, 6, 8, 10, 14],
  [4, 7, 10]
];

export interface LeadNote {
  step: number;
  note: number;
}

/** A short phrase that wanders by small steps. Every fourth bar rests, so the tune can breathe. */
export function leadPhrase(bar: number, random: () => number): LeadNote[] {
  if (bar % 4 === 3) return [];
  const rhythm = LEAD_RHYTHMS[Math.floor(random() * LEAD_RHYTHMS.length)];
  let position = 2 + Math.floor(random() * 4);
  return rhythm.map((step) => {
    const note = LEAD_SCALE[position];
    position = Math.max(0, Math.min(LEAD_SCALE.length - 1, position + Math.floor(random() * 5) - 2));
    return { step, note };
  });
}
