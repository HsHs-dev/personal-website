import type { CSSProperties } from 'react';

/** The nine colours of Memory Sequence's keys. Every figure in the Work room is drawn with them. */
export const colours = ['#f26e64', '#faa050', '#f5d25a', '#78d769', '#50cdbe', '#69a5f0', '#8c8cf0', '#be82e8', '#f078b4'];
export const colour = (i: number) => colours[i % colours.length];
export const css = (vars: Record<`--${string}`, string | number>) => vars as CSSProperties;
