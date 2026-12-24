import type { Troop } from './model';

/**
 * Every commander a march may name, by troop type – the same list as `_TROOPS` in backend/guides/roster.py (a new
 * commander goes into both). Leadership commanders and gatherers
 * (integration) fight with the troops of the other one.
 */
export const ROSTER: Record<Troop | 'engineering' | 'leadership' | 'integration', readonly string[]> = {
  cavalry: [
    'Achilles', 'Alexander Nevsky', 'Arthur Pendragon', 'Attila', 'Baibars', 'Belisarius', 'Belisarius Prime',
    'Bertrand du Guesclin', 'Cao Cao', 'Chandragupta Maurya', 'David IV', 'Gang Gamchan', 'Genghis Khan', 'Huo Qubing',
    'Ivan IV', 'Jadwiga', 'Jan Žižka', 'Joan of Arc Prime', 'Justinian I', 'Minamoto', 'Pelagius', 'Saladin', 'Subutai',
    'Takeda Shingen', 'William I', 'William Marshal', 'Xiang Yu',
  ],
  infantry: [
    'Alexander the Great', 'Bai Qi', 'Bjorn Ironside', 'Charles Martel', 'Cheok Jun-gyeong', 'Constantine I',
    'Flavius Aetius', 'Gorgo', 'Guan Yu', 'Harald Sigurdsson', 'Ivar the Boneless', "K'inich Janaab' Pakal",
    'Leonidas I', 'Liu Che', 'Ragnar Lodbrok Prime', 'Richard', 'Sargon the Great', 'Scipio Aemilianus',
    'Scipio Africanus Prime', 'Selim I', 'Sun Tzu', 'Sun Tzu Prime', 'Tariq ibn Ziyad', 'Tokugawa Ieyasu',
    'William Wallace', 'Yi To', 'Zenobia',
  ],
  archer: [
    'Alp Arslan', 'Amanitore', 'Artemisia I', 'Ashurbanipal', 'Boudica Prime', 'Choe Yeong', 'Cleopatra Prime',
    'Cyrus the Great', 'Dido', 'Edward of Woodstock', 'El Cid', 'Gilgamesh', 'Hayam Wuruk', 'Henry V', 'Hermann Prime',
    'Imhotep', 'Nebuchadnezzar II', 'Qin Shi Huang', 'Ramesses II', 'Shajar al-Durr', 'Shapur I', "Siyaj K'ak'",
    'Tomyris', 'Yi Seong-Gye', 'Zhuge Liang',
  ],
  leadership: [
    'Aethelflaed', 'Charlemagne', 'Hannibal Barca', 'Hector', 'Heraclius', 'Honda Tadakatsu', 'Julius Caesar Prime',
    'Lu Bu', 'Matthias I', 'Moctezuma I', 'Philip II', 'Suleiman I', 'Theodora', 'Trajan', 'Vercingetorix',
    'Yi Sun-sin',
  ],
  engineering: [
    'Afonso de Albuquerque', 'Archimedes', 'Babur', 'Elizabeth I', 'Gajah Mada', 'Gonzalo de Cordoba', 'John Hunyadi',
    'Margaret I', 'Mary I', 'Stephen III',
  ],
  integration: [
    'Boudica', 'Casimir III', 'Constance', 'Joan of Arc', 'Lohar', 'Matilda of Flanders', 'Pepin III', 'Seondeok',
    'Yahya ibn Khalid',
  ],
};
