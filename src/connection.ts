/**
 * Whether to fetch things nobody has asked for yet, such as the hall's 3D while a project is being read. Not on
 * a data saver, and not where the browser measures a connection of 3G or slower. Firefox and Safari don't say,
 * so there the answer is yes.
 */
export function canFetchAhead(connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection): boolean {
  return !connection?.saveData && !/^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? '');
}
