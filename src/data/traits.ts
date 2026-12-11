/** Small shared trait helpers for src/data. Owner: Codex. */
import { LAYER_OF, type Layer, type Movement } from '../core/types.ts';

/** Layer each movement mode occupies. Re-exported so data files need one import. */
export const LAYERS: Readonly<Record<Movement, Layer>> = LAYER_OF;

export const isFlier = (movement: Movement): boolean => LAYER_OF[movement] === 'air';
