import { commanderKey } from '../../core/commander-index';
import { HIDDEN_COMMANDERS } from '../../core/hidden-commanders';
import { fold } from '../../shared/search';
import { ROSTER } from '../skins/roster';

const plain = (text: string) => fold(text).replace(/['’]/g, '');

/**
 * A real commander the player looked for and the tools do not offer: left out on purpose (`hidden`), or without a pair
 * in our guides yet. Without this a right name would be called a typo. `typed` from three letters, the start of any
 * word; without it the key from the address.
 */
export function absent(typed: string, key?: string): { name: string; hidden: boolean } | undefined {
  const query = plain(typed).trim();
  const fits = (name: string) => (query ? query.length > 2 && ` ${plain(name)}`.includes(` ${query}`) : commanderKey(name) === key);
  const hidden = [...HIDDEN_COMMANDERS].find(fits);
  const name = hidden ?? Object.values(ROSTER).flat().find(fits);
  return name ? { name, hidden: !!hidden } : undefined;
}
