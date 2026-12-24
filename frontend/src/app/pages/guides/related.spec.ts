import { GuideCategory } from '../../core/i18n/i18n';
import { relatedGuides } from './related';

describe('relatedGuides', () => {
  const g = (slug: string, category: GuideCategory, specialty: '' | 'cavalry' | 'infantry' | 'garrison' = '') => ({
    slug,
    category,
    specialty,
  });
  // the list API order: category, then the admin's order
  const all = [
    g('how-to-pair-commanders', 'commanderi'),
    g('cavalry-pairs', 'commanderi', 'cavalry'),
    g('infantry-pairs', 'commanderi', 'infantry'),
    g('garrison-pairs', 'commanderi', 'garrison'),
    g('event-calendar', 'eventy'),
    g('mightiest-governor-mge', 'eventy'),
    g('ark-of-osiris', 'eventy'),
    g('kvk-preparation', 'eventy'),
    g('zaklady-vybavy', 'vybava'),
    g('cavalry-equipment', 'vybava', 'cavalry'),
    g('infantry-equipment', 'vybava', 'infantry'),
  ];
  const slugs = (current: ReturnType<typeof g>, max?: number) => relatedGuides(current, all, max).map((r) => r.slug);

  it('puts the same specialty first, then the same category in the API order', () => {
    expect(slugs(all[1])).toEqual(['cavalry-equipment', 'how-to-pair-commanders', 'infantry-pairs']);
    expect(slugs(all[9])).toEqual(['cavalry-pairs', 'zaklady-vybavy', 'infantry-equipment']);
  });

  it('never lists the guide itself and keeps at most `max`', () => {
    expect(slugs(all[1], 10)).not.toContain('cavalry-pairs');
    expect(slugs(all[1], 10)).toHaveLength(4);
    expect(slugs(all[1], 1)).toEqual(['cavalry-equipment']);
  });

  it('ranks a guide without a specialty by its category only', () => {
    // '' never matches another guide without a specialty in another category
    expect(slugs(all[5])).toEqual(['event-calendar', 'ark-of-osiris', 'kvk-preparation']);
    expect(slugs(all[0])).toEqual(['cavalry-pairs', 'infantry-pairs', 'garrison-pairs']);
  });

  it('leaves out guides with nothing in common', () => {
    const lonely = [g('tip', 'tipy'), ...all];
    expect(relatedGuides(lonely[0], lonely)).toEqual([]);
    // the same specialty is enough across categories
    expect(slugs(g('pary-pre-garrison-2', 'tipy', 'garrison'))).toEqual(['garrison-pairs']);
  });
});
