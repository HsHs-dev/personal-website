import { createContext, useContext } from 'react';
import built from 'virtual:work-pictures';

/** A picture of the Work room: where it is, its size, and its recording if it has one. */
export type Shown = { src: string; width?: number; height?: number; moving?: string };
/** Pictures that are only at the desk yet, by the address they will have (the back office's preview). */
export const Borrowed = createContext<Record<string, Shown>>({});
/** Finds a picture by its address. (One whose size nobody knows is shown all the same.) */
export function usePicture() {
  const borrowed = useContext(Borrowed);
  return (address: string): Shown => borrowed[address] ?? { src: address, ...built[address] };
}
