import { lazy, type ComponentType } from 'react';

/**
 * The demos that a text can ask for, as ![What to do with it](demo:name). Each is a file in src/demos, name.tsx, or a
 * folder of its own with an index.tsx. They are found by themselves: adding the file is all there is to it. None of
 * their code is loaded before a page with one of them is read as far as that (Demo.tsx).
 */
const files = import.meta.glob<{ default: ComponentType }>(['../demos/*.tsx', '../demos/*/index.tsx']);
const nameOf = (path: string) => path.replace(/^.*\/demos\//, '').replace(/(\/index)?\.tsx$/, '');
export const demos: Record<string, ComponentType> = Object.fromEntries(Object.entries(files).map(([path, load]) => [nameOf(path), lazy(load)]));
export const DEMOS = Object.keys(demos).sort();
/** The name in what a picture's address says, if it is a demo's. */
export const demoOf = (src: string) => /^demo:(.+)$/.exec(src)?.[1];
