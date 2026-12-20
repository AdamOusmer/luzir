import type { HTMLAttributes } from 'astro/types';

export type Action =
  | ({ href: string } & HTMLAttributes<'a'>)
  | ({ href?: never } & HTMLAttributes<'button'>);

export const buttonGroups = {
  pearl: ['pearl', 'plain'],
  split: ['tinted', 'glass'],
  quiet: ['tinted', 'quiet'],
} as const;

export type GroupVariant = keyof typeof buttonGroups;
export type ButtonVariant = (typeof buttonGroups)[GroupVariant][number];
