import type { CSSProperties } from 'react';
import type { HallSpace } from './layout';

export type DoorId = 'about' | 'work' | 'library' | 'garden';
/** day and night paint their own background; afternoon is transparent so the page's room shows behind the doors. */
export type DoorMood = 'day' | 'night' | 'afternoon';
export type DoorInteraction = 'preview' | 'enter';

export interface DoorGalleryProps {
  /** Omit to show all four. One or two doors also work on their own. */
  doors?: readonly DoorId[];
  mood?: DoorMood;
  /** Defaults to enter when onEnter is provided, otherwise preview. */
  interaction?: DoorInteraction;
  /** Called once, after the doorway fills the view and the veil is opaque. */
  onEnter?: (door: DoorId) => void | Promise<void>;
  /** Provide native link destinations for enter mode. */
  hrefForDoor?: (door: DoorId) => string;
  /** A router can preload the destination here while the animation plays. */
  onEnterStart?: (door: DoorId) => void;
  onError?: (error: Error) => void;
  /** Whether the doors are plain links just now, for want of 3D: none on this device, or its drawing was taken away. */
  onFallback?: (plain: boolean) => void;
  /** Undefined follows the visitor's system setting. */
  reducedMotion?: boolean;
  /** Enables the optional host-provided environmental sound callback. No synthesized tones. */
  sound?: boolean;
  onDoorSound?: (door: DoorId) => void;
  maxPixelRatio?: number;
  /**
   * Stand the doors in a room: a lit plaster wall behind them, sized to fill the stage, keeping
   * floorSpace pixels of floor in front of them (for labels and whatever the page puts there).
   */
  hall?: HallSpace;
  /** In the hall: what the screen in the wall shows. */
  television?: HallTelevision;
  /** In the hall: where the floor line falls, how tall the floor is, whether the doors stack, the side wall's width, and where its clock and lamp are. */
  onHallLayout?: (layout: HallReport) => void;
  /** During a doorway move, each frame: how far the camera is into the door (0 in the hall, 1 in the doorway). */
  onTravel?: (travel: number) => void;
  /** In the hall: the shapes the window's light makes on the floor in front of the doors, in stage pixels. */
  onFloorLight?: (panes: [number, number][][]) => void;
  /** Called when the room's ambient door glow should follow a hovered door (for page-side effects). */
  onHoverChange?: (door: DoorId | null) => void;
  /** Replace the built-in loading message with the page's own (the page draws it). */
  hideLoading?: boolean;
  /** Follows the gallery through loading, ready, entering, arrived and error (to move page-side layers with it). */
  onStatusChange?: (status: 'loading' | 'ready' | 'entering' | 'arrived' | 'exiting' | 'error') => void;
  /** Called once the scene (or its fallback) is ready to show. */
  onReady?: () => void;
  /** Change to restore the closed gallery when keeping it mounted across routes. */
  resetKey?: string | number;
  /** With a resetKey change: the room just left. Its door plays the entry backwards, closing behind. */
  exitFrom?: DoorId | null;
  className?: string;
  style?: CSSProperties;
}

/** What the screen in the hall's wall shows: a small picture, brought up to date when it is asked for. */
export interface HallTelevision {
  canvas: HTMLCanvasElement;
  /** 0: a clear picture; 1: nothing but snow. */
  readonly snow: number;
  /** The whole picture as one colour, each part 0 to 1. */
  readonly glow: readonly number[];
  /** Paints the next picture if it is time for one (`calm`: one that holds still); whether it did. */
  tick: (now: number, calm: boolean, every?: number) => boolean;
}

export interface DoorGalleryHandle { reset: () => void; pullChain: () => void; holdChain: (amount: number, side: number) => void; releaseChain: () => void; setClockAway: (away: boolean) => void; hoverLectern: (on: boolean) => void; setGuests: (names: string[]) => void; hoverNuke: (on: boolean) => void; armNuke: (on: boolean) => void }

export interface HallReport {
  floor: number; floorHeight: number; grid: boolean; side: number;
  clock: { x: number; y: number; size: number; rect: { left: number; top: number; width: number; height: number } } | null;
  lamp: { x: number; y: number; width: number; height: number } | null;
  /** The guest book's lectern, right of the last door (only in a row; stacked, the page shows its own). */
  lectern: { left: number; top: number; width: number; height: number } | null;
  /** The red button left of the first door, likewise. */
  nuke: { left: number; top: number; width: number; height: number } | null;
  /** The screen in the wall over it, likewise. */
  television: { left: number; top: number; width: number; height: number } | null;
}

