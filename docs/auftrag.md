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
- Die Laufbahn sagt, was zuletzt Prestige brachte oder kostete: ein schlichter
  Zeitstrahl zum seitlichen Schieben, links das Neueste, je Auszeichnung,
  Chronik und Rekord nur Name und Punkte. Es geht um die Reihenfolge, nicht um
  das Datum: keine Tage, keine Summen, keine Karten, kein Hinweis beim
  Antippen. Zwanzig stehen da, „Mehr anzeigen“ holt zwanzig dazu. Derselbe
  Strahl steht in den Blättern der Fun Facts über Prestige. Der Fingerabdruck
  steht in der Laufbahn zugeklappt [§C34](gesetze/C34-prestige.md).
- Im Profil steht die Chronik direkt unter dem Kopf, die Auszeichnungen
  kommen nach den Siegesserien. Getauscht wirkt es weniger stimmig.
- Im Profil steht derselbe Strahl zwischen Liga-Rekorden und Beziehungen, und
  ein Tippen darauf oder auf die Überschrift öffnet die Laufbahn, nicht nur
  der Avatar.
- Linien in Grafiken sind glatt, nie eckig oder als Treppe [§C27].
- Über einem Fuß steht rechts nur, was die Grafik nicht schon zeigt [§C33].
- Köpfe, Füße, Diagramme und Fun-Fact-Bilder folgen einem Muster: dieselbe
  Bühne, dieselben Bausteine, ruhige Flächen, klare Zahlen. Wer eine neue
  Zeichnung baut, nimmt sie von dort [§C27].
- Jedes Blatt eines Fun Facts hat neben „Schließen“ einen zweiten Knopf,
  der aufruft, wovon der Fun Fact erzählt: Profil, Laufbahn, Duo,
  Rückblick, Rekord, Tafel oder Rangliste [§C33].
- Jede Story und jeder Fun Fact stimmt in einer jungen Liga (wenige Partien,
  wenige Spieler, kaum Vergleichswerte) wie in einer großen und langen
  (viele Partien, viele Spieler, wenige Saisons). `tests/ambient` lässt den
  Pool über beide laufen.
- Aufhören und Zurückkommen geht beliebig oft und stimmt überall: Profil,
  Storys, Wertungen, Rekorde. War jemand mindestens eine volle Saison weg,
  steht im Profil, wann [§C40]. Beim Aufhören wie beim Zurückkommen sagen
  Dialog, Karte und Blatt klar, wer dadurch Rekorde, Zeichen oder Rang
  bekommt und wer sie verliert.
- Ein Fun Fact wirkt nie veraltet: er nennt nur, wer in den letzten vierzehn
  Tagen selbst gespielt hat [§C33].
- Ein Fun Fact zählt nie auf einen Anlass hin, den eine Story des Spieltags
  selbst feiert („noch 2 Siege bis zum 200. Sieg“): Marken, Stufen und
  Rekorde feiert die Partie, die sie erreicht [§C33].
- Der Stand des Monats als Fun Fact zeigt den Verlauf der Plätze (die
  Vorschau des Positionsverlaufs), nicht die Tabelle, die man beim Öffnen
  der App ohnehin sieht.
- Fun Facts zeigen auch nach unten: wo eine Frage sich umdrehen lässt
  (Elo verloren, weniger Siege als erwartet, unter der eigenen Laufbahn,
  ein Duo unter der Erwartung), steht sie in beiden Richtungen, mit
  demselben Bild in umgekehrter Logik, sachlich und nie zwei Karten nach
  unten hintereinander.
- Der Knopf „+“ zum Eintragen verschwindet nie, auch nicht beim Scrollen
  [§C43].
- Das Licht um Platz 1 bis 3 bleibt, aber zurückhaltend: es fährt einmal
  herum, blasser als um eine Story, und überstrahlt nie Namen und Zahlen.
- Der Hinweis „x neue Stories“ nennt immer das Neueste: die neueste
  Breaking-Story, wenn sie jünger als sieben Tage ist, sonst die neueste
  Story, nie eine ältere [§C27].
- Ein Hinweis lenkt auf sich, ohne zu stören: eine leise Runde Licht und
  ein Ring, nichts liegt über einer Zahl, nichts wiederholt sich [§C43].
- In jedem Bild eines Fun Facts ist der Gemeinte eindeutig zu erkennen:
  hell und umrandet, auch seine Linie, sein Balken, sein Punkt; die
  übrigen blasser; ein kleiner Impuls zeigt einmal auf ihn, sparsam und
  ohne Wiederholung, nie greller als nötig [§C33].
- Das Blatt der Auszeichnungen ist geordnet: legendär, selten, gewöhnlich,
  Schande; in jeder Klasse oben die einmaligen, dann die mehrfachen, und
  was zusammengehört, steht als Paar in einer Reihe (Player of the Week
  neben Player of the Day) (`BADGE_FOLGE`).
- Was ohne Partie mit dem Schluss eines Zeitraums kommt (ein neuer Grad
  durch den Player of the Week), steht in der Ehrung dieses Zeitraums unter
  „Am Ende …“, nicht auf einer eigenen Karte; keine Karte sagt, was die
  Karte daneben schon sagt.
- „Woche“ steht in der Liga immer zur Wahl. Dass sie erst ab dem zweiten
  Spieltag zählt, sagt die Karte in der Ansicht, nicht die Tab-Leiste; der
  Knopf zum letzten Wochenrückblick bleibt auch nach einer Pause [§C28].
- Der Bonus einer Monatschronik zählt nach der Menge, über die er entstand:
  voll ab fünf eigenen Spieltagen im Monat, darunter etwas weniger.
- Artenvielfalt: Köpfe, Füße, Anlässe und Fun Facts passen zusammen, sehen
  aber nicht gleich aus. Kein Bild beherrscht den Feed, jedes passt zu dem,
  was es zeigt; schick und ruhig, ohne Reizüberflutung [§C27, §C33].
- Die Chronik bleibt eine Tabelle, die man quer wischt: Spieler links, Monate
  oben, je Feld ein Eintrag. Aufwerten ja, die Grundidee nicht ersetzen
  [§C39]. Vorn steht, wer viele und wertvolle Einträge hält: drei goldene
  sind mehr als sechs besondere. Eine Erklärung dazu steht nicht in der App.
- Bilder sind schnell verständlich, mit wenig Text; Genaueres steht in
  Schlagzeile, Satz und Blatt. Spannend, aber nicht überladen, und nichts
  überlappt [§C33].
- Keine Karte auf der Karte. Wer im Mittelpunkt steht, trägt sein
  Insignium, keinen erfundenen Kranz [§C27].
- Ein Stil über alle Reiter, Karten und Blätter: dasselbe Gold, dieselben
  Flächen, dieselben Bewegungen, ohne dass es langweilig wird [§C25, §C27].
  Gesichter, Abschnittsköpfe, Knöpfe und Ecken gibt es je in einer Form
  (`tests/einheit`).
- Navigation bleibt, wo man war: „zurück“ schließt, was oben liegt, und die
  Liste dahinter steht noch an derselben Stelle; aus der Eingabe führt es in
  den Reiter, aus dem man kam.
- Eine Partie einzutragen geht flüssig: nichts ruckelt, nichts verschiebt sich
  beim Auswählen der Spieler, und hinter der Tastatur fährt nichts mit [§C27].
- Nie zwei Fun Facts hintereinander über dieselbe Person, auch nicht, wenn
  die Frage eine andere ist oder sie im zweiten als Teil eines Duos steht.
- Fun Facts fallen nie aus: an jedem der drei Tage nach einem Spieltag steht
  einer, auch in den ersten Wochen und in einer kleinen Liga [§C33].
- Die App steht auch bei verkleinerter oder vergrößerter Seite in Safari
  richtig, nichts liegt unter der Uhr [§C46].
- Fun Facts wechseln langfristig: jede Frage kommt irgendwann, keine
  dominiert, und jeder Anlass wächst mit der Liga (10, 25, 50, 100 … ohne
  Ende), damit eine junge wie eine sehr große Liga Anlässe hat.
- Formatierung ist sauber auf jeder Breite: keine Zeile einer Liste bricht
  um, während die übrigen einzeilig sind, kein Name wird getrennt, kein
  Knopf bricht um; Zahlen, die zusammengehören, stehen in Spalten
  ([allgemeine Regeln](gesetze/allgemein.md)).
- Der Beiname im Profilkopf steht allein; woher er kommt, zeigt ein Tippen
  auf das Band, ohne sichtbaren Hinweis darauf [§C39].
- Ein Fun Fact über einen Superlativ gehört dem, der vorn steht: keine
  „zweitmeisten“ oder „drittmeisten“ [§C33].
- Jede volle Strecke zählt: wer sechs Saisons in Folge unter den Top 3
  steht, bekommt Untouchable zweimal. Das gilt für jede Serie, jeden Zähler
  einer Saison und die Wochentage von Allwetter
  ([Erweitern](erweitern.md), §10.1).
- Meistertitel im Profilkopf stehen bis zehn als einzelne Sterne
  nebeneinander, leicht gekrümmt und nie in zwei Reihen; ab elf steht die
  Zahl in der Mitte, mit fünf Sternen links und fünf rechts [§C26].
- Der Feed ist ein zusammenhängendes Bild mit dennoch klar getrennten
  Storys: ein Tag eine Fläche, jede Story mit ihrem Farbstreifen, keine
  Karte auf einer Karte. Blätter bleiben klar abgegrenzt
  [§C33](gesetze/C33-feed.md). Rückblicke zeigen weiter alles, aber in
  Kapiteln [§C31](gesetze/C31-rueckblicke.md).
- Breaking betont nur den Anlass selbst, dezent und doch auffällig, nie die
  ganze Karte mit ihren übrigen Meldungen [§C33](gesetze/C33-feed.md).
- In Storys steht entweder das ganze Zeichen (Avatar, Insignium, Sterne)
  oder nur der Avatar, je nachdem, was an der Stelle passt
  [§C26](gesetze/C26-das-zeichen.md).
- Seltene Anlässe wie zu null haben die hochwertigsten Bilder; bei 10:0
  liegen die Bälle im Tor, keiner daneben
  [§C33](gesetze/C33-feed.md).
- Jeder Fuß einer Karte sagt, was er zeigt, und gibt genug Zusammenhang: um
  wen es geht, was die Zahl zählt und womit sie sich vergleicht. Der Stil
  der Zeichnungen bleibt dabei [§C33](gesetze/C33-feed.md).
- Der Fuß wiederholt den Stand der Partie nicht groß. Steht er dort noch
  einmal, dann klein und neben dem, was der Kopf nicht sagt
  [§C33](gesetze/C33-feed.md).
- Kein Bild ist nur Schmuck um eine Zahl: Kopf und Fuß zeigen etwas über
  die Partie, das man auf einen Blick versteht [§C33](gesetze/C33-feed.md).
- Karten im Feed sind kompakt, die Ehrung von Tag und Woche besonders; die
  Zeichnungen bleiben dabei lesbar [§C33](gesetze/C33-feed.md).
- Der Stil des dritten Entwurfs gilt für die ganze App: ruhige Flächen ohne
  Rahmen, zusammengehörige Listen auf einer Fläche, zwei Schriften in
  normaler Schreibweise, Bewegung beim Ankommen und leises Licht danach.
  Anordnung und Formen bleiben. Zwei Dinge daraus sind gestrichen: kein
  Konfetti beim Speichern, keine aufsteigenden Punkte im Profil
  [§C46](gesetze/C46-ein-stil.md), [§C43](gesetze/C43-bewegung.md).
  Er gilt in jeder Seite, jedem Reiter, Blatt, Popup, Profil und Rückblick.
- Das Aufploppen der Karten gefällt, aber es läuft sauber: einmal, ohne
  Flackern, ohne leere Karten und ohne Sprung bei einer Berührung.
- Nach dem Aufbau steht keine Karte im Feed still: kleine, nicht störende
  Bewegungen, ohne dass etwas ruckelt [§C43](gesetze/C43-bewegung.md).
- Im Feed führt ein schwebender Pfeil unten in der Mitte zur ältesten
  ungelesenen Story [§C33](gesetze/C33-feed.md).
- Nach einem Update lädt die App von selbst neu und bleibt dabei nie hängen,
  auch nicht ohne Netz oder nach einer Pause; niemand muss sie dafür schließen
  und neu öffnen [§C42](gesetze/C42-start.md).
- Wie die Liga als App auf den Startbildschirm kommt, zeigt sie selbst, einmal
  und ohne zu nerven: erst dieses Fenster, dann die Liga, dann der Rückblick
  [§C47](gesetze/C47-app-installieren.md).
- Regeln, die nur im Hintergrund wirken, meldet keine Story: „August hat
  eine Tabelle“ gibt es nicht mehr [§C33](gesetze/C33-feed.md).
- Storys sind abwechslungsreich und sinnvoll: keine Schlagzeile kommt am
  selben Tag wieder, solange eine andere passt, und keine Meldung sagt
  etwas, das für alle zugleich gilt [§C33](gesetze/C33-feed.md).
- Texte sind einfach: kurze Sätze, die sagen, was gezählt wird und ab wann;
  keine Floskeln, keine Gedankenstriche, keine Sprache aus der Entwicklung,
  fett nur das, worauf es ankommt.

## Arbeitsweise

- Strukturiert: jede Aufgabe, Zwischenidee und Ergänzung wird abgearbeitet,
  an sinnvollen Stellen committet und am Ende in einem Überblick genannt.
- Committet wird auf `main`; der Arbeitszweig der Sitzung trägt denselben
  Stand.
- Umbau für die Wartung ist erwünscht, solange die Oberfläche gleich bleibt;
  `tools/golden.mjs` beweist das.
