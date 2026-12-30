/**
 * Parses the text of a number field. Accepts digits with one dot or one comma,
 * for example "14", "14,5" or ".5". Returns undefined for any other text,
 * which includes an empty or a negative input.
 */
export function parseDraftNumber(value: string) {
  const trimmed = value.trim().replace(',', '.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return undefined;
  return Number(trimmed);
}
