declare module 'virtual:garden-files' {
  /** The Garden's drawings: covers by note name (to their address), and the pictures notes can show. */
  const files: { covers: Record<string, string>; images: string[] };
  export default files;
}
