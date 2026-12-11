// Die echten Partien der Liga, wie die App sie aus der Datenbank bekäme.
// Eine Stelle für alle Suiten und Werkzeuge: vorher entpackte jede Suite
// ihre Fixture mit einer eigenen Kopie desselben Parsers, elf Kopien in
// zwei Schreibweisen, und eine Änderung am Format hätte jede einzeln
// treffen müssen.
//
//   NAMES, IDS             die zwölf Spieler der Fixture, IDs nach Index
//   ladePartien()          tests/fixtures/matches.txt, IDs m0000, m0001, …
//   ladePartien('oktober', {praefix:'o'})
//                          die längere Liga bis Ende Oktober
//   spieler(extra)         die Spielerzeilen, je mit `extra` ergänzt
//
// Gepackt ist je Partie eine Zeile aus dreizehn Zahlen, durch Semikolon
// getrennt: die vier Spieler als Index, ihre Positionen (0 Sturm, 1 Abwehr),
// die Tore, der Sieger (0 Team A), die Siegchance von A in Promille und
// der Zeitpunkt in Sekunden. Jeder Aufruf gibt frische Objekte zurück: eine
// Suite, die Partien verändert, verdirbt sie keiner anderen.
const fs = require('fs');
const path = require('path');

const NAMES = ['Alex','Anton','Henry','Jane','Jannik','Johannes','Julian','Leo','Leon','Martin','Maxi','Stefan'];
const IDS = NAMES.map((n, i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0'));

// `breite` ist die Stellenzahl der Partie-ID: `tests/rechnen` zählt seine
// Partien ohne führende Nullen (m0, m1, …) und behält das.
function ladePartien(datei = 'matches', {praefix = 'm', breite = 4} = {}){
  const roh = fs.readFileSync(path.join(__dirname, 'fixtures', datei + '.txt'), 'utf8').trim();
  return roh.split(';').map((row, i) => {
    const f = row.split(',').map(Number);
    const pos = k => f[4 + k] === 0 ? 'atk' : 'def';
    return {id:praefix + String(i).padStart(breite, '0'),
      a1:IDS[f[0]], a2:IDS[f[1]], b1:IDS[f[2]], b2:IDS[f[3]],
      a1_pos:pos(0), a2_pos:pos(1), b1_pos:pos(2), b2_pos:pos(3),
      score_a:f[8], score_b:f[9], winner:f[10] === 0 ? 'A' : 'B',
      exp_a:f[11] / 1000, created_at:new Date(f[12] * 1000).toISOString(), deltas:{}};
  });
}

function spieler(extra = {}){
  return NAMES.map((name, i) => ({id:IDS[i], name, hidden:false, elo:0, ...extra}));
}

module.exports = {NAMES, IDS, ladePartien, spieler};
