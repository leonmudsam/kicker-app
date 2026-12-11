# Was der Betreiber dauerhaft will

Wünsche, die über eine einzelne Aufgabe hinaus gelten. Jede Zeile gilt, bis
der Betreiber sie zurücknimmt; dann wird sie gelöscht, nicht durchgestrichen.
Ein neuer dauerhafter Wunsch kommt im selben Commit hierher wie die erste
Änderung, die ihm folgt. Was eine Regel der App ist, steht im Gesetz
(`docs/gesetze/`); hier steht nur, was die Arbeit an ihr betrifft.

## Zwei Apps, eine Linie

- Was in einer App sinnvoll ist, kommt auch in die andere (`kicker-app`,
  `padel-app`), außer es hängt am Spiel. Beide Ligen sollen sich gleich
  bedienen und gleich lesen.
- Kein Padel-Wort in dieser Oberfläche: Satz, Game, Drive und Revés gehören
  der Padel-Liga, hier heißt es Partie, Tor, Sturm und Abwehr.
- Ein Agent arbeitet in genau einer App. Wer an Kicker arbeitet, öffnet
  `padel-app` nicht; das Übertragen macht der Koordinator.

## Datenbank

- Lesen ja, schreiben nein: keine Regler, keine Storys, kein „Neu
  berechnen“ aus einer Sitzung. Lesen braucht keine Rückfrage; Abfragen
  werden geplant und gebündelt, nicht eine nach der anderen.
- Der `service_role`-Key kommt nie in ein Repository.
- Storys sind Snapshots und werden nur eingefügt [§C33]. Eine falsch
  gespeicherte Zeile heilt kein Code: den Fehler im Generator beheben, die
  Zeile beim Anzeigen zurückziehen (`_storyWiderrufen`) und dem Betreiber das
  SQL zum Selbstausführen geben.

## Oberfläche

- Klare Struktur, Formatierung, Idee, Grafik und Darstellung; bedient wie
  eine gute Telefon-App, die Antwort zuerst und die Regel auf Abruf [§C45].
- Ein Fun Fact zeigt auf der Karte nur Titel und Grafik, die Zahl des Titels
  nicht noch einmal; der Satz im Blatt hat zwei bis vier kurze Sätze [§C33].
- Laufbahn und Prestige sind das spannende System der Liga und sollen im
  Feed vorkommen.
- Linien in Grafiken sind glatt, nie eckig oder als Treppe [§C27].
- Jedes Blatt eines Fun Facts hat neben „Schließen“ einen zweiten Knopf,
  der aufruft, wovon der Fun Fact erzählt: Profil, Laufbahn, Duo,
  Rückblick, Rekord, Tafel oder Rangliste [§C33].
- Jede Story und jeder Fun Fact stimmt in einer jungen Liga (wenige Partien,
  wenige Spieler, kaum Vergleichswerte) wie in einer großen und langen
  (viele Partien, viele Spieler, wenige Saisons). `tests/ambient` lässt den
  Pool über beide laufen.

## Arbeitsweise

- Strukturiert: jede Aufgabe, Zwischenidee und Ergänzung wird abgearbeitet,
  an sinnvollen Stellen committet und am Ende in einem Überblick genannt.
- Committet wird auf `main`; der Arbeitszweig der Sitzung trägt denselben
  Stand.
- Umbau für die Wartung ist erwünscht, solange die Oberfläche gleich bleibt;
  `tools/golden.mjs` beweist das.
