export type ZoneName = 'City' | 'Clouds' | 'Stratosphere' | 'Space';

/** Tower height, in floors, at which each part of the sky begins. */
export const ZONES: ReadonlyArray<{ name: ZoneName; from: number }> = [
  { name: 'City', from: 0 },
  { name: 'Clouds', from: 12 },
  { name: 'Stratosphere', from: 26 },
  { name: 'Space', from: 44 }
];

export function zoneIndexForHeight(height: number): number {
  let index = 0;
  while (index + 1 < ZONES.length && height >= ZONES[index + 1].from) index += 1;
  return index;
}
