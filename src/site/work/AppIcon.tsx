import { useId, type ReactNode } from 'react';
import type { Project } from '../../content/house';
import { usePicture } from '../pictures';

/**
 * Every project's icon: a rounded square with one idea on it. It is drawn here, or a picture given at the desk; a
 * project with neither gets its section's colour and its own first letter, so a new one is never left without.
 */
type Icon = { from: string; to: string; art: ReactNode };
const white = '#ffffff';
const line = { fill: 'none', stroke: white, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const icons: Record<string, Icon> = {
  'memory-sequence': { from: '#fbfbfd', to: '#dfe2ea', art: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={r + '' + c} x={12 + c * 14} y={12 + r * 14} width="12" height="12" rx="3.6" fill={r === 1 && c === 2 ? '#f26e64' : '#ffffff'} stroke={r === 1 && c === 2 ? '#d9544a' : '#c3c8d4'} />)) },
  'brutal-tomato': { from: '#d94b4b', to: '#cd4141', art: <><rect x="18" y="20" width="32" height="28" fill="#000000" /><rect x="14" y="16" width="32" height="28" fill="#ffd166" stroke="#000000" strokeWidth="3.5" /><path d="M30 22.500V30.500H37.500" fill="none" stroke="#000000" strokeWidth="4" /></> },
  'frontend-mentor-gallery': { from: '#5cc6ea', to: '#2f86d8', art: <><rect x="24" y="13" width="28" height="22" rx="4" fill="#ffffff" opacity=".45" /><rect x="18" y="20" width="28" height="22" rx="4" fill="#ffffff" opacity=".7" /><rect x="12" y="27" width="28" height="22" rx="4" fill="#ffffff" /><circle cx="20" cy="35" r="3" fill="#2f86d8" /><path d="M14 47l8-7 5 4 5-6 7 9z" fill="#2f86d8" /></> },
  'hassans-digital-space': { from: '#f6b66a', to: '#d9763a', art: <><path d="M21 51V15.500A2.500 2.500 0 0 1 23.500 13h17a2.500 2.500 0 0 1 2.500 2.500V51z" fill="#5a2d14" /><path d="M21 51V15l15 5v35z" fill="#ffffff" /><circle cx="32" cy="36" r="2" fill="#d9763a" /></> },
  'arrows-combat-docs': { from: '#3a3b40', to: '#1d1e21', art: <><path d="M17 47L45 19" stroke="#ffc83d" strokeWidth="5" strokeLinecap="round" /><path d="M31 17h16v16" fill="none" stroke="#ffc83d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M17 33v14h14" fill="none" stroke="#8b8d95" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></> },
  'javascript-projects': { from: '#ffe26a', to: '#f5c41c', art: <path d="M27 18c-6 0-7 3-7 7s0 7-5 7c5 0 5 3 5 7s1 7 7 7M37 18c6 0 7 3 7 7s0 7 5 7c-5 0-5 3-5 7s-1 7-7 7" {...line} stroke="#2b2410" /> },
  '3d-projection': { from: '#2c2f55', to: '#14152c', art: <><path d="M14 24h24v24H14zM26 14h24v24H26zM14 24l12-10M38 24l12-10M38 48l12-10M14 48l12-10" fill="none" stroke="#8fd8ff" strokeWidth="2.500" strokeLinejoin="round" /><circle cx="38" cy="24" r="4" fill="#f5d25a" /></> },
  pytri: { from: '#26262b', to: '#0c0c0f', art: null },
  'shader-studies': { from: '#5b3df0', to: '#1f9fd6', art: <><path d="M0 40c10-10 20-10 32 0s22 10 32 0v24H0z" fill="#ffffff" opacity=".28" /><path d="M0 48c10-10 20-10 32 0s22 10 32 0v16H0z" fill="#ffffff" opacity=".5" /><circle cx="42" cy="21" r="8" fill="#ffffff" /></> },
  'dvd-bounce': { from: '#1c1c22', to: '#08080a', art: <><path d="M8 42l12 12 34-34" fill="none" stroke="#be82e8" strokeWidth="2.500" strokeDasharray="1 6" strokeLinecap="round" /><rect x="30" y="12" width="24" height="15" rx="7.500" fill="#be82e8" /><ellipse cx="42" cy="19.500" rx="5" ry="2.200" fill="#1c1c22" /></> },
  phonebook: { from: '#6bdc82', to: '#2fae54', art: <><circle cx="32" cy="25" r="8" fill="#ffffff" /><path d="M16 49c1-10 8-14 16-14s15 4 16 14z" fill="#ffffff" /></> },
  gitlet: { from: '#ff8a5c', to: '#ea4f26', art: <><path d="M22 18v28M22 38c0-9 20-5 20-14" {...line} /><circle cx="22" cy="17" r="5.500" fill="#ffffff" /><circle cx="22" cy="47" r="5.500" fill="#ffffff" /><circle cx="42" cy="21" r="5.500" fill="#ffffff" /></> },
  hangman: { from: '#a9b4c6', to: '#6d7a92', art: <><path d="M12 44h10M27 44h10M42 44h10" {...line} /><path d="M14 23v13M20 23v13M14 29.500h6M44 36V23l6 13V23" {...line} strokeWidth="3" /></> },
  'problem-solving': { from: '#b48cf5', to: '#7a4fd8', art: <><path d="M32 19L20 33M32 19l12 14M20 33l-6 12M20 33l6 12" {...line} strokeWidth="3" /><circle cx="32" cy="18" r="5.500" fill="#ffffff" /><circle cx="20" cy="33" r="5" fill="#ffffff" /><circle cx="44" cy="33" r="5" fill="#ffffff" /><circle cx="14" cy="46" r="4.500" fill="#ffffff" /><circle cx="26" cy="46" r="4.500" fill="#ffffff" /></> },
  'advent-of-code-2025': { from: '#1f6b4a', to: '#0d3b2a', art: <path d="M32 11l5.800 13.200 14.200 1.500-10.600 9.600 3 14L32 42.200l-12.400 7.100 3-14L12 25.700l14.200-1.500z" fill="#ffd84d" /> },
  'advent-of-code-2023': { from: '#23314f', to: '#111a30', art: <><path d="M32 13l13 16h-7l11 15H15l11-15h-7z" fill="#78d769" /><path d="M29 44h6v7h-6z" fill="#b98a5a" /><circle cx="32" cy="13" r="3.500" fill="#ffd84d" /></> },
  'assembly-server': { from: '#4a4d57', to: '#1b1c21', art: <><path d="M20 14v36M27 14v36M37 14v36M44 14v36M14 20h36M14 27h36M14 37h36M14 44h36" stroke="#d9dbe2" strokeWidth="2.600" strokeLinecap="round" /><rect x="17" y="17" width="30" height="30" rx="5" fill="#1b1c21" stroke="#d9dbe2" strokeWidth="2.600" /><path d="M26 26l12 6-12 6z" fill="#78d769" /></> },
  'risc-v-digit-classifier': { from: '#ffd36b', to: '#f59a23', art: <path d="M22 25c0-7 5-11 11-11s10 4 10 9c0 9-21 14-21 26h22" {...line} strokeWidth="6" /> },
  'uart-terminal': { from: '#4fd6c4', to: '#13978c', art: <path d="M9 23h9v19h9V23h10v19h9V23h9" {...line} strokeWidth="4.500" /> },
  'pwn-college': { from: '#f2707a', to: '#b8283f', art: <><path d="M20 51V14" {...line} /><path d="M20 15c9-5 14 5 25 0v18c-11 5-16-5-25 0z" fill="#ffffff" /></> },
  'bash-phonebook': { from: '#3c4048', to: '#17191d', art: <><path d="M16 22l10 9-10 9" {...line} stroke="#78d769" /><path d="M31 42h15" {...line} /></> },
  'risc-v-processor': { from: '#7fa8ff', to: '#3d5fe0', art: <><path d="M25 12v8M32 12v8M39 12v8M25 44v8M32 44v8M39 44v8M12 25h8M12 32h8M12 39h8M44 25h8M44 32h8M44 39h8" {...line} strokeWidth="3" /><rect x="18" y="18" width="28" height="28" rx="6" fill="#ffffff" /><rect x="26" y="26" width="12" height="12" rx="3" fill="#3d5fe0" /></> },
  'hack-assembler-and-vm-translator': { from: '#8d93a6', to: '#4a5066', art: <><rect x="14" y="16" width="9" height="13" rx="4.500" {...line} strokeWidth="3.500" /><path d="M32 16v13M46 16v13M18 35v13M46 35v13" {...line} strokeWidth="3.500" /><rect x="27.500" y="35" width="9" height="13" rx="4.500" {...line} strokeWidth="3.500" /></> },
  pomocode: { from: '#4aa8f5', to: '#1f6fd0', art: <><circle cx="32" cy="34" r="16" fill="#ffffff" /><path d="M32 34V23.500A10.500 10.500 0 0 1 42.500 34z" fill="#f26e64" /><path d="M32 18c-1-4 2-7 7-7-1 4-3 6-7 7z" fill="#78d769" /></> },
  'neovim-configuration': { from: '#4a3a30', to: '#211f1d', art: <><path d="M15 20h20M15 32h12M15 44h24" stroke="#e5dccc" strokeWidth="4" strokeLinecap="round" /><rect x="33" y="26" width="8" height="12" rx="1.500" fill="#e5a674" /></> },
  bro: { from: '#ffc24d', to: '#f08a1d', art: <><path d="M14 18.500A5.500 5.500 0 0 1 19.500 13h25a5.500 5.500 0 0 1 5.500 5.500v17a5.500 5.500 0 0 1-5.500 5.500H31L20 50v-9h-.500a5.500 5.500 0 0 1-5.500-5.500z" fill="#ffffff" /><path d="M23 27l6 6 12-12" {...line} stroke="#f08a1d" strokeWidth="4.500" /></> },
};

/** (What is drawn here for a project, so the desk can say so.) */
// eslint-disable-next-line react-refresh/only-export-components -- it belongs to the icons.
export const isDrawn = (slug: string) => Object.hasOwn(icons, slug);

export function AppIcon({ project: { slug, title, colour, icon }, size = 64 }: { project: Pick<Project, 'slug' | 'title' | 'colour' | 'icon'>; size?: number }) {
  const id = useId(), pictureAt = usePicture();
  const drawn = icon || !isDrawn(slug) ? undefined : icons[slug];
  return (
    <svg className="app-icon" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1">{drawn ? <><stop stopColor={drawn.from} /><stop offset="1" stopColor={drawn.to} /></> : <><stop stopColor={colour} /><stop offset="1" style={{ stopColor: `color-mix(in oklab, ${colour} 74%, #10122a)` }} /></>}</linearGradient>
        <clipPath id={id + 'c'}><rect width="64" height="64" rx="14.500" /></clipPath>
        {drawn && slug === 'pytri' && <><linearGradient id={id + 'r'} x1="32" y1="12" x2="32" y2="48" gradientUnits="userSpaceOnUse"><stop stopColor="#ff3b30" /><stop offset="1" stopColor="#ff3b30" stopOpacity="0" /></linearGradient><linearGradient id={id + 'b'} x1="12" y1="48" x2="42" y2="30" gradientUnits="userSpaceOnUse"><stop stopColor="#3478f6" /><stop offset="1" stopColor="#34e06a" /></linearGradient></>}
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="64" height="64" fill={`url(#${id}g)`} />
        {icon ? <image href={pictureAt(icon).src} width="64" height="64" preserveAspectRatio="xMidYMid slice" /> : slug === 'pytri' ? <><path d="M32 12l20 36H12z" fill={`url(#${id}b)`} /><path d="M32 12l20 36H12z" fill={`url(#${id}r)`} /></>
          : drawn ? drawn.art
            : <text x="32" y="44" textAnchor="middle" fill={white} fontSize="34" fontWeight="700">{[...title][0]?.toUpperCase()}</text>}
        <rect x=".5" y=".5" width="63" height="63" rx="14" fill="none" stroke="#000000" strokeOpacity=".1" />
      </g>
    </svg>
  );
}
