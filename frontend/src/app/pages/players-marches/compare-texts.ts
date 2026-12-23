import type { Lang } from '../../core/i18n/langs';

/** Texts of the comparison of two marches – out of the dictionaries, loaded with the dialog */
export const COMPARE_TEXTS: Record<Lang, { title: string; mine: string; same: string; expertise: string }> = {
  sk: { title: 'Porovnanie marchov', mine: 'Môj march', same: 'rovnaké', expertise: 'expertise' },
  cs: { title: 'Porovnání marchů', mine: 'Můj march', same: 'stejné', expertise: 'expertise' },
  en: { title: 'Marches compared', mine: 'My march', same: 'the same', expertise: 'expertise' },
};
