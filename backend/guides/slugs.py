"""The addresses of the guides were Slovak until 24. 12. 2026 (Gether: "prerob ich globálne na eng"). Old links live on in
Discord messages, in search engines and in the texts of guides written by hand, so an old slug still finds its guide: the
API returns it under the new address and the page answers with a 301. Only add rows here, never remove or change one –
migration 0022 renames the saved guides by this table."""

MOVED = {
    'ako-skladat-pary-commanderov': 'how-to-pair-commanders',
    'pary-pre-jazdu': 'cavalry-pairs',
    'pary-pre-pechotu': 'infantry-pairs',
    'pary-pre-lukostrelcov': 'archer-pairs',
    'pary-pre-siege': 'siege-pairs',
    'pary-pre-garrison': 'garrison-pairs',
    'pary-pre-rally': 'rally-pairs',
    'pary-leadership-a-mix': 'leadership-pairs',
    'pary-na-barbarov-a-pevnosti': 'barbarian-and-fort-pairs',
    'pary-pre-f2p-a-zaciatok': 'f2p-and-beginner-pairs',
    'pary-na-zber-surovin': 'gathering-pairs',
    'zaklady-vybavy-a-craftovania': 'equipment-and-crafting-basics',
    'vybava-pre-jazdu': 'cavalry-equipment',
    'vybava-pre-pechotu': 'infantry-equipment',
    'vybava-pre-lukostrelcov': 'archer-equipment',
    'vybava-pre-leadership': 'leadership-equipment',
    'najlepsie-doplnky': 'best-accessories',
    'vybava-pre-f2p': 'f2p-equipment',
    'kalendar-eventov': 'event-calendar',
    'priprava-na-kvk': 'kvk-preparation',
    'nove-eventy-2025-2026': 'new-events-2025-2026',
    'speedupy-za-nepotrebne-siege': 'speedups-from-spare-siege-units',
    'maximum-speedupov-z-fortov': 'maximum-speedups-from-forts',
    'speedupy-na-one-mans-trash': 'one-mans-trash-speedups',
    't4-na-zasobu': 'stockpile-t4-troops',
    'narodeninovy-balik-lilith-pass': 'lilith-pass-birthday-pack',
    'nastavenia-boja-bez-misklikov': 'battle-settings-without-misclicks',
    'skryte-pity-vo-vybave-a-armamentoch': 'hidden-pity-in-equipment-and-armaments',
    'arms-training-vyssie-skore': 'arms-training-higher-score',
    'armament-skusobne-rerolly': 'armament-test-rerolls',
    'pred-migraciou': 'before-migration',
    'speedupy-ktore-hraci-prehliadaju': 'overlooked-speedups',
    'armady-na-zber': 'gathering-marches',
    'reset-commandera': 'commander-reset',
}


def published(guides, slug: str):
    """The published guide on this address, also on its old one; None without one."""
    guides = guides.filter(is_published=True)
    return guides.filter(slug=slug).first() or (guides.filter(slug=MOVED[slug]).first() if slug in MOVED else None)
