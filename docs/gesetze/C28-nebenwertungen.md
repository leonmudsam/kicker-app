# §C28 Die Nebenwertungen

## Regel

- Über der Liga-Tabelle steht in jedem Zeitraum an derselben Stelle ein Band der Nebenwertungen: eine breite Karte, dann kleine Kacheln. In der Saison führt das Team der Saison, in Woche und Tag der Spieler des Zeitraums, und zwar der Erste der Auszeichnung selbst (`_periodeRangliste`), nicht eine eigene Rechnung der Liga.
- Die Woche steht immer in der Zeitraumleiste der Liga, zwischen Saison und Tag, und ihr Reiter sieht aus wie die übrigen. Hat sie weniger als `WOCHE_MIN_SPIELTAGE` Spieltage und kann es keinen Player of the Week geben [§C31], zeigt ihre Tabelle die gespielten Partien, und nur seine Karte sagt es: „noch offen · 1 von 2 Spieltagen" statt der Zahl der Siege.
- Unter den Kacheln öffnet ein Knopf den Rückblick der jüngsten abgeschlossenen Woche mit einem Player of the Week (`_potwLetzteWoche`) und nennt ihre Nummer. Ist es nicht die Vorwoche, heißt er „Letzte gewertete Woche". „Letzter Tag" geht ebenso zurück.
- Alle Zeiträume tragen dieselbe Metrikleiste (`METRIC_LABEL`, `METRIC_REITER`); der erste Eintrag ist die Leitgröße, nach ihr wird der Erste bestimmt. Elo heißt im Zeitraum der Zuwachs, in Saison und Gesamt der Stand.
- Die Torbilanz in Gesamt und unter den Teams ist ein Schnitt je Partie, geschrieben und gerechnet wie Plus-Minus (`AW_WERT.plusMinus`, „Ø +1,4"); in Gesamt steht dahinter, wer weniger als `AW_MIN.spielerSaldo` Partien hat, und unter seiner Zahl steht die Schwelle.
- Tageskönig und Wochenkönig zählen den Anteil der eigenen Spieltage und Wochen als Player of the Day und Week, nicht die Zahl der Titel; gezählt wird nur, was zu ist, und beim Wochenkönig nur eine Woche, die jemand gewinnen konnte (`_gewerteteWochen`). Eine Mindestzahl gibt es nicht: beide zeigen ab der ersten abgeschlossenen Woche, bei gleichem Anteil steht vorn, wer öfter Player of the Day oder Week war.

## Stellen

`11-view-ranking.js` (Leiste, Karte, Knopf), `06-db.js` (`_potwLetzteWoche`), `05-rang-elo.js`, `13-view-awards.js` (Könige), `14-top5-listen.js`, `15-views-rest.js` (Teams), `17-badges.js` (`_periodeRangliste`, `_gewerteteWochen`), `25-helpers.js` (die Hilfe der Liga), `src/css/02-ranking.css`.

## Prüfung

`tests/blatt` zeichnet jeden Reiter bei 360 px und misst die Nebenwertungen der Liga; `tests/tafel` ordnet die Torbilanz in Gesamt und unter den Teams nach und liest jede Zahl; `tests/rechnen` stellt einen Seltenspieler mit höherem Anteil vor einen Vielspieler mit mehr Titeln und zählt Wochen- und Tageskönig ab der ersten Woche; `tests/kalender` zeigt den Reiter „Woche" immer, zwischen Saison und Tag, bis zum zweiten Spieltag ohne Player of the Week, danach mit demselben wie die Auszeichnung, und führt nach einer Pause oder einer Woche mit einem Spieltag zum Rückblick davor; `tests/blatt` misst bei 320 px, dass alle Knöpfe der Leiste gleich breit sind.

## Herleitung

Wie es dazu kam und was vorher falsch war — der Grund jeder Regel oben.

Ein Band über der Tabelle der Liga steht in jedem Zeitraum an derselben
Stelle und in derselben Form: eine breite Karte für die Hauptnebenwertung,
dann kleine Kacheln. In der Saison führt das Team der Saison, in Woche und
Tag der Spieler des Zeitraums — er ist dort kein Tabellenerster, sondern ein
Titel mit eigener Regel (Mindestzahl Siege, beste Quote), und gehört deshalb
neben die Tabelle, nicht hinein.

Vorher hatte jeder Reiter hier etwas anderes: die Saison eine schmale Leiste
ganz unten unter der Liste, Woche und Tag eine große goldene Heldenkarte
darüber, die Ewige Tafel gar nichts. Drei Formen für dieselbe Rolle — und
die Leiste unten hat niemand gesucht.

Dazu gehört **eine Metrikleiste für alle Zeiträume** (`METRIC_LABEL`,
`METRIC_REITER` in `05-rang-elo.js`): überall dieselbe Leiste, und der erste
Eintrag ist die Leitgröße des Zeitraums. Nach ihr wird der Erste bestimmt,
und nur in ihr steht er als Kopfzeile über der Liste. Elo heißt dabei im
Zeitraum der Zuwachs, in Saison und Gesamt der Stand — beides ist „die Elo
dieses Zeitraums", einmal als Strecke und einmal als Punkt. Vorher hatte
jeder Reiter seine eigene Bedienung mit eigener Aufschrift: drei Sprachen
für dieselbe Frage.

**Die Torbilanz ist ein Schnitt je Partie.** In Gesamt und unter den Teams
stand die Summe der Tordifferenzen, und vorn stand, wer am meisten gespielt
hatte: bei gleichem Saldo je Partie lag ein Vielspieler mit doppelt so
vielen Partien doppelt so weit vorn. Die Wertung, die dieselbe Frage
stellt, ist Plus-Minus in den Awards — dieselbe Rechnung, dieselbe
Schreibweise, dieselbe Schwelle, unter der ein einziges 10:0 den Schnitt
entscheidet. Die Summe steht unter den Teams weiter in der Zeile, im Profil
als Kennzahl.

**Ein König ist, wer seine Tage am häufigsten gewinnt.** Tageskönig und
Wochenkönig zählten die Titel als Player of the Day und Week, und vorn stand,
wer am häufigsten spielte: zwölf Tagessiege aus zwanzig Spieltagen standen
hinter dreizehn aus hundert. Gezählt wird jetzt der Anteil der eigenen
Spieltage und Wochen, die zu sind — der laufende Tag und die laufende Woche
haben noch keinen Titel und dürfen den Nenner nicht vergrößern. Eine
Mindestzahl gibt es nicht mehr. Mit fünf Spieltagen und drei Wochen standen
beide Awards einer Saison bis weit in den Monat leer, und das Blatt sagte
„Keine Daten", obwohl die Liga längst Player of the Day und Week hatte; ein
Award zeigt ab der ersten abgeschlossenen Woche. Dass ein Titel aus einem
einzigen Spieltag hundert Prozent sind, gilt dafür; bei gleichem Anteil
steht vorn, wer öfter gewann.

Stellen: `11-view-ranking.js` (Band und Sortierung), `02-ranking.css`.

**Die Woche steht immer in der Leiste.** Mit einem einzigen Spieltag zeigt
„Woche" fast dieselbe Tabelle wie „Tag", und einen Player of the Week gibt
es dann nicht [§C31]. Deshalb fehlte der Reiter bis zum zweiten Spieltag: die
Leiste hatte je nach Wochentag drei oder vier Knöpfe, wer am Sonntag auf der
Woche stand, landete am Montag in der Saison, und warum die Woche fehlt,
stand nur in der Hilfe. Jetzt bleibt sie stehen, und die Karte des
Player of the Week sagt, wie weit sie ist. Zwei Zellen neben dem Wort
„Woche" sagten kurz dasselbe noch einmal; die Leiste wählt nur.
Der Player of the Week auf der Karte ist der Erste von `_periodeRangliste`,
wie der des Tages; vorher rechnete die Liga ihn selbst nach, mit
blanken Schwellen und ohne die Toleranz der Quote. Der Wochenkönig zählte
dazu jede eigene Woche, auch eine mit einem einzigen Spieltag, die niemand
gewinnen kann: jede solche Woche senkte den Anteil.

**Der Knopf zum Wochenrückblick bleibt.** Er fragte nur die Vorwoche: nach
einer Woche ohne Partie, oder mit nur einem Spieltag, war er weg und mit ihm
der Weg zum letzten Rückblick. „Letzter Tag" ging schon immer so weit zurück,
bis ein Tag einen Player of the Day hatte; die Woche tut es jetzt auch. Von
selbst öffnet sich weiter nur die Vorwoche (`potwHasData`) [§C31].
