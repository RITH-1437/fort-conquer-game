/**
 * Element flavour (Task 03). Owner: Codex.
 *
 * `Element` itself is a shared contract in src/core/types.ts. This file only
 * adds the display data the UI and the Lab need, so no agent has to hard-code
 * element strings in three places.
 *
 * NOTE: `types.ts` declares four elements. docs/lab.md and docs/intro.md only
 * name fire, radiant and physical — `wind` is the air affinity the Falcon and
 * Angel read as. It is used here deliberately so the union is not half-dead.
 */
import type { Element } from '../../core/types.ts';

export interface ElementInfo {
  /** Short label for badges and HUD chips. */
  readonly label: string;
  /** Tint the renderer can use for vector/geometric Phase 1 art. */
  readonly color: string;
  /** Broad cost band this element implies (used by the cost curve). */
  readonly affinity: 'Body' | 'Arcane' | 'Sky';
}

export const ELEMENTS: Readonly<Record<Element, ElementInfo>> = {
  physical: { label: 'Physical', color: '#b8b8c0', affinity: 'Body' },
  fire: { label: 'Fire', color: '#ff7a3c', affinity: 'Arcane' },
  radiant: { label: 'Radiant', color: '#ffe08a', affinity: 'Sky' },
  wind: { label: 'Wind', color: '#8fd6ff', affinity: 'Sky' },
};

export const elementColor = (element: Element): string => ELEMENTS[element].color;
