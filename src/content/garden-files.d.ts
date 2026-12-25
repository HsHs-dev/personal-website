declare module 'virtual:garden-files' {
  /** The Garden's drawings: covers by note name (to their address), the pictures notes can show, and
   *  link previews drawn whole for a note, by note name. */
  const files: { covers: Record<string, string>; images: string[]; previews: Record<string, string> };
  export default files;
}
declare module '*/content/about.md' {
  /** The About room, read from its file (scripts/about.ts). */
  const about: import('./aboutModel').About;
  export default about;
}
declare module 'virtual:pictures' {
  /** The pictures of the Work room and the Garden by address: how large they are, and the recording that belongs to one (scripts/pictures.ts). */
  const pictures: Record<string, { width: number; height: number; moving?: string } | undefined>;
  export default pictures;
}
declare module 'virtual:house-record' {
  const record: import('../../scripts/record').HouseRecord | null;
  export default record;
}
