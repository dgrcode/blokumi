/** `text` in lower case and without diacritics, so that "Jamón" and "jamon" compare as equal. */
export function foldSearchText(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
