import type { Exercise, Gear } from './types';

/** Mitgelieferte Übungen. Gleiche `movement` = gleichwertig und untereinander austauschbar. */
export type CatalogExercise = Omit<Exercise, 'updatedAt'>;

export const GEARS: { id: Gear; label: string }[] = [
  { id: 'hanteln', label: 'Hanteln' }, { id: 'baender', label: 'Bänder' },
  { id: 'eigengewicht', label: 'Eigengewicht' }, { id: 'laufband', label: 'Laufband' },
];
export const AREAS = ['Beine', 'Brust', 'Rücken', 'Schultern', 'Arme', 'Rumpf', 'Ausdauer', 'Ausgleich'];

/** Bezeichnungen der Bewegungen für die Gegenüberstellung. */
export const MOVEMENTS: Record<string, string> = {
  kniebeuge: 'Kniebeuge', hueftbeuge: 'Hüftbeuge', bruecke: 'Beckenheben', ausfall: 'Ausfallschritt', waden: 'Wadenheben',
  druecken: 'Brust drücken', rudern: 'Rudern', hintere: 'Hintere Schulter', ueberkopf: 'Über Kopf drücken', seitheben: 'Seitlich heben',
  bizeps: 'Arme beugen', trizeps: 'Arme strecken', rumpfvorn: 'Vorderer Rumpf', rumpfseite: 'Seitlicher Rumpf', ausdauer: 'Ausdauer',
};

const ex = (id: string, movement: string, area: string, gear: Gear, tools: string, name: string, unit: Exercise['unit'], target: number, art: [string, string], steps: string, watch: string): CatalogExercise =>
  ({ id, movement, area, gear, tools, name, unit, target, art, steps: steps.split('|'), watch });

// Bilder: siehe src/ui/Figure.tsx (Winkel der Gliedmaßen, dahinter Hilfsmittel).
const STAND = '-90 90 90';
const HOCKE = '-62 8 112';
const LIEGE = '180 -50 72';

export const CATALOG: CatalogExercise[] = [
  // Beine
  ex('kniebeuge-kh', 'kniebeuge', 'Beine', 'hanteln', 'Kurzhantel', 'Goblet-Kniebeuge', 'wdh', 10, [`${STAND} 80 -55 kh`, `${HOCKE} 80 -55 kh`],
    'Halte eine Kurzhantel senkrecht mit beiden Händen vor der Brust.|Stell die Füße schulterbreit, die Zehen zeigen leicht nach außen.|Schieb den Po nach hinten und unten, als würdest du dich setzen.|Drück dich über die ganze Fußsohle wieder hoch.', 'Die Knie zeigen in Richtung der Zehen und fallen nicht nach innen.'),
  ex('kniebeuge-band', 'kniebeuge', 'Beine', 'baender', 'Langes Band', 'Kniebeuge mit Band', 'wdh', 12, [`${STAND} 60 -80 fussband`, `${HOCKE} 60 -80 fussband`],
    'Stell dich mittig auf das Band, Füße schulterbreit.|Halte die Enden auf Schulterhöhe, die Ellbogen zeigen nach vorn.|Geh kontrolliert in die Hocke.|Drück dich gegen den Zug des Bandes wieder hoch.', 'Das Band liegt fest unter der ganzen Sohle, damit es nicht wegrutscht.'),
  ex('kniebeuge', 'kniebeuge', 'Beine', 'eigengewicht', '', 'Kniebeuge', 'wdh', 12, [`${STAND} 90 90`, `${HOCKE} 0 0`],
    'Stell die Füße schulterbreit, die Zehen zeigen leicht nach außen.|Streck die Arme nach vorn und schieb den Po nach hinten.|Geh so tief, wie dein Rücken gerade bleibt.|Drück dich über die ganze Fußsohle wieder hoch.', 'Die Fersen bleiben am Boden, die Knie fallen nicht nach innen.'),
  ex('hueft-sz', 'hueftbeuge', 'Beine', 'hanteln', 'SZ-Hantel oder Kurzhanteln', 'Rumänisches Kreuzheben', 'wdh', 10, [`${STAND} 90 90 sz`, '-18 78 98 90 90 sz'],
    'Steh hüftbreit und halte die Hantel vor den Oberschenkeln.|Beug die Knie leicht und schieb den Po weit nach hinten.|Führ die Hantel nah an den Beinen bis unter die Knie.|Schieb die Hüfte nach vorn, bis du wieder aufrecht stehst.', 'Der Rücken bleibt die ganze Zeit gerade. Geh nur so tief, wie das klappt.'),
  ex('hueft-band', 'hueftbeuge', 'Beine', 'baender', 'Langes Band', 'Kreuzheben mit Band', 'wdh', 12, [`${STAND} 90 90 fussband`, '-18 78 98 90 90 fussband'],
    'Stell dich hüftbreit auf das Band und fass es kurz.|Schieb den Po nach hinten, der Oberkörper kommt nach vorn.|Spann den Po an und richte dich gegen den Zug auf.|Lass das Band langsam wieder nach.', 'Die Bewegung kommt aus der Hüfte, nicht aus dem Rücken.'),
  ex('hueft-frei', 'hueftbeuge', 'Beine', 'eigengewicht', '', 'Standwaage', 'wdh', 8, [`${STAND} 90 90`, '-12 88 92 90 90 / 172 172 90 90'],
    'Steh auf einem Bein, das Knie ist leicht gebeugt.|Kipp den Oberkörper nach vorn und streck das andere Bein nach hinten.|Halte kurz, wenn Rücken und Bein eine Linie bilden.|Richte dich langsam auf. Nach dem Satz wechselst du das Bein.', 'Halt dich zu Beginn an einer Wand oder der Bank fest.'),
  ex('bruecke-kh', 'bruecke', 'Beine', 'hanteln', 'Kurzhantel und Bank', 'Hüftheben an der Bank', 'wdh', 12, ['-150 -35 95 20 10 huefthantel schulterbank', '180 0 90 25 0 huefthantel schulterbank'],
    'Lehn die Schulterblätter an die lange Seite der Bank, die Bank steht rutschfest.|Leg die Hantel auf die Hüfte und halte sie mit beiden Händen.|Drück die Hüfte hoch, bis Oberkörper und Oberschenkel eine Linie bilden.|Halte kurz und senk die Hüfte langsam ab.', 'Kein Hohlkreuz: Spann den Bauch an und stopp auf Höhe der Knie.'),
  ex('bruecke-band', 'bruecke', 'Beine', 'baender', 'Kurzes Band über den Knien', 'Beckenheben mit Band', 'wdh', 15, [`${LIEGE} 0 0 knieband`, '155 -25 90 8 0 knieband'],
    'Leg dich auf den Rücken und stell die Füße auf, das Band sitzt über den Knien.|Drück die Knie leicht nach außen gegen das Band.|Heb das Becken, bis Oberkörper und Oberschenkel eine Linie bilden.|Halte zwei Sekunden und senk langsam ab.', 'Die Knie bleiben die ganze Zeit hüftbreit.'),
  ex('bruecke', 'bruecke', 'Beine', 'eigengewicht', '', 'Beckenheben', 'wdh', 15, [`${LIEGE} 0 0`, '155 -25 90 8 0'],
    'Leg dich auf den Rücken und stell die Füße hüftbreit auf.|Spann Po und Bauch an.|Heb das Becken, bis Oberkörper und Oberschenkel eine Linie bilden.|Halte zwei Sekunden und senk langsam ab.', 'Drück über die Fersen. Zu leicht? Dann mach es einbeinig.'),
  ex('ausfall-kh', 'ausfall', 'Beine', 'hanteln', 'Zwei Kurzhanteln', 'Ausfallschritt mit Hanteln', 'wdh', 10, [`${STAND} 90 90 kh`, '-90 10 90 90 90 / 100 172 90 90 kh'],
    'Steh aufrecht, in jeder Hand eine Kurzhantel.|Mach einen großen Schritt nach hinten.|Senk das hintere Knie bis kurz über den Boden.|Drück dich mit dem vorderen Bein zurück. Danach ist die andere Seite dran.', 'Der Oberkörper bleibt aufrecht, das vordere Knie steht über dem Fuß.'),
  ex('ausfall-band', 'ausfall', 'Beine', 'baender', 'Langes Band', 'Ausfallschritt mit Band', 'wdh', 10, ['-90 60 92 60 -80 / 118 128 60 -80 fussband', '-90 10 90 60 -80 / 100 172 60 -80 fussband'],
    'Stell den vorderen Fuß auf das Band, der andere steht weit hinten.|Halte die Enden auf Schulterhöhe.|Senk das hintere Knie gerade nach unten.|Drück dich gegen den Zug hoch. Nach dem Satz wechselst du die Seite.', 'Die Füße bleiben während des Satzes stehen.'),
  ex('ausfall', 'ausfall', 'Beine', 'eigengewicht', '', 'Ausfallschritt rückwärts', 'wdh', 10, [`${STAND} 90 90`, '-90 10 90 90 90 / 100 172 90 90'],
    'Steh aufrecht mit hüftbreiten Füßen.|Mach einen großen Schritt nach hinten.|Senk das hintere Knie bis kurz über den Boden.|Drück dich mit dem vorderen Bein zurück und wechsle die Seite.', 'Setz die Füße hüftbreit auf, nicht auf einer Linie. So stehst du sicherer.'),
  ex('waden-kh', 'waden', 'Beine', 'hanteln', 'Zwei Kurzhanteln', 'Wadenheben mit Hanteln', 'wdh', 15, [`${STAND} 90 90 kh`, `${STAND} 90 90 zehen kh`],
    'Steh hüftbreit, in jeder Hand eine Kurzhantel.|Drück dich langsam auf die Fußballen.|Halte oben eine Sekunde.|Senk die Fersen langsam wieder ab.', 'Kein Schwung: hoch und runter gleich langsam.'),
  ex('waden-band', 'waden', 'Beine', 'baender', 'Langes Band', 'Wadenstrecken im Sitzen', 'wdh', 15, ['-90 0 0 30 0 fusshoch fussband', '-90 0 0 30 0 fussvor fussband'],
    'Setz dich auf den Boden und streck die Beine aus.|Leg das Band um die Fußballen und halte die Enden.|Drück die Zehen gegen das Band nach vorn.|Lass die Füße langsam zurückkommen.', 'Das Band sitzt fest auf den Ballen, damit es nicht abrutscht.'),
  ex('waden', 'waden', 'Beine', 'eigengewicht', '', 'Wadenheben', 'wdh', 15, [`${STAND} 90 90`, `${STAND} 90 90 zehen`],
    'Steh hüftbreit neben einer Wand, um dich abzustützen.|Drück dich langsam auf die Fußballen.|Halte oben eine Sekunde.|Senk die Fersen langsam ab.', 'Zu leicht? Dann stell dich auf ein Bein.'),
  // Brust
  ex('druecken-kh', 'druecken', 'Brust', 'hanteln', 'Zwei Kurzhanteln und Bank', 'Bankdrücken mit Kurzhanteln', 'wdh', 10, ['180 32 90 45 -90 bank kh', '180 32 90 -90 -90 bank kh'],
    'Leg dich auf die Bank, die Füße stehen fest am Boden.|Halte die Hanteln neben der Brust, die Handgelenke sind gerade.|Drück die Hanteln nach oben, bis die Arme fast gestreckt sind.|Senk sie langsam wieder neben die Brust.', 'Zieh die Schulterblätter zusammen und lass sie auf der Bank.'),
  ex('druecken-band', 'druecken', 'Brust', 'baender', 'Langes Band', 'Brustdrücken mit Band', 'wdh', 12, [`${STAND} 125 0 rueckenband`, `${STAND} 0 0 rueckenband`],
    'Leg das Band hinter dem Rücken unter den Achseln entlang.|Halte die Enden neben der Brust.|Drück die Hände nach vorn, bis die Arme fast gestreckt sind.|Führ sie langsam zurück.', 'Steh stabil mit einem Fuß vorn und zieh die Schultern nicht hoch.'),
  ex('druecken', 'druecken', 'Brust', 'eigengewicht', '', 'Liegestütz', 'wdh', 8, ['-19 160 160 90 90', '-5 175 175 189 90'],
    'Stütz die Hände etwas breiter als die Schultern auf.|Bilde vom Kopf bis zu den Fersen eine gerade Linie.|Senk die Brust bis kurz über den Boden.|Drück dich wieder hoch.', 'Zu schwer? Stütz die Hände auf die Bank oder setz die Knie ab.'),
  // Rücken
  ex('rudern-kh', 'rudern', 'Rücken', 'hanteln', 'Kurzhantel und Bank', 'Einarmiges Rudern', 'wdh', 10, ['-10 88 92 90 90 / 88 92 90 90 stuetzbank kh1', '-10 88 92 200 90 / 88 92 90 90 stuetzbank kh1'],
    'Stütz eine Hand auf die Bank, der Rücken ist gerade.|Lass die Hantel mit gestrecktem Arm hängen.|Zieh den Ellbogen nah am Körper nach hinten oben.|Senk die Hantel langsam. Nach dem Satz wechselst du die Seite.', 'Dreh den Oberkörper nicht mit, die Schulter bleibt tief.'),
  ex('rudern-band', 'rudern', 'Rücken', 'baender', 'Langes Band', 'Rudern im Sitzen mit Band', 'wdh', 12, ['-90 0 0 32 5 fussband', '-90 0 0 125 0 fussband'],
    'Setz dich mit gestreckten Beinen hin und leg das Band um die Füße.|Halte die Enden mit gestreckten Armen, sitz aufrecht.|Zieh die Hände zum Bauch und die Schulterblätter zusammen.|Lass das Band langsam nach.', 'Der Oberkörper bleibt ruhig. Prüf das Band vorher auf Risse.'),
  ex('rudern-frei', 'rudern', 'Rücken', 'eigengewicht', '', 'Rudern in Bauchlage', 'wdh', 12, ['0 180 180 0 0', '-12 180 180 200 -20'],
    'Leg dich auf den Bauch und streck die Arme nach vorn.|Heb Brust und Arme leicht vom Boden.|Zieh die Ellbogen nach hinten zu den Rippen.|Streck die Arme wieder nach vorn und leg dich ab.', 'Schau zum Boden, damit der Nacken lang bleibt. Diese Variante ist leichter als mit Gewicht.'),
  ex('hintere-kh', 'hintere', 'Rücken', 'hanteln', 'Zwei leichte Kurzhanteln', 'Vorgebeugtes Seitheben', 'wdh', 12, ['vorn 88 88 88 90 gebeugt kh', 'vorn 8 8 88 90 gebeugt kh'],
    'Beug dich mit geradem Rücken nach vorn, die Knie sind leicht gebeugt.|Lass die Hanteln unter den Schultern hängen.|Führ die Arme seitlich nach oben bis auf Schulterhöhe.|Senk sie langsam wieder ab.', 'Nimm wenig Gewicht und arbeite ohne Schwung.'),
  ex('hintere-band', 'hintere', 'Rücken', 'baender', 'Band', 'Band auseinanderziehen', 'wdh', 15, ['vorn 35 110 88 90 handband', 'vorn 0 0 88 90 handband'],
    'Steh aufrecht und halte das Band schulterbreit vor der Brust.|Zieh das Band mit fast gestreckten Armen auseinander.|Halte kurz, wenn die Arme seitlich zeigen.|Führ die Hände langsam zurück.', 'Zieh die Schulterblätter zusammen und lass die Schultern unten.'),
  ex('hintere-frei', 'hintere', 'Rücken', 'eigengewicht', '', 'T-Heben in Bauchlage', 'wdh', 12, ['0 180 180 5 0', '-10 180 180 -25 -25'],
    'Leg dich auf den Bauch, die Arme zeigen seitlich wie ein T.|Dreh die Daumen nach oben.|Heb die Arme und die Brust leicht vom Boden.|Halte zwei Sekunden und senk langsam ab.', 'Die Kraft kommt zwischen den Schulterblättern, nicht aus dem Nacken.'),
  // Schultern
  ex('ueberkopf-kh', 'ueberkopf', 'Schultern', 'hanteln', 'Zwei Kurzhanteln', 'Schulterdrücken mit Hanteln', 'wdh', 10, ['vorn 35 -90 88 90 kh', 'vorn -75 -90 88 90 kh'],
    'Steh oder sitz aufrecht, die Hanteln sind auf Schulterhöhe.|Spann Bauch und Po an.|Drück die Hanteln nach oben, bis die Arme fast gestreckt sind.|Senk sie langsam auf Schulterhöhe.', 'Kein Hohlkreuz. Wenn du dich zurücklehnst, nimm weniger Gewicht.'),
  ex('ueberkopf-band', 'ueberkopf', 'Schultern', 'baender', 'Langes Band', 'Schulterdrücken mit Band', 'wdh', 12, ['vorn 35 -90 85 90 fussband', 'vorn -75 -90 85 90 fussband'],
    'Stell dich mittig auf das Band.|Halte die Enden auf Schulterhöhe.|Drück die Hände nach oben, bis die Arme fast gestreckt sind.|Führ sie langsam zurück.', 'Das Band liegt fest unter beiden Füßen, die Rippen bleiben unten.'),
  ex('ueberkopf', 'ueberkopf', 'Schultern', 'eigengewicht', '', 'Pike-Liegestütz', 'wdh', 6, ['42 112 112 45 45', '55 112 112 10 90'],
    'Geh in den Liegestütz und schieb den Po weit nach oben.|Der Kopf ist zwischen den Armen, der Blick geht zu den Füßen.|Beug die Ellbogen und senk den Kopf Richtung Boden.|Drück dich wieder hoch.', 'Beweg dich langsam. Der Kopf berührt den Boden höchstens ganz leicht.'),
  ex('seitheben-kh', 'seitheben', 'Schultern', 'hanteln', 'Zwei leichte Kurzhanteln', 'Seitheben mit Hanteln', 'wdh', 12, ['vorn 85 88 88 90 kh', 'vorn 5 5 88 90 kh'],
    'Steh aufrecht, die Hanteln hängen neben dir.|Beug die Ellbogen leicht.|Heb die Arme seitlich bis auf Schulterhöhe.|Senk sie langsam wieder ab.', 'Zieh die Schultern nicht zu den Ohren.'),
  ex('seitheben-band', 'seitheben', 'Schultern', 'baender', 'Langes Band', 'Seitheben mit Band', 'wdh', 12, ['vorn 85 88 85 90 fussband', 'vorn 5 5 85 90 fussband'],
    'Stell dich auf das Band und nimm in jede Hand ein Ende.|Beug die Ellbogen leicht.|Heb die Arme seitlich bis auf Schulterhöhe.|Lass das Band langsam nach.', 'Zu schwer? Stell dich nur mit einem Fuß auf das Band.'),
  ex('seitheben', 'seitheben', 'Schultern', 'eigengewicht', 'Türrahmen', 'Seitdrücken im Türrahmen', 'sek', 20, ['vorn 80 85 88 90 tuer', 'vorn 55 60 88 90 tuer'],
    'Stell dich in einen Türrahmen, die Arme hängen locker.|Drück die Handrücken seitlich gegen den Rahmen.|Halte den Druck und atme ruhig weiter.|Löse langsam.', 'Steigere den Druck langsam und press nicht mit angehaltenem Atem.'),
  // Arme
  ex('bizeps-sz', 'bizeps', 'Arme', 'hanteln', 'SZ-Hantel', 'SZ-Curls', 'wdh', 10, [`${STAND} 90 85 sz`, `${STAND} 90 -55 sz`],
    'Steh aufrecht und greif die SZ-Hantel an den schrägen Stellen.|Halte die Ellbogen dicht am Körper.|Beug die Arme und führ die Hantel zu den Schultern.|Senk sie langsam, bis die Arme fast gestreckt sind.', 'Hol keinen Schwung aus dem Rücken.'),
  ex('bizeps-kh', 'bizeps', 'Arme', 'hanteln', 'Zwei Kurzhanteln', 'Kurzhantel-Curls', 'wdh', 10, [`${STAND} 90 85 kh`, `${STAND} 90 -55 kh`],
    'Steh aufrecht, in jeder Hand eine Kurzhantel.|Dreh die Handflächen nach vorn.|Beug die Arme und führ die Hanteln zu den Schultern.|Senk sie langsam wieder ab.', 'Die Ellbogen bleiben an derselben Stelle.'),
  ex('bizeps-band', 'bizeps', 'Arme', 'baender', 'Langes Band', 'Curls mit Band', 'wdh', 12, [`${STAND} 90 80 fussband`, `${STAND} 90 -55 fussband`],
    'Stell dich auf das Band und nimm die Enden.|Halte die Ellbogen dicht am Körper.|Zieh die Hände zu den Schultern.|Lass das Band langsam nach.', 'Halte die Handgelenke gerade.'),
  ex('bizeps', 'bizeps', 'Arme', 'eigengewicht', 'Handtuch', 'Handtuch-Curl', 'wdh', 10, ['-90 90 90 90 60 / 55 95 90 60 beinband', '-90 90 90 100 -5 / 5 95 100 -5 beinband'],
    'Lehn dich mit dem Rücken an eine Wand.|Leg ein Handtuch unter einen Oberschenkel und halte beide Enden.|Zieh das Bein mit den Armen nach oben, das Bein drückt dagegen.|Lass langsam nach. Nach dem Satz wechselst du das Bein.', 'Du bestimmst mit dem Bein, wie schwer es wird.'),
  ex('trizeps-sz', 'trizeps', 'Arme', 'hanteln', 'SZ-Hantel und Bank', 'Stirndrücken mit SZ-Hantel', 'wdh', 10, ['180 32 90 -90 -90 bank sz', '180 32 90 -95 165 bank sz'],
    'Leg dich auf die Bank und streck die Arme über der Brust.|Halte die Oberarme ruhig.|Beug nur die Ellbogen und senk die Hantel langsam hinter die Stirn.|Streck die Arme wieder.', 'Beginn leicht und sichere die Gewichte mit Verschlüssen.'),
  ex('trizeps-band', 'trizeps', 'Arme', 'baender', 'Langes Band', 'Armstrecken über Kopf', 'wdh', 12, [`${STAND} -80 130 fussband`, `${STAND} -88 -88 fussband`],
    'Stell dich hinten auf das Band und führ es hinter dem Rücken hoch.|Halte die Hände hinter dem Kopf, die Ellbogen zeigen nach oben.|Streck die Arme nach oben.|Beug sie langsam wieder.', 'Die Ellbogen bleiben eng am Kopf.'),
  ex('trizeps', 'trizeps', 'Arme', 'eigengewicht', '', 'Enger Liegestütz', 'wdh', 6, ['-19 160 160 90 90', '-5 175 175 189 88'],
    'Stütz die Hände direkt unter den Schultern auf.|Spann Bauch und Po an.|Senk dich ab, die Ellbogen bleiben eng am Körper.|Drück dich wieder hoch.', 'Zu schwer? Dann setz die Knie ab.'),
  // Rumpf
  ex('kaefer-kh', 'rumpfvorn', 'Rumpf', 'hanteln', 'Leichte Kurzhantel', 'Toter Käfer mit Hantel', 'wdh', 10, ['180 -90 0 -90 -90 kh', '180 -18 -8 205 205 / -90 0 205 205 kh'],
    'Leg dich auf den Rücken und halte die Hantel über der Brust.|Heb die Beine, Hüfte und Knie sind im rechten Winkel.|Führ die Hantel hinter den Kopf und streck dabei ein Bein aus.|Komm zurück und wechsle das Bein.', 'Der untere Rücken bleibt am Boden. Hebt er ab, streck das Bein weniger weit.'),
  ex('kaefer-band', 'rumpfvorn', 'Rumpf', 'baender', 'Band', 'Toter Käfer mit Band', 'wdh', 10, ['180 -90 0 -90 -90 fussband', '180 -18 -8 -90 -90 / -90 0 -90 -90 fussband'],
    'Leg dich auf den Rücken und leg das Band um beide Füße.|Halte die Enden mit gestreckten Armen über der Brust.|Streck ein Bein gegen den Zug langsam aus.|Komm zurück und wechsle das Bein.', 'Der untere Rücken bleibt am Boden.'),
  ex('stuetz', 'rumpfvorn', 'Rumpf', 'eigengewicht', '', 'Unterarmstütz', 'sek', 30, ['2 130 180 90 0', '-12 168 168 90 0'],
    'Stütz dich auf die Unterarme, die Ellbogen sind unter den Schultern.|Streck die Beine und stell die Zehen auf.|Spann Bauch und Po an, bis der Körper eine Linie bildet.|Halte und atme ruhig weiter.', 'Die Hüfte hängt nicht durch. Lieber kürzer und sauber halten.'),
  ex('seitneigen-kh', 'rumpfseite', 'Rumpf', 'hanteln', 'Kurzhantel', 'Seitneigen mit Hantel', 'wdh', 12, ['vorn 88 90 88 90 neige14 kh1', 'vorn 88 90 88 90 neige-8 kh1'],
    'Steh hüftbreit, eine Hand hält die Kurzhantel.|Neig dich langsam zur Seite der Hantel.|Richte dich mit den seitlichen Bauchmuskeln auf.|Nach dem Satz wechselst du die Seite.', 'Beweg dich nur zur Seite, nicht nach vorn.'),
  ex('seitneigen-band', 'rumpfseite', 'Rumpf', 'baender', 'Langes Band', 'Seitneigen mit Band', 'wdh', 12, ['vorn 88 90 88 90 neige14 fussband1', 'vorn 88 90 88 90 neige-8 fussband1'],
    'Stell einen Fuß auf das Band und halte es mit der Hand derselben Seite.|Neig dich langsam zu dieser Seite.|Richte dich gegen den Zug auf.|Nach dem Satz wechselst du die Seite.', 'Hüfte und Beine bleiben ruhig.'),
  ex('seitstuetz', 'rumpfseite', 'Rumpf', 'eigengewicht', '', 'Seitstütz', 'sek', 20, ['0 140 180 90 0 / 140 180 170 170', '-12 168 168 90 0 / 168 168 -90 -90'],
    'Leg dich auf die Seite, der Ellbogen ist unter der Schulter.|Leg die Füße übereinander.|Heb die Hüfte, bis der Körper eine gerade Linie bildet.|Halte und wechsle danach die Seite.', 'Zu schwer? Dann lass das untere Knie am Boden.'),
  // Ausdauer
  ex('laufband-gehen', 'ausdauer', 'Ausdauer', 'laufband', 'Laufband', 'Zügiges Gehen mit Steigung', 'min', 10, ['-88 65 95 60 20 / 115 125 120 60 laufband', '-88 100 110 120 60 / 62 98 60 20 laufband'],
    'Befestige den Sicherheitsclip und starte langsam.|Stell eine leichte Steigung ein, zum Beispiel 3 bis 5 Prozent.|Geh so zügig, dass du noch in ganzen Sätzen sprechen kannst.|Werde in der letzten Minute langsamer.', 'Halt dich nicht dauerhaft am Griff fest.'),
  ex('laufband-intervall', 'ausdauer', 'Ausdauer', 'laufband', 'Laufband', 'Laufband-Intervalle', 'min', 12, ['-85 65 95 60 20 / 115 125 120 60 laufband', '-78 30 110 130 20 / 125 175 50 -30 laufband'],
    'Befestige den Sicherheitsclip und geh drei Minuten zum Aufwärmen.|Lauf eine Minute in flottem Tempo.|Geh eine Minute zur Erholung.|Wiederhole das und geh am Ende zwei Minuten locker aus.', 'Steig nie auf ein schnell laufendes Band.'),
  ex('hampelmann', 'ausdauer', 'Ausdauer', 'eigengewicht', '', 'Hampelmann', 'min', 2, ['vorn 82 86 90 90', 'vorn -55 -65 68 72'],
    'Steh aufrecht mit geschlossenen Füßen.|Spring in die Grätsche und führ die Arme über den Kopf.|Spring zurück in den Stand.|Finde einen ruhigen, gleichmäßigen Rhythmus.', 'Leiser geht es mit Seitschritten statt Sprüngen.'),
  ex('marsch', 'ausdauer', 'Ausdauer', 'eigengewicht', '', 'Knieheben im Stand', 'min', 3, [`${STAND} 100 40`, '-90 90 90 130 30 / 5 92 60 -20'],
    'Steh aufrecht mit hüftbreiten Füßen.|Heb ein Knie bis auf Hüfthöhe.|Wechsle zügig die Seite, die Arme schwingen mit.|Halte das Tempo gleichmäßig.', 'Tritt leise auf und bleib im Oberkörper aufrecht.'),
  // Ausgleich für Musiker
  ex('schulterkreisen', 'schulterkreisen', 'Ausgleich', 'eigengewicht', '', 'Schulterkreisen', 'sek', 40, [`${STAND} 90 85 kreis`, `${STAND} 105 80 kreis`],
    'Steh oder sitz aufrecht, die Arme hängen locker.|Zieh die Schultern nach vorn und nach oben.|Lass sie langsam nach hinten und unten kreisen.|Atme dabei ruhig weiter.', 'Mach große, langsame Kreise ohne Schmerzen.'),
  ex('nacken', 'nacken', 'Ausgleich', 'eigengewicht', '', 'Nacken seitlich dehnen', 'sek', 40, ['vorn 85 88 88 90', 'vorn 85 88 88 90 kopf38'],
    'Setz oder stell dich aufrecht hin.|Neig den Kopf langsam zu einer Schulter.|Schieb die andere Schulter sanft nach unten.|Halte und wechsle nach der halben Zeit die Seite.', 'Zieh nicht am Kopf. Es darf leicht ziehen, aber nicht schmerzen.'),
  ex('brustoeffner', 'brustoeffner', 'Ausgleich', 'eigengewicht', 'Türrahmen', 'Brust öffnen im Türrahmen', 'sek', 40, ['vorn 85 88 88 90 tuer', 'vorn 5 -85 88 90 tuer'],
    'Stell dich in einen Türrahmen.|Leg die Unterarme seitlich an den Rahmen, die Ellbogen sind auf Schulterhöhe.|Mach einen kleinen Schritt nach vorn, bis du die Dehnung spürst.|Halte und atme ruhig.', 'Bleib im unteren Rücken gerade.'),
  ex('aufdrehen', 'aufdrehen', 'Ausgleich', 'eigengewicht', '', 'Brustwirbelsäule aufdrehen', 'wdh', 8, ['-15 90 180 90 90', '-15 90 180 90 90 / 90 180 -85 -85'],
    'Geh in den Vierfüßlerstand.|Führ einen Arm zur Seite und nach oben.|Dreh den Brustkorb auf und schau der Hand nach.|Komm langsam zurück. Nach der Hälfte wechselst du die Seite.', 'Das Becken bleibt ruhig über den Knien.'),
  ex('unterarme', 'unterarme', 'Ausgleich', 'eigengewicht', '', 'Unterarme dehnen', 'sek', 40, [`${STAND} 5 0 handhoch`, `${STAND} 5 0 handtief`],
    'Streck einen Arm nach vorn.|Zieh die Finger mit der anderen Hand sanft zu dir, die Handfläche zeigt nach vorn.|Lass die Hand dann sinken und zieh den Handrücken sanft zu dir.|Wechsle nach der halben Zeit den Arm.', 'Dehn sehr sanft, besonders direkt vor oder nach dem Spielen.'),
];
