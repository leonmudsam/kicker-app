# Allgemeine Gestaltungsregeln

## Regel

- Detail folgt der Größe: unter 26 px weder Sterne noch Feuer, unter 48 px kein Wappen (`znWrap`, `insAvWrap`).
- Ein Duo hat keinen Rang und kein Wappen: zwei überlappende Chips.
- Nichts sagt zweimal dasselbe — keine Zahl ein zweites Mal in einer Karte über der Tabelle, keine Rechnung zweimal (wer einen Tag oder eine Woche gewinnt, sagt `_periodeRangliste`); kein Nachsatz, der folgt oder anderswo schon steht (die Klasse hinter „zum 17. Mal“, „noch 2 bis zur 5.“ unter „3. Mal“, die Quote neben ihren zwei Zahlen), keine Summe über ihrer Aufschlüsselung, kein Wert am Sechseck, den die Zeile darunter trägt, und keine zweite Kachel für dieselbe Leistung. Eine Bewegung nennt, um wie viel sich etwas ändert: „rückt Leon um 26 Elo näher“, nicht „rückt 26 Elo an Leon heran“.
- Keine persönliche Ansprache, keine Possessivpronomen über einen Spieler, kein „Abend".
- Jede `font-family` endet auf einer Familie (`sans-serif`, `monospace`).
- Dieselbe Sache hat einen Namen (Partie, Siegquote, Partner, Torbilanz, Größte Überraschung, Direkter Vergleich, Player of the Day und Week, Karriere-Elo); kein Befehl in Du-Form, kein Kürzel, Einzahl wo eins steht. Ein englischer Name ist erlaubt und, wo er der bessere ist, erwünscht („Comeback", „On Fire", Player of the Day), aber kein Gemisch mit deutscher Beugung und kein zweiter Name für dieselbe Sache („Win-Rate" neben Siegquote).
- Eine Erklärung sagt, was zählt, und steht für sich: kein „Der Nenner sind …", kein „Dieselbe Rechnung wie beim …", kein „Das Gegenstück zu …", keine Begründung der Rechnung („damit …", „logarithmisch, weil …"). Die Richtung steht im Wort, nicht im Vorzeichen („12 %-Punkte unter der Rechnung", nicht „−12 %-Punkte über"), und eine Zahl über 100 % ist keine Wahrscheinlichkeit.
- Ein Text ist so einfach, dass man ihn einmal liest: kurze Hauptsätze (kein Satz über 140 Zeichen im Katalog, höchstens drei Sätze unter einem Fun Fact), Wörter vom Spiel statt vom Rechnen. Es heißt „Es zählt …“, „Dabei ist, wer mindestens …“, „Zum Vergleich steht …“, „als erwartet“ und „Siegchance“, nie „Gesucht ist“, „Gewertet wird“, „Genannt wird“, „gewichtet“, „die Rechnung“ oder „nebeneinander“. Wie die App etwas ausrechnet oder speichert, steht im Kommentar. Fett ist die eine Zahl, auf die es ankommt (`bedingungHtml`).
- Ein leeres Feld liest sich als Fehler: nicht vergebene Auszeichnungen gestrichelt, eine ungerade Kachel nimmt die ganze Reihe. Ein leeres Blatt sagt, was noch fehlt, dasselbe wie seine Kachel (`AW_LEER`, `_awLeerHtml`), nie „Keine Daten“; ein leerer Zustand steht ohne Schlusspunkt, eine Schwelle darin als Ziffer aus ihrer Konstante (`DUOS_AB`, `DUOS_SAISON_AB`).
- Was zusammengehört, sieht gleich aus: Geschwister — die Erklärkarten der Reiter, die Kopfzeilen der Ansichten, die Hilfe-Blätter, die Überschriften der Abschnitte, die leeren Zustände — tragen dieselbe Größe, denselben Satzbau, dieselbe Art Beschriftung und für dieselbe Sache denselben Namen; weicht eines ab, wird es an das klarere angepasst. Die Schriftgröße bestimmt das CSS, nie der Browser (`html{text-size-adjust:100%}`). Der Satz einer Erklärkarte und eines Hilfe-Blatts steht in 14 px; die Karte sagt (1) was der Reiter zeigt, (2) ab wann es zählt, die Schwelle fett, (3) in einem eigenen Satz „Ein Tippen zeigt …“ oder „Ein Tippen öffnet …“, (4) höchstens einen Satz mehr. Die Kopfzeile darunter nennt nur Zeitraum und Zahl. Überschriften der Abschnitte eines Reiters stehen in 10 px Mono, fett, Laufweite .18em; ein langer Absatz steht nicht unter 13 px.
- Eine einmalige Auszeichnung ist freigeschaltet: wer eine Schwelle der Laufbahn erreicht (die erste Partie, 300 Siege …), holt sie kein zweites Mal. Feed, Ehrung, Rückblick, Laufbahn und Prestige schreiben „freigeschaltet“ oder „schaltet … frei“, nie „zum ersten Mal“ oder „1×“, und das Prestige nennt für sie „einmalig“ statt einer Abstufung; welche das sind, sagt eine Liste (`badgeEinmalig`), wie in der Sammlung.
- Ein Blatt zeigt alles: kein „+1", kein „und 3 weitere", kein „Mehr anzeigen". Jeder Name, jedes Wappen, jeder Grund, jeder Posten steht da; was nicht in eine Reihe passt, bricht um. Ausnahmen, alle mit genauer Zahl und an Ort und Stelle aufklappbar (`_chronRestHtml`): die Liga-Rekorde im Profil zeigen zwei („8 weitere anzeigen"), die Laufbahn je Gruppe ihre fünf wertvollsten Posten und Alle Stufen und die Aura als Zeile mit ihrer Zahl (die Vitrine darüber zeigt die Leiter schon), die Chronik der Saison je Spieler den Eintrag, der zählt; dazu stehen die Mitspieler unter den Beziehungen in einer Zeile mit „+N weitere" (N mindestens drei), und ihre ganze Liste ist ein Tippen weiter.
- Bis 320 px Breite passt jede Aufschrift in ihren Kasten oder bricht um, und nichts liegt auf etwas anderem. Ein Wort, das auch in der kleineren Schrift nicht in seine Spalte passt, bekommt dort ein kürzeres (`METRIC_REITER`); was nur eine Zahl daneben wiederholt, darf wegfallen (der Balken der Quote in der Ranglistenzeile). Wird ein Band oder eine Anzeige zu schmal für beide Seiten und die Mitte, steht die Mitte oben (`@container` an `.sp-band`, `.sp-ag`). Getrennt wird ein Wort erst ab zehn Buchstaben und nie mit weniger als vier auf einer Seite (`hyphenate-limit-chars`); ein Name steht ungetrennt, dafür werden Zeichen und Schrift der schmalen Kachel kleiner. Ein Knopf bricht nie um: passen zwei nicht nebeneinander, steht der zweite darunter (`.blatt-fuss`). Zahlen je Klasse stehen in Spalten, nicht als Satz in der Zeile, und ein Zusatz zu einer Zeile klein unter ihrer Bezeichnung, damit alle Zeilen einer Liste gleich hoch sind.
- Nie ein Rest von eins: wo eine Karte, ein Blatt oder eine Grafik kürzt, steht ein einzelner Rest mit da, statt „und 1 weitere", „+1" oder „1 weiteren anzeigen" (`mitEinzelRest`, `_chronRestHtml`); erst ab zwei zählt eine Zeile oder ein Knopf. Das gilt für das Sammelband, „Am Ende des Tages", die Säulen der Halter, den Serienlauf, die Gesichter und die Ehrung im Feed und jedes Aufklappen. Keine gekürzte Liste sind das „+1" für gleichauf an einer Kachel der Awards, die Zahl hinter dem Kürzel einer Zelle der Chronik-Matrix und das „+1" im Ring-Chip des Profilkopfs: sie stehen in der Zeile ihres Eintrags und kosten keine eigene, und ein zweiter Chip schob die Elo unter den Rand des ersten Bilds.

## Stellen

quer durch `src/`.

## Prüfung

`tests/blatt` liest Reiter und Blätter auf Namen und Sprache und zählt in Blatt, Profil, Laufbahn und Auszeichnung nach, dass nichts abgeschnitten ist, `tests/disziplinen` prüft Belege, Bedingungen und Erklärungen auf Pronomen und Rechensprache, `tests/tafel` die Schriftangaben. `tests/blatt` misst jede Erklärkarte einer Liste (14 px, ein Satz „Ein Tippen …“, Schwelle fett), das Hilfe-Blatt, `text-size-adjust` und das leere Award-Blatt, und bei 360 px die Knöpfe im Fuß, die Namen in den Kacheln der Awards, die Zeilen der Klassen und die Monate einer Chronik-Reihe. `tests/ambient` liest Ehrung, Jubiläum, Siegmarke und Medaille ohne Nachsatz, `tests/blatt` Laufbahn und Regel-Blatt ohne zweite Zahl. `tests/ambient` kürzt Sammelband, „Am Ende des Tages", Säulen, Serienlauf und Aufklappen um genau eins und um zwei, `tests/blatt` und `tests/disziplinen` zählen Profil, Laufbahn und Chronik der Saison mit einem Rest von eins. `tests/zeichen` misst bei 320 px Profil, Tagesrückblick, Positionen, Tagesrangliste, Chronik-Raster, Rekorde, Liga-Chronik, Award-Blatt und die Reiter der Ewigen Tafel auf gekürzte Aufschriften und jede Story auf Leiste, Band, Anzeige und Saison-Endspurt, in denen nichts aufeinander liegt und kein Name im Wort bricht. `tests/disziplinen` liest jede Erklärung und Bedingung des Katalogs und jeden Absatz der Hilfe auf Satzlänge und steife Wendungen und prüft, dass genau eine Zahl einer Bedingung fett ist; `tests/ambient` zählt die Sätze unter jedem Fun Fact.

## Herleitung

Wie es dazu kam und was vorher falsch war — der Grund jeder Regel oben.

Regeln ohne eigenes Kürzel. Sie gelten überall und werden im Code mit ihrem
Wortlaut zitiert, nicht mit einer Nummer.

- **Ein Text ist so einfach, dass man ihn einmal liest.** Der Katalog
  erklärte sich in Sätzen wie „Zwei aufeinanderfolgende eigene Spieltage
  nebeneinander. Gesucht ist der größte Sprung nach oben“, die Hilfe mit
  „gewichtet nach den … darin“ und „die Leistung gegen die Erwartung“. Das
  beschrieb, wie gerechnet wird, und nicht, was jemand geschafft hat. Und
  im Blatt stand die Zahl, an der eine Bedingung hängt, so leise wie die
  Mindestzahl daneben.
- **Detail folgt der Größe.** Unter 26 px weder Sterne noch Feuer, unter
  48 px kein Wappen — darunter bleibt vom Gesicht ein Punkt. Beide Grenzen
  stehen im Code (`znWrap`, `insAvWrap`), nicht nur hier: das Ergebnisband
  zeichnete vier Wappen bei 30 px, und das waren gemessen 225 der 258 Kilobyte
  Markup einer Tafel. Wer aus einem Blatt zurückwischte, sah das als Stocken —
  der Feed wird dabei neu gebaut.
- **Ein Duo hat keinen Rang**, also auch kein Wappen: zwei überlappende
  Chips. (Nebeneffekt: 62 Wappen in einer Duo-Tabelle waren eine
  Viertelmillion Zeichen HTML.)
- **Nichts sagt zweimal dasselbe.** Steht eine Zahl schon in der Tabelle,
  gehört sie nicht noch einmal in eine Karte darüber. Das gilt auch für
  Rechnungen: **wer den Spieltag gewonnen hat, sagt `_periodWinnerMap`** —
  einmal, mit Tiebreak über das Elo-Delta. „Allwetter" und „Tag der Götter"
  rechneten es je Spieler noch einmal nach, ohne den Tiebreak: gemessen sind
  12 der 51 entschiedenen Tage punktgleich, und dort trugen beide Spieler den
  Tag, obwohl beide Beschreibungen „Player of the Day geworden" sagen.
  Dasselbe gilt für den Nachsatz: die Ehrung schrieb „holt „Dominator“ zum
  17. Mal, eine seltene Auszeichnung.“, obwohl der Fuß der Karte die Klasse
  zeigt; die Medaille stellte unter „3. Mal“ noch „noch 2 bis zur 5.“; die
  Laufbahn nannte über der Aufschlüsselung die drei Summen, die die Köpfe
  ihrer Gruppen tragen, und am Sechseck jeden Wert ein zweites Mal; das
  Regel-Blatt sagte dreimal „1. und 2. Mal voll“ und „nie 0“ wie der Satz
  darüber. Und eine Bewegung, die als Abstand gelesen wird, sagt das
  Falsche: „rückt 26 Elo heran“ hieß für jeden Leser „steht 26 Elo dahinter“.
  `tests/disziplinen` rechnet beide gegen die Siegerliste zurück.
- **Keine persönliche Ansprache** in der Oberfläche („du", „meine").
- **Eine Schrift hat einen Rückfall.** Die Schriften kommen aus dem Netz, und
  eine App, die offline startet, hat sie nicht. Drei Angaben nannten nur
  `'Space Grotesk'`, und dort fiel der Browser auf eine Serifenschrift
  zurück: im Positions-Profil stand „Verteidiger" in Times. Jede
  `font-family` endet deshalb auf einer Familie (`sans-serif`, `monospace`,
  …); `tests/tafel` liest das an der Auslieferung nach.
- **Dieselbe Sache hat einen Namen.** Die Siegquote hieß im Profil
  „Siegrate", im Teams-Reiter „Winrate" und in der Chronik „Siegquote";
  der Partner war „Mate", die Tordifferenz „Tordiff" oder „TD", die größte
  Überraschung in den Rückblicken „Größter Upset" und in den Awards „Größte
  Überraschung", der direkte Vergleich „Head-to-Head", die
  Höhepunkte im Awards-Reiter und im Duo-Blatt „Highlights", die
  Gesamtbilanz im Profil „Gesamt-Stats", die Partie im Story-Blatt
  „Auslösendes Match". Jetzt: Siegquote,
  Partner, Torbilanz (sie passt in eine Kachel von 73 px, „Tordifferenz"
  nicht), Größte Überraschung, Direkter Vergleich. „Player of the Week/Day/
  Season" bleiben, das sind die Namen der Wertungen. „Match" und „Partie"
  standen nebeneinander: der Liga-Kopf zählte „19 Matches", der Verlauf
  „634 Matches", der Feed erzählte von Partien. Es heißt überall Partie;
  nur die Sicherungsdatei behält ihr Blatt „Matches", das ist ihr Format.
  Dasselbe gilt für „Spiel": das Profil zählte „431 Spiele", der Vergleich
  „1 Spiele", die Positionen „Tore je Spiel", der Feed „feiert das 100.
  Spiel". Es bleiben die Zusammensetzungen („Sturmspiel", „Rückkehrspiel")
  und die Redensart „im Spiel bleiben". Prozent steht mit Leerzeichen
  („75 %"): Liga, Awards, Profil und Duo schrieben „75%", Feed und Chronik
  „75 %". In einer Zelle, die nur die Zahl trägt, ist es ein geschütztes
  Leerzeichen — bei 360 px stand das Zeichen sonst allein in der nächsten
  Zeile.
  Die Einstellungen sprachen von „MoV-Dämpfung", „Underdog-Boost
  (Spiele-Gap)" und „tanh-skaliert"; ihre Regler heißen jetzt, was sie tun
  („Tordifferenz bei Niederlagen", „Aufhol-Zuschlag"), und die Posten der
  Elo-Analyse heißen wie ihr Regler. Ein Regler zeigt den Wert, mit dem
  gerechnet wird, nicht seine Schritte: beim „Zuschlag je Partie" stand
  „15 Elo", gemeint sind 1,5. Ebenso wenig steht dort
  ein Befehl in Du-Form („Tippe auf eine Linie", „Tap für Details"), ein
  Wort der Entwickler („Savepoint", „Letztes Update"), ein zweiter Name für
  eine Sache, die schon einen hat („Backup" neben Sicherung, „Mate" neben
  Partner, „Winrate" neben Siegquote) oder ein Kürzel („min. 5 Siege", „Min. Spiele",
  „Ø 7,5 Tore/Sp.", „257 Sp.", „10 Rek.", „39-30T · 116-72G" mit einer
  Legende darüber), und eins steht in der Einzahl („1 Niederlagen" stand
  als aktuelle Serie im Profil). `tests/blatt` liest den Text der Reiter und von
  dreiundzwanzig Blättern danach ab.
- **Englisch ist kein Fehler.** Eine Zeit lang galt jedes englische Wort
  als Fehler, und „Rollen-Performance", „Peak" oder „Giant Slayer" wichen
  deutschen Wörtern, auch wo der englische Name der bessere war. Falsch an
  ihnen war nie die Sprache, sondern ein zweiter Name neben dem, den die
  Liga schon führte, oder Entwicklersprache auf dem Bildschirm. Die
  Prüfungen suchen deshalb nur noch nach diesen beiden, nicht nach
  Englisch.
- **Keine Possessivpronomen über einen Spieler.** „42 % seiner Niederlagen"
  heißt „42 % aller Niederlagen". Belege, Bedingungen und Nachrichtentexte
  stehen unter dem Wappen jedes Spielers, und ein Pronomen behauptet dort ein
  Geschlecht, das die Liga nicht kennt. `tests/disziplinen` misst die
  gebauten Belege und Bedingungen nach.
- **Kein „Abend".** Keine der 466 Partien hat nach 18 Uhr angefangen; was
  über einen Spieltag gesagt wird, heißt Tag.
- **Ein leeres Feld liest sich als Fehler.** Nicht vergebene Auszeichnungen
  werden gestrichelt gezeigt, nicht halbdurchsichtig; eine ungerade Kachel
  nimmt die ganze Reihe statt ein Loch zu lassen.
- **Eine einmalige Auszeichnung ist freigeschaltet.** Die Siegermaschine
  (300 Siege) kam im Feed „zum ersten Mal“, als gäbe es ein zweites, und trug
  im Prestige „3. + 4. Mal −18 %“, eine Abstufung für etwas, das sich nicht
  wiederholt. Die Sammlung schrieb schon „Freigeschaltet“; ihre Liste stand
  aber zweimal im Code und wurde sonst nirgends gelesen. Jetzt fragt jede
  Stelle `badgeEinmalig`.
- **Ein Blatt zeigt alles.** Die Blätter schnitten an zwölf Stellen ab und
  zählten den Rest: die Gründe der Wirkung nach drei („+1"), die Halter eines
  Rekords nach vier, die Gesichter eines Felds der Leiter nach drei, die
  Wappen im Kopf nach drei mit „und zwei weitere" daneben, die Partien einer
  Auszeichnung nach acht, die Einträge eines Monats nach sechs; Profil und
  Laufbahn hielten den Rest hinter „Mehr anzeigen", und der Rückblick einer
  Saison zeigte fünf Chronik-Einträge und fünf Rekorde. Gerade das Blatt ist
  die Stelle, an der man nachsieht, wer dabei war — ein Chip „+1" beantwortet
  die Frage nicht, sondern stellt sie. Was nicht in eine Reihe passt, bricht
  um; bei vielen Wappen werden sie kleiner. Ein Ausschnitt, der seine Grenze
  im Namen trägt (die drei Besten eines Podests), ist keine Kürzung; die
  Verfolger eines Rekords standen unter „Wer dahinter liegt" zu dritt, ohne
  es zu sagen, und stehen jetzt vollzählig da. Im Profil standen danach
  zehn Rekordkarten offen untereinander, bevor Statistik und Titel kamen,
  und die Mitspieler brachen in eine zweite Zeile um: dort ist das Profil
  die Übersicht und nicht die Stelle, an der man nachsieht. Die Rekorde
  zeigen deshalb zwei und klappen den Rest mit seiner Zahl auf, die
  Mitspieler stehen in einer Zeile, und ihr Blatt zeigt alle.
- **Nie ein Rest von eins.** Unter der Tafel-Karte „Stefan übernimmt ‚Der
  Dauerstürmer‘" stand „und 1 weitere": eine Zeile, so hoch wie der Anlass,
  den sie zählte, und ohne ihn zu nennen. Dasselbe taten „Am Ende des
  Tages" auf der Ehrung, die dreizehnte Säule der Halter als „1 weitere mit
  2 Rekorden", der dreizehnte Punkt eines Serienlaufs als „+1", der Titel
  der Insignium-Karte mit „und eine weitere Bewegung" und jeder Knopf
  „1 weiteren anzeigen" in Profil, Laufbahn und Chronik. Wo der Platz für
  einen Rest reicht, reicht er auch für den einen Eintrag. Die Gesichter
  einer Karte und die knappe Ehrung kürzten schon so; jetzt tut es jede
  Stelle mit demselben Bauteil.

**Was zusammengehört, sieht gleich aus.** Auf dem iPhone stand die
Erklärkarte unter „Rekorde“ der Kicker-Liga sichtbar größer als die unter
„Chronik“, obwohl beide dieselbe Klasse und 12,5 px trugen: iOS vergrößert
lange Absätze von selbst und kurze nicht, und die eine Karte war die
längere. Dazu nannte die eine ihre Schwelle fett und die andere nicht, und
jede sagte anders, was ein Tippen tut — klein in der Kopfzeile, mitten im
Satz, als „Getippt zeigt …“ oder „Antippen für …“. Eine Abweichung liest
sich als Bedeutung: wer zwei Karten verschieden sieht, sucht den
Unterschied, den es nicht gibt. Vorbild war die klarere Karte;
`text-size-adjust:100%` (nicht `none`) lässt den Zoom des Telefons wirken
und nimmt dem Browser nur das eigene Vergrößern. Damit standen lange
Absätze in Einstellungen und Blättern wirklich bei 11 bis 12 px und wurden
gehoben. Ein leeres Award-Blatt sagte „Keine Daten“, seine Kachel sagte,
was noch fehlt.

Ein Prüflauf über jede Ansicht, jedes Blatt und jede Story bei 320, 360
und 390 px fand gekürzte und überdeckte Aufschriften, die einzeln niemand
gesehen hatte: in der Tagesrangliste „ab 3 Siegen · die meisten Siege“
gekürzt, im Rekorde-Reiter Beiname und Halter, im Profil „diese Sai…“, in
der Liga-Chronik der Beiname neben sieben Haltern, im Blatt des Zirkus der
zweite Name eines Duos halb. In den Storys lagen „Chance vorher“ und „Elo
der Sieger“ ineinander, die Wappen des Bands auf dem Stand, „+11 +22“ auf
„Chance vorher“, und im Saison-Endspurt brach jeder Name Buchstabe für
Buchstabe senkrecht um, weil der Ring daneben die Zeile nicht freigab.
Gekürzt wird seitdem nicht mehr nach Gefühl, sondern gemessen: was bei
320 px nicht passt, bricht um, wird kürzer benannt oder fällt weg, wenn es
nur wiederholt.
