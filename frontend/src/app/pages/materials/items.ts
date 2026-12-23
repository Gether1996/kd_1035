import { Cost } from './model';

export type Slot = 'weapon' | 'helmet' | 'chest' | 'gloves' | 'legs' | 'boots' | 'accessory';
export const SLOTS: readonly Slot[] = ['weapon', 'helmet', 'chest', 'gloves', 'legs', 'boots', 'accessory'];

export interface Item {
  /** the id in backend/guides/armory.json */
  id: string;
  name: string;
  slot: Slot;
  cost: Cost;
  /** gold to craft it, in millions */
  gold: number;
}

const item = (slot: Slot, id: string, name: string, leather: number, iron: number, ebony: number, gold: number): Item => ({
  id,
  name,
  slot,
  cost: { leather, iron, ebony, bone: 0 },
  gold,
});

/**
 * Legendary equipment whose cost two sources give the same: Codex Helper's crafting calculator (read 24. 12. 2026) and
 * Rise of Kingdoms Guides (2. 1. 2026) or RoK Hub (27. 11. 2026). Pieces with one source only (KvK weapons and helmets,
 * the Glorious Goddess and Wolf sets, Karuak's War Drums, Seth's Call…) or two that differ are left out: the player
 * types what the game shows.
 */
export const ITEMS: readonly Item[] = [
  item('weapon', 'shield-of-the-eternal-empire', 'Shield of the Eternal Empire', 15, 60, 15, 20),
  // Rise of Kingdoms Guides calls it "Rifle of the Hellish Wasteland"
  item('weapon', 'lance-of-the-hellish-wasteland', 'Lance of the Hellish Wasteland', 60, 15, 15, 20),
  item('helmet', 'gold-helm-of-the-eternal-empire', 'Gold Helm of the Eternal Empire', 10, 40, 10, 20),
  item('helmet', 'dragons-breath-helm', "Dragon's Breath Helm", 10, 10, 40, 20),
  item('helmet', 'war-helm-of-the-hellish-wasteland', 'War Helm of the Hellish Wasteland', 40, 10, 10, 20),
  item('chest', 'hope-cloak', 'Hope Cloak', 10, 40, 10, 15),
  item('chest', 'shadow-legions-retribution', "Shadow Legion's Retribution", 40, 10, 10, 15),
  item('chest', 'the-milky-way', 'The Milky Way', 10, 10, 40, 15),
  item('chest', 'plate-of-the-eternal-empire', 'Plate of the Eternal Empire', 10, 40, 10, 20),
  item('chest', 'heavy-armor-of-the-hellish-wasteland', 'Heavy Armor of the Hellish Wasteland', 40, 10, 10, 20),
  item('chest', 'dragons-breath-plate', "Dragon's Breath Plate", 10, 10, 40, 20),
  item('gloves', 'sacred-grips', 'Sacred Grips', 0, 30, 10, 15),
  item('gloves', 'ians-choice', "Ian's Choice", 10, 0, 30, 15),
  item('gloves', 'vambraces-of-the-eternal-empire', 'Vambraces of the Eternal Empire', 10, 30, 0, 20),
  item('gloves', 'armband-of-the-hellish-wasteland', 'Armband of the Hellish Wasteland', 30, 0, 10, 20),
  item('gloves', 'dragons-breath-vambraces', "Dragon's Breath Vambraces", 0, 10, 30, 20),
  item('legs', 'ash-of-the-dawn', 'Ash of the Dawn', 40, 10, 10, 15),
  item('legs', 'greaves-of-the-eternal-empire', 'Greaves of the Eternal Empire', 10, 40, 10, 20),
  item('legs', 'tassets-of-the-hellish-wasteland', 'Tassets of the Hellish Wasteland', 40, 10, 10, 20),
  item('legs', 'dragons-breath-tassets', "Dragon's Breath Tassets", 10, 10, 40, 20),
  item('boots', 'shios-return', "Shio's Return", 0, 30, 10, 15),
  item('boots', 'mountain-crushers', 'Mountain Crushers', 30, 0, 10, 15),
  item('boots', 'sturdy-boots-of-the-eternal-empire', 'Sturdy Boots of the Eternal Empire', 10, 30, 0, 20),
  item('boots', 'boots-of-the-hellish-wasteland', 'Boots of the Hellish Wasteland', 30, 0, 10, 20),
  item('accessory', 'horn-of-fury', 'Horn of Fury', 40, 40, 40, 50),
  item('accessory', 'ring-of-doom', 'Ring of Doom', 40, 40, 40, 50),
  item('accessory', 'vengeance', 'Vengeance', 40, 40, 40, 50),
  item('accessory', 'greatest-glory', 'Greatest Glory', 40, 40, 40, 50),
  item('accessory', 'pendant-of-eternal-night', 'Pendant of Eternal Night', 40, 40, 40, 50),
  item('accessory', 'scolas-lucky-coin', "Scolas' Lucky Coin", 40, 40, 40, 50),
];
