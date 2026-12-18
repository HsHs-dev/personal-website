declare module 'virtual:garden-files' {
  /** The Garden's drawings: covers by note name (to their address), the pictures notes can show, and
   *  link previews drawn whole for a note, by note name. */
  const files: { covers: Record<string, string>; images: string[]; previews: Record<string, string> };
  export default files;
}
