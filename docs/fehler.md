# Fehler, die schon einmal passiert sind

Jede Zeile ist ein Fehler, der in dieser App mindestens einmal gemacht wurde,
und was ihn heute fängt. Wer einen Fehler zum zweiten Mal sieht, trägt ihn
hier ein, in einer Zeile und mit der Zusicherung, die ihn künftig fängt. Fängt
ihn eine Zusicherung, bleibt die Zeile trotzdem: sie spart den Umweg über das
Rot. Die Liste wird gekürzt, wenn ein Fehler nicht mehr möglich ist.

## Bauen und Prüfen

- `cp dist/index.html dist/sw.js .` vergessen — Wächter 1 („index.html
  entspricht src/“).
- `index.html` und `sw.js` nicht im selben Commit wie ihre Quelle — der
  Prüf-Job baut aus dem Commit; `git status --short index.html sw.js` muss
  leer sein.
- Eine neue Zusicherung, aber die Zahl der Checks in `tests/README.md` alt —
  `tests/run.mjs` nennt die richtige Zahl, sie wird übernommen.
- Lokal grün, im Prüf-Job rot, weil ein Wächter nur Dateien sah, die Git
  schon kannte: zwei neue Symbole fehlten im Baum von `CLAUDE.md` und fielen
  erst nach dem Commit auf. Wächter 6 fragt auch die neuen.
- Lokal grün, im Prüf-Job rot, weil eine lange Suite ihre Schlusszeile
  verlor und still aus der Zählung fiel — `tests/run.mjs` liest die Ausgabe
  aus einer Datei und macht eine grüne Suite ohne Zahl rot, wenn die
  Tabelle eine nennt.
- Eine Zusicherung, die nie rot war — die Gegenprobe aus CLAUDE.md §5.
- Ein neuer Name auf oberster Ebene, die Zahl in CLAUDE.md §2 alt — Wächter 4.
- Zwei volle Testläufe zugleich (oder beide Apps nebeneinander): der Lauf
  dauert eine Viertelstunde, und zwei davon sprengen den Speicher des
  Containers. Immer einer nach dem anderen.

- Eine Prüfung an einem Stellvertreter: `tests/einheit` öffnete einen Fun Fact
  für alle, und in den Blättern von sieben anderen lag das Gesicht als breites
  Oval hinter dem Namen. Hat eine Art eigene Bilder oder Listen, wird jede
  geöffnet.

## Texte

- Ein Tag mitten im Satz trägt einen Punkt, sobald das Jahr dabei ist („am
  22.03.26. mit“) — mitten im Satz `datumFmt(…, 'tmx')`, `tagImSatz` nur am
  Satzende.
- Ein Vergleichsfenster nennt einen Tag vor dem ersten Spieltag der Liga —
  `vergleichAb` und `seit14` beginnen am ersten Spiel (`tests/ambient`).
- Die Zahl des Titels steht noch einmal in der Grafik, etwa als Beschriftung
  einer Achse [§C33] — `tests/ambient`.
- „und 1 weitere“ — der eine Rest wird gezeigt (`tests/ambient`).
- Ein Ruheständler in einem Vergleich, den er nicht mehr spielt — für alles
  Neue `sichtbar` oder `ligaAktiv` entscheiden [§C40].
- Zwei Gesichter eines Duos aufeinander, ein eckiges neben runden, ein
  Abschnittskopf oder Knopf mit eigener Größe im Markup — `duoAvHtml`,
  `.btn`, die Regel der Köpfe [§C27]; `tests/einheit` misst jede Ansicht.
- Possessivpronomen über einen Spieler, persönliche Ansprache, Rechenwörter
  („über der Erwartung“) — `docs/gesetze/allgemein.md`, `tests/ambient`.
- Eine Ziffer auf der Kante einer Karte unter dem Kantenlicht: die Linie lief
  durch die Zahl, erst an der News-Pille, dann in jedem Podest. Was auf einer
  Kante sitzt, liegt über `.kl` (Ebene 3) [§C43]; `tests/bewegung` fährt jede
  Karte ab.
- Ein Licht mit `inset:0` in einem Träger ohne eigenen Bezug: es füllt den
  nächsten darüber, und der Glanz der Platzmünze blitzte über die ganze Karte
  von Platz 1. Lichter setzt `_lebenAn` [§C43]; `tests/leben` misst Träger und
  Sichtdauer.

## Schwellen und Daten

- Eine Schwelle nur an der Liga von heute gemessen: in den ersten Wochen
  blieb der Pool leer (die Marke der Partien begann bei 50). Jede Frage über
  eine junge, eine kleine und eine große Liga laufen lassen (`tests/ambient`,
  Abschnitt 8a).
- Eine neue Frage ohne `fuss` in `_ndFaktBlatt` — ihr Blatt endete bei
  „Schließen“. Der Rückfall führt nur ins Profil oder in die Rangliste,
  nicht dorthin, wovon sie erzählt; `tests/ambient` fängt das leere Ende.
- Eine gespeicherte Story durch Code „repariert“ erwartet — Storys sind
  Snapshots; siehe `docs/auftrag.md`, Datenbank.
- Eine Abfrage ohne Seiten: die Datenbank schneidet bei 1000 Zeilen ab, ohne
  Fehler. Erst fehlten so alte Stories im Bestand, dann hätte ab dem
  tausendundersten Eintrag eine gespeicherte Partie auf keinem Gerät gestanden.
  Jede Tabelle, die mit der Liga wächst, wird mit `.range` geholt
  (`tests/rechnen`, „2345 Partien“).
