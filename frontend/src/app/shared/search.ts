/** lower case without diacritics: "Pěchota" and "pechota" find the same event, "sun tzu" finds "Sun Tzu Prime"; without
 * apostrophes (’ of a phone, ' of a keyboard) and with one kind of dash: "holy knights", "2025-2026" */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘]/g, '')
    .replace(/[–—]/g, '-')
    .toLowerCase()
    .trim();
}
