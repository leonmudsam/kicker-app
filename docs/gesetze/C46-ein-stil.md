# §C46 Ein Stil für die ganze App

## Regel

- **Eine Fläche hebt sich durch ihren Ton ab, nicht durch eine Linie um sie.** Eine Karte trägt `--surface` und das Licht an ihrer Oberkante (`--licht`), keinen Rahmen. Worin man tippt oder wählt, ist ein Feld (`--feld`, gewählt `--feld2`). Was schwebt — der Fuß eines Blatts, der Hinweis —, trägt `--schweb`.
- **Eine Fläche hat nie den Ton dessen, worauf sie liegt.** Im Blatt und im Fenster einer Story ist `--bg2` der Grund selbst; eine Tafel darauf trägt `--surface`. Nur was beim Scrollen stehen bleibt, deckt mit dem Ton seines Grunds ab. Keine Kante ist gestrichelt: was noch niemand hat, steht gedämpft auf derselben Tafel wie der Rest.
- **Was zusammengehört, liegt auf einer Fläche.** Die Zeilen einer Liste sind eine Tafel, getrennt durch Haarlinien (`--haar`), nicht einzelne Karten. Die erste und die letzte sichtbare Zeile tragen die Rundung, und vor dem ersten Feld einer Reihe steht kein Strich. Karten für sich sind nur Einträge, die für sich stehen: Platz 1 bis 3, ein Podest, ein Award, eine Story.
- **Zwei Schriften, normale Schreibweise.** Archivo Black trägt Namen und große Zahlen, Space Grotesk alles Übrige, auch kleine Zahlen, dort gleich breit (`tabular-nums`). Keine Schreibmaschinenschrift, keine Aufschrift in Versalien, keine Sperrung, keine Schrägschrift: keine der beiden hat einen schrägen Schnitt, und der Browser verzerrt sonst den geraden.
- **Vier Ecken und die Pille.** `--r-gross` für Blatt, Bühne und Leiste, `--r` für die Karte, `--r-sm` für Kachel und Feld, `--r-xs` für die kleine Fläche darin, `--r-chip` für die Marke; ein Knopf ist eine Pille (999px). Eine Zahl steht nur unter 7 px, bei Balken und Strichen, und im gezeichneten iPhone (`.fi-iphone`), das die Ecken von iOS trägt [§C47].
- **Farbe sagt etwas.** Die Grundfarben sind ruhig; Acid trägt die eine Handlung einer Ansicht und den Sieg, Gold, Silber und Bronze die ersten drei, die übrigen Farben ihre Sache [§C25].
- **Der gemeinsame Stil steht an einer Stelle** (`18-stil.css`), die Teile davor bauen nur ihren Aufbau. Wer ein Bauteil anlegt, sagt dort, zu welcher Fläche es gehört, statt ihm einen eigenen Rahmen zu geben.
- **Eine Zahl hat eine Form.** Ein Minus ist „−“ (`mitVorz`, `_stElo`), ein „%“ bleibt in der Zeile seiner Zahl (`esc`), Tausenderpunkte stehen ab fünf Stellen (`tausender`, `_spZahl`).
- **Bis 320 px steht jede Aufschrift ganz.** Ein langes Wort steht eine Stufe kleiner (`.lang`, `.sehrlang`), nie unter 11 px und nie gekürzt; auf schmalen Telefonen weicht zuerst das Zeichen daneben.
- **Nichts liegt unter der Uhr oder am Rand des Geräts, bei keinem Seitenzoom.** Abstände zum Rand kommen aus `--safe-top` und `--safe-bot`, nie direkt aus `env(safe-area-inset-…)`: Safari rechnet diese Werte nicht um, wenn die Seite kleiner gestellt ist, deshalb nehmen beide `--zoom` mit, das ein Skript im Kopf von `src/index.html` setzt.

## Stellen

`00-tokens.css` (Farben, Eckenleiter, `--haar`, `--feld`, `--licht`, `--schweb`, Längen und Kurven), `18-stil.css` (der gemeinsame Stil jedes Reiters, Blatts und Fensters), `19-leben.css` (Tiefe und Licht, das der Stil allein nicht trägt, der Verlauf hinter dem Fuß).

## Prüfung

`tests/einheit` misst jeden Reiter, jedes Blatt und das Blatt jeder Art von Story: keine Fläche hat den Ton ihres Grunds, jede Tafel endet mit einer Rundung, vor dem ersten Feld steht kein Strich, nichts ist gestrichelt oder schräg, kein „%“ steht allein, keine Karte trägt rundum einen Rahmen, keine Aufschrift steht in Versalien oder in einer dritten Schrift, jeder Abschnittskopf hat dieselbe Schrift, jede Rundung ab 7 px kommt aus der Leiter, und Kopfzeile und Leiste unten halten bei 100, 75 und 50 % Seitenzoom Abstand zur Uhr und zum Rand. `tests/bewegung` liest die Schrift jedes Texts, `tests/leben` den Verlauf hinter dem Fuß.

## Herleitung

Jede Karte trug ihren eigenen Rahmen, jede Zeile einer Liste war eine Karte,
und auf einem Bildschirm lagen vier Arten Kasten nebeneinander: der
Betreiber wollte die Anordnung behalten und den Rest aufgewertet sehen. Drei
Entwürfe gingen dem Einbau voraus. Der erste traf Formen und Anordnung, war
aber zu still; der zweite brachte Effekte und verließ dafür das Design — er
wurde abgelehnt. Der dritte ist der erste mit Bewegung und Licht, und er ist
so eingebaut, bis auf zwei Dinge, die der Betreiber gestrichen hat: Konfetti
beim Speichern und aufsteigende Punkte im Kopf des Profils.

Überschriften standen in Versalien mit Sperrung, kleine Zahlen in einer
Schreibmaschinenschrift. Beides braucht Platz, den ein Telefon nicht hat:
für „LIEBLINGSGEGNER“ und „GRÖSSTE ÜBERRASCHUNG“ gab es eigene
Trennstellen und kleinere Stufen. In normaler Schreibweise passen dieselben
Wörter eine Stufe größer.

Beim Einbau hoben die neuen Größen (`:root .aw-t-lbl`) die kleineren Stufen
langer Wörter auf, und „Favoritenschreck“ brach bei 360 px mitten im Wort:
eine Stufe für lange Wörter steht seitdem bei der Größe, die sie verkleinert.

Beim Durchgehen aller Ansichten fiel dieselbe Ursache mehrmals auf: `--bg2`
war vor dem Umbau der Ton einer Kachel und ist seitdem der des Blatts. Die
Zahlen im Blatt einer Story, die Gruppen der Ewigen Tafel und der Knopf „Wie
die Punkte entstehen“ standen dadurch ohne Tafel da, und ein Rekord ohne
Halter riss ein Loch in die Liste der anderen. Gesehen hatte es niemand, weil
geprüft wurde, was eine Fläche nicht hat (einen Rahmen), und nicht, ob man
sie sieht.

Bei 75 % Seitenzoom in Safari lagen Logo, News und Zahnrad zu einem Drittel
unter der Uhr. Safari meldet die Höhe der Statusleiste in Punkten des
Bildschirms, 59, und nimmt sie als Pixel der Seite; verkleinert bleiben davon
44. Die Seite kennt ihren Zoom nicht, aber sie ist dann breiter als der
Bildschirm: 524 statt 393. Aus dem Verhältnis entsteht `--zoom`, bei 100 % ist
es eins und ändert nichts.
