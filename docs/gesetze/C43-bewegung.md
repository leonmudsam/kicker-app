# §C43 Bewegung: nie warten, von selbst enden, nur, was man sieht

## Regel

- **Die Oberfläche steht im ersten Bild.** Kopfleiste und Zeichen sind festes Markup in `src/index.html` und nicht bis zum ersten Skriptbefehl versteckt; das Zeichen ist ein Bild von 252 px in der Seite (`01-shell.css`), ohne eigene Anfrage. Kein Bild steht davor.
- **Bei jedem Öffnen baut sich die Liga auf** — dem ersten Bild, das der Start zeichnet, während `loadAll` läuft (`_bewegungNachRender`), nicht einem `render` von anderswo: die untere Leiste steigt herauf, der Inhalt kommt in Teilen (`.bau`, höchstens vierzehn, die Verzögerung am Teil selbst), Licht fährt um das Zeichen, um Platz 1 bis 3 und um „Match eintragen". Eine Sperre nach kurzer Pause gibt es nicht.
- **Ohne Stand auf dem Gerät** [§C42] steht bis zur Antwort der Datenbank das Gerüst der Liga (`_startGeruest`), das danach über ihr ausblendet; kommt nach 2,5 s kein Bild, ebenso.
- **Jeder Wechsel, den ein Tippen wählt, baut sich auf** (`_wechselBeginnt`, `_wechselZiel`): ein Reiter über die Leiste ebenso wie eine Ansicht darin — Zeitraum, Saison, Spieler oder Duos, Awards, Rekorde oder Chronik, Sortierung, Seite des Verlaufs. Überschrift, Wähler und Suche stehen, Karten und Zeilen kommen nacheinander (höchstens zehn, 45 ms auseinander, je 0,56 s), auch aus dem kastenlosen Rahmen einer vergangenen Saison (`.geschichte`) und Karte für Karte aus den Rekorden. Dieselbe Wahl noch einmal und neue Daten (`render` aus `loadAll`) bauen nichts auf.
- **Der Verlauf bleibt ruhig** (`RUHIGE_REITER`): ein Blick auf vergangene Partien zum Nachschlagen — beim Öffnen kommen seine Zeilen einmal an, beim Suchen und Blättern bewegt sich nichts, kein Licht um eine Partie, kein leises Licht, solange er offen ist. Schlitten und Schleier der Leiste bleiben: sie gehören dem Wechsel, nicht dem Reiter.
- **Kommt die Chronik-Tabelle an, wachsen ihre Säulen, und die Felder setzen sich schräg von oben links** (`.lchron-wrap.bau`, `lcSaeule`, `lcSetzt`), in unter einer Sekunde, nur bei einem Wechsel und nicht bei neuen Daten.
- **Ein Wähler antwortet sofort:** die Pille des gewählten Reiters ist EIN Schlitten, der gleitet (`_navSchlitten`, `.nav-schlitten`), nur per `transform` in Pixeln aus der Fensterbreite — er fährt, bevor der neue Reiter gerechnet ist. Im Reiter ist der getippte Knopf gewählt, bevor gerechnet ist (`_wahlSofort`, der Knopf aus dem Klick selbst), sein Schlitten fährt los und nach dem Neuzeichnen an derselben Stelle weiter (`schlittenFahren`). Rechnet die Ansicht länger als 90 ms, dunkelt ein Schleier die alte ab (`.reiter-schleier`), bei einem Wechsel im Reiter erst unter dem Wähler, und hebt sich, wenn die Ansicht steht (`_wechselSteht`). Unter der Kopfleiste läuft keine Linie, weder beim Wechsel noch solange Daten kommen: ob sie kommen, sagt der Punkt oben links. Steht die Verbindung zum ersten Mal, geht von ihm ein Ring aus (`_connBewegung`).
- **Das Podest glänzt, wenn eine Ansicht ankommt, und dieselbe Ansicht erst nach 45 s wieder** (`_podestLicht`, `_podestZuletzt`, `_ansichtSchluessel`: Reiter mit seiner Wahl): Licht im Metall um Platz 1 bis 3 [§C25] in Liga, Positionen und bei den Duos, um das Podest der Awards; über Gold zieht das Band (`.glanz-bahn.glanz-einmal`). Um Platz 1 bis 3 fährt es zurückgenommen (`.kl` in Gold, Silber und Bronze, `klPodest`): schmaler und gut ein Drittel blasser als um eine Story, einmal herum und aus, der Rahmen danach nur angedeutet, der Schein ohne eigenen Strich, im laufenden Betrieb noch leiser.
- **Das Kantenlicht hat zwei Bedeutungen und keine dritte** (`kantenlicht`, `.kl`) [§C41]: *zeichnen* — einmal herum, dann steht der Rahmen einige Sekunden: eine Karte, die zählt, ist angekommen; *hinweis* — zweimal herum, ohne Rahmen: hier ist etwas neu. Beide enden von selbst (4,6 und 4,2 s): das Licht läuft nach der Runde langsamer weiter, ein Schein liegt um die Karte, dann verlischt beides, und nichts davon bleibt im Dokument. Der Profilkopf trägt keines. Was auf der Kante sitzt — die Platzziffer eines Podests, die Zahl der News-Pille —, liegt eine Ebene darüber: die Linie läuft dahinter durch.
- **Das Kreuz kommt einmal herein** (`zuDa`, `zuRing`): öffnet ein Blatt, eine Story oder eine Hinweiskarte, dreht sich das gezeichnete Kreuz herein und ein Ring läuft einmal aus seiner Mitte bis an den Rand; nach gut einer Sekunde steht es. Es dreht sich das Zeichen, nicht der Knopf, damit seine Fläche vom ersten Bild an stimmt, und der Ring bleibt im Knopf.
- **Kein Glas im Fuß eines Fensters:** die Knöpfe sind deckend, hinter ihnen läuft der Inhalt in einem kurzen Verlauf aus [§C27]. Safari zeichnete ihre Unschärfe im skalierenden Fenster für ein paar Bilder versetzt, und die Knöpfe klappten beim Öffnen kurz nach unten aus.
- **Die Zeichen am Ring des Profilkopfs** [§C26] kommen nacheinander, danach läuft alle sieben Sekunden ein Licht reihum über sie, einmal um den Ring, dann Ruhe (`.pp-av-mark`, Lichthof im Hintergrund). Trägt jemand Lob und Niederlagenserie, blendet die zweite Farbe des Rings langsam ein und aus (`ppRingWechsel`).
- **Neues kündigt sich mit dem Hinweislicht an:** die Pille „News" steht vom ersten Bild an als Gerüst an ihrem Platz (`.wartet`, festes Markup, kein Tipp), still, ohne Schimmer, mit dem Stand des Geräts kommt ihr Inhalt, sonst mit den Stories aus der Datenbank: sie färbt sich ein, Zeichen und Wort gleiten herein, die Zahl springt auf, und gibt es Ungelesenes, fährt einmal leises Licht um sie (`_pilleKommt`); kommt der Hinweis „x neue Stories" [§C27], fährt es leise um ihn, und von der Pille geht einmal ein schmaler Ring aus, hinter ihrer Zahl (`_hinweisBewegung`). Nichts davon läuft endlos.
- **Ein Blatt kommt gestaffelt** (`_blattStaffeln`, `.staffel-k`): die ersten acht Teile 45 ms auseinander; trägt ein Rahmen den ganzen Inhalt, zählen seine Kinder, eine Liste kommt Karte für Karte (`BLATT_LISTE`); im Feed und in der Sammlung der Auszeichnungen kommen die Karten selbst (`BLATT_FREI`), nicht noch einmal mit ihrer Hülle; das Profil behält seine eigene Folge; ein Rückblick stellt vor. Im Feed fährt beim Öffnen Licht in ihrer Farbe um die ungelesenen Stories im Bild, höchstens sechs, 200 ms nacheinander (`_feedLicht`), beim Filtern nicht noch einmal. Story und Auszeichnung öffnen mit Licht an ihrer Kante (`_fensterLicht`), innen, weil sie selbst scrollen; wer scrollt, beendet es. Geschlossen werden sie geleert (`_fensterZu`).
- **Ein Rückblick stellt vor** (`_vorstellung`, `VORSTELLUNG`, `openSheet` mit `vorstellung`): der Saison-Rückblick zuerst den Meister, groß in der Mitte (`.vs-gross`, Licht hinter ihm `.vs-spot`, sein Band einmal über ihn), der sich nach gut einer Sekunde auf seinen Platz setzt, ein Ring geht von ihm aus (`.vs-ring`); Platz 2 und 3 steigen dazu, Licht fährt um alle drei im Takt jedes Podests, der Kranz geht auf (`.vs-kranz`); nach 1,45 s das Team der Saison mit Licht und Glanz in Blau (`kl-blau`, `glanz-blau`), seine Partien Zelle für Zelle; ab 1,85 s der Rest, 70 ms auseinander. Der Wochenrückblick leiser (`woche`): der Held sofort, ohne größer zu werden, Licht innen an seiner Kante, ein Ring um sein Gesicht, ab 0,56 s der Rest. Ein anderer Monat aus dem Wähler im Blatt (`wechsel`): Kopf und Wähler stehen, der Meister steigt zuerst auf, ohne Auftritt. Zurück aus einem Blatt darüber und bei Bewegungsruhe stellt nichts vor. Gezeitet wird mit Klassen zu ihrer Zeit (`.vs-w` → `.vs-da`), nie mit wartendem `animation-delay`; ein Teil der Vorstellung (`.vs`) trägt sonst keine Bewegung. `vs` und `vs-*` sind Namen der Vorstellung und keines Bauteils: kein Markup trägt sie von sich aus, keine Regel außerhalb von `17-bewegung.css` nennt sie (die Erklärkarte heißt `.erklaer`/`ek-*`, das VS der Partie `.gegen`). Was unter dem Rand steht, wartet still, auch alles darin — Balken, Linien, Zellen, Säulen —, und kommt, wenn es 40 px vor dem Rand hereinkommt (`_vsPlanen`, `_vsKommt`), mehrere nacheinander; mit Licht nur das Team der Saison (`_vsLicht`), denn die Zeilen der Tabelle sind keine Karten, um die eins laufen könnte; ein zugeklapptes Teil, wenn es aufgeklappt hereinkommt. Was nachkommt (`rcpSpaetLaden`), rechnet erst nach dem ersten Bildschirm (`_vorstellungRest`) und kommt ebenso beim Hereinscrollen (`_vorstellungNach`). Der Tag mit den meisten Partien trägt im Kalender einen Rand, der einmal aufleuchtet.
- **Was ein Blatt oder Fenster verdeckt, steht still** (`_verdecken`, `.steht`): was dort endlos läuft, hält das CSS über `animation-play-state` an, nie `pause()`, und nur diese Elemente, nicht den ganzen Bereich; das Licht darunter verlischt. Beim Schließen läuft es weiter.
- **Nur, was man sieht, bewegt sich** (`_bewegungBeobachten`, `_lichtBeobachten`): was endlos läuft und nicht im Bild steht, hält über dieselbe Klasse `.steht` an und läuft weiter, wenn es hereinkommt — bemerkt an seinem Beginn (`animationstart`), wo immer es entsteht, die Lage aus einem IntersectionObserver ohne Layout. Beobachtet wird das nächste HTML-Element, nie ein Pfad oder eine Gruppe in einem SVG: Safari meldet SVG-Inhalt nie als sichtbar. Ein Licht endet, wenn seine Karte das Bild verlässt; was in einem Blatt, Fenster oder Hinweis eben erst hereinfährt, behält es in seiner ersten halben Sekunde. Was der Browser in einer Karte mit `content-visibility:auto` ohnehin nicht zeichnet, rechnet er auch nicht.
- **Im laufenden Betrieb zieht hin und wieder eine leise Linie um etwas, das zählt** (`_leisesLicht`, `_leiseZiel`, `_leisePlanen`, `LEISE_KARTEN`, `.kl-leise`): alle 7 bis 12 s eine Runde in 6,5 s, sanft an- und auslaufend, schmaler und gut halb so hell wie beim Ankommen, ohne Rahmen. Die Ziele wechseln reihum (`LEISE_FOLGE`) und kommen aus dem offenen Reiter und seiner Ansicht: Platz 1 bis 3 in Liga und Positionen, die Duos oben, das Podest der Awards, die Rekorde oben; dazwischen die Pille „News", wenn etwas ungelesen ist, „Match eintragen" und das Zeichen der Liga — dieselben Bedeutungen wie beim Ankommen [§C41], nie zweimal dasselbe hintereinander, nie zwei Lichter zugleich. Es beginnt auch, während man scrollt oder tippt. Eine Karte nur ganz im Bild; ausgesetzt unter einem Blatt oder Fenster, im Verlauf, auf einer versteckten Seite und während eines Aufbaus, dann nächster Versuch nach 2 s. Geplant vom Öffnen an.
- **Neue Daten nehmen das Licht nicht mit:** zeichnet die App denselben Reiter neu, wechselt es an dieselbe Stelle der neuen Ansicht und läuft weiter (`_lichtMerken`, `_lichtZurueck`). Ein Wechsel nimmt es nicht mit: die neue Ansicht hat ihr eigenes.
- **Abbrechbar:** jede Berührung, jedes Scrollen beendet den Aufbau (`_vorfuehrungEnde`) und den Auftritt eines Rückblicks (`_vorstellungEnde`); alles im Bild klingt in höchstens 240 ms aus (`_ausklingen`), statt in einem Bild umzuspringen, und steht, wo es hingehört, auch was darin wachsen sollte, und was darunter wartet, kommt beim Hereinscrollen. Das Licht läuft zu Ende — es verdeckt nichts.
- **Nur Drehung, Verschiebung und Deckkraft** (`transform`, `opacity`), kein Keyframe bewegt Breite, Höhe oder Lage: ein Balken ist so breit wie sein Anteil und wächst über `scaleX`, oder er ist so breit wie seine Bahn und wird hineingeschoben (`.pp-fill`); der Kegel des Lichts ist so groß wie die Diagonale seiner Karte, nicht größer. **An einem Element höchstens eine Bewegung auf `transform`**: zwei — auch wenn eine davon längst steht und nur ihren Endwert hält — rechnet Chromium jedes Bild im Hauptthread; Kommen und Atmen der Zeichen am Ring liegen deshalb auf zwei Elementen (`.pp-av-mark`, `.pp-av-mark > .d`).
- **Nach dem Aufbau lebt jede Karte im Feed leise weiter** (`SZ_RUHE`, `_szRuhe`, `.sz-r`, `ruhe…` in `16b-szenen.css`): jede Zeichnung hat eine Art, die zu ihr passt, an der Waage hebt und senkt es sich, beim Tauziehen ruckt es, über Metall zieht Licht, um eine Serie steigen Funken. Ein Takt dauert mindestens vier Sekunden und ruht darin die meiste Zeit; der Einsatz liegt je Karte woanders (`--rd`), Kopf und Fuß laufen nicht im Gleichschritt. Das Teil liegt neben dem SVG, nie darin: Safari zeichnete sonst das ganze Bild in jedem Schritt neu. Bei Bewegungsruhe ist es nicht da. Vorher baute sich jedes Bild einmal auf, und danach stand der Feed still.
- **Beim Scrollen kommt an, was unter dem Rand lag** (`_lebenAnkommen`, `LEBEN_KARTE`, `LEBEN_ZEILE`): eine Karte hebt sich ganz, in einer Tafel nur der Inhalt der Zeile, jede einmal. **Einmal:** was in einem Teil liegt, das selbst hereinkommt (`.bau`, `.staffel-k`, ein Rückblick), bewegt sich nicht noch einmal. **Am Rand schon zu sehen:** sie beginnt 50 bis 90 ms, bevor sie den Rand des Bereichs erreicht, der scrollt, im Blatt also den des Blatts (`_lebenBereich`, `LEBEN_VORLAUF`); was schon im Bild steht, kommt 48 ms auseinander, höchstens acht nacheinander. **Nie leer:** ab 2 px je ms (`LEBEN_SCHNELL`) steht sie sofort, noch unter dem Rand. Danach trägt kein Teil mehr eine Spur davon, und keine Karte trägt eine `transition` auf ihrer Deckkraft: die blendete sie ein zweites Mal ein. Das gilt für das, was ein Tippen gewählt hat; neue Daten stehen einfach da. Der Verlauf kommt so an, wenn man ihn öffnet, beim Blättern und Suchen nicht.
- **Die große Zahl eines Teils zählt einmal hoch** (`_zahlZaehlen`, `LEBEN_ZAHL`), in 0,85 s, erst ab vier und nie ein Ergebnis; sie behält dabei ihre Stellen, damit nichts neben ihr rückt; eine Berührung stellt jede sofort auf ihren Wert.
- **Leises Licht auf dem, was zählt** (`LEBEN_SCHMUCK`, `_lebenSchmuecken`, `leb-…` in `19-leben.css`): ein Schein hinter dem Ersten, ein Zug Licht über Gold, über den Aufmacher der Awards und den wichtigsten Knopf, ein Glanz auf Münze, Zeichen und legendärem Feld, Funken am Podest und am Helden eines Rückblicks, ein Ring am „+“ und um den letzten Punkt einer Serie. Ein Takt dauert mindestens vier Sekunden und ruht darin die meiste Zeit; die Einsätze liegen auseinander. Jedes ist ein eigenes Teil neben dem Inhalt, das erst dazukommt, wenn der Aufbau steht (0,9 s) und sein Träger im Bild ist: im ersten Bild trüge Platz 1 sonst Ebenen, die Platz 2 nicht hat. Im Kopf des Profils gibt es keines davon, und nach dem Speichern keinen Regen aus Konfetti.
- **Ein Band zieht, es blitzt nicht** (`--zug` in `00-tokens.css`; `lebZug`, `lebGlanz`, `glanzZug`, `glanzEinmal`, `ppBannerGlanz`): Licht, das über eine Fläche fährt, ist darauf über eine Sekunde zu sehen, beginnt knapp vor der einen Kante und endet knapp hinter der anderen, fast gleichmäßig. Es füllt genau das, woran es hängt (`_lebenAn` gibt dem Träger seinen Bezug). Auf einer Zeile läuft ein Licht: die Münze von Platz 1 glänzt, wenn das Band über sie zieht, nicht in einem eigenen Takt. Unter dem Finger wird keine Karte im Ganzen heller.
- **An einem Element auch höchstens eine Bewegung auf `opacity`:** blendet etwas ein und atmet danach, liegen beide auf zwei Elementen (`.leb-hof`, `.leb-hof::before`).
- **Licht unter dem Finger** (`.leb-druck`, `LEBEN_DRUCK`): wo man etwas antippt, geht einmal Licht von der Stelle aus; beginnt der Finger zu scrollen, verlischt es.
- **Der Hinweis nach einer Handlung zeigt seine Zeit** (`.toast-zeit`): ein Balken läuft ab, bis er geht.
- **Eine Karte im Feed bewegt sich nur im Bild** (`_feedKartenSicht`, `.im-bild`, `.nf-liste.sicht`): bis der Beobachter sie hereinmeldet, steht alles in ihr still, auch was sie beim Ankommen aufbaut. Dieselbe Auswahl wie `content-visibility`: was Chromium überspringen kann, erreicht kein `.steht` mehr. Welche Form ein Teil einer Karte hat, sagt eine Klasse an ihm (`_newsSpalte`), kein `:has()` auf den Inhalt: das rechnet bei jeder nachgereichten Karte den ganzen Feed neu.
- **Ein Bild, das eine Geschichte erzählt, beginnt, wenn man es sieht** (`_schussBeobachten`, `.schuss-wartet`, `.schuss-weg`): beim Kopf einer Partie zu null Bälle, Einschlag, Netz, Stand und Jubel gehören zu einem Ablauf, der erst anfängt, wenn das halbe Bild da ist, und beim Zurückscrollen von vorn. Tor und Gesichter stehen sofort: ein halb hereingescrolltes Bild ohne sie sieht leer aus. Alles darin läuft in einem Takt (`--ab` ist der Abstoß).
- **Bewegung lässt nichts verschwinden: kein Teil mit eigener Ebene in einem runden Ausschnitt ohne eigenen Stapel.** Was in einem Kreis, einer Karte oder einem Balken mit `overflow:hidden` und runden Ecken liegt und `z-index` oder `filter` trägt, gehört dem Stapel dieses Ausschnitts — der Ausschnitt trägt `isolation:isolate` oder ist ohnehin ein Stapel —, oder es trägt beides nicht. Das Gesicht (`.av.av-emoji`) hat gar keine Ebene darin: Glanz und Grund sind zwei Hintergründe des Kreises, das Emoji ein gewöhnliches Kind mit Textschatten.
- **Kein Schein über `filter`:** Symbole, Emojis, Marken und Zeichen, die nicht Teil einer Zeichnung sind, tragen ihren Schein als Text- oder Kastenschatten oder als Lichthof im Hintergrund (`radial-gradient`), nie als `drop-shadow`. Ein `filter` macht ein Teil für Safari zu einer eigenen Ebene. Was innerhalb eines SVG leuchtet (Feuer, Kurvenpunkte, Linien), wird mit seiner Zeichnung gemalt und darf.
- **Was noch nicht leuchtet, trägt keine Bewegung** (`_lichtWartet`, `.kl-wartet`): Licht und Band über Gold liegen bis zu ihrem Einsatz ohne Kasten (`display:none`) in ihrer Karte und beginnen dann ohne Verzögerung; das Band über dem Ersten des Podests ruht, bis die Karte steht. Im ersten Bild eines Aufbaus trägt jede Karte nur ihr eigenes Einblenden — Platz 1 nicht mehr als Platz 2.
- **Herunterziehen holt die Liga neu, aber nur, wer es meint** (`ZIEH_WEG`, `ZIEH_RUHE`, `#zieh`): oben auf der Seite, seit 400 ms ohne Scrollen, senkrecht (mehr als doppelt so steil wie quer), nicht in einem Bereich, der quer scrollt, ohne Blatt, Fenster und Eingabe (`_etwasOffen`), nach 140 px. Ein Ring kommt unter der Kopfleiste hervor, folgt dem Finger gedämpft und füllt sich mit dem Weg, voll in Acid; losgelassen holt er dasselbe wie ein Tipp auf die Liga (`_ligaAktualisieren`) und dreht sich, bis die Daten da sind, mindestens eine halbe Sekunde. Wer vorher loslässt oder zurückschiebt, hat nichts ausgelöst. Das Herunterziehen des Browsers bleibt aus (`overscroll-behavior` in `00-tokens.css`): es lädt die ganze Seite neu.
- **Der Knopf zum Eintragen steht immer da** (`#fab`): beim Scrollen, am Anfang und am Ende jeder Seite, auch in den Einstellungen; nur auf der Eingabe selbst nicht, wohin er führt. Am Ende jeder Seite ist unter ihm frei (`.content` lässt den Platz), damit er nichts verdeckt, was man nicht freischieben kann.
- **Bei Bewegungsruhe** (`prefers-reduced-motion`) steht alles sofort, ohne Licht; der Ring beim Holen dreht sich nicht.

## Stellen

`src/index.html` (Oberfläche im ersten Bild), `09d-bewegung.js` (`_startBereit`, `_startGeruest`, `kantenlicht`, `_aufbauen`, `_podestLicht`, `_glanzEinmal`, `_lichtMerken`, `_lichtZurueck`, `_bewegungNachRender`, `RUHIGE_REITER`, `_vorfuehrungEnde`, `_navSchlitten`, `_wechselBeginnt`, `_wahlSofort`, `_wechselSteht`, `_connBewegung`, `_pilleKommt`, `_hinweisBewegung`, `_blattStaffeln`, `_feedLicht`, `_fensterLicht`, `_verdecken`, `_fensterZu`, `_bewegungBeobachten`, `_feedKartenSicht`, `FEED_SICHT`, `_lichtBeobachten`, `_lichtWartet`, `_leisesLicht`, `_leiseZiel`, `_leisePlanen`, `_metallTon`, `VORSTELLUNG`, `_vorstellung`, `_vsBuehne`, `_vsHeld`, `_vsWarten`, `_vsDirekt`, `_vsPlanen`, `_vsKommt`, `_vsLicht`, `_vorstellungNach`, `_vorstellungRest`, `_vorstellungEnde`, `_vorstellungAus`), `06-db.js` (`showSeasonRecap`), `07b-rueckblick.js` (`showPotwRecap`), `05b-recap-teile.js` (`rcpSpaetLaden`, `rcpKalenderHtml`, `rcpTeamHtml`), `30-news-ui.js` (`newsBadgeRefresh`, `_newsToastZeigen`), `30a-news-karte.js` (`_renderNewsFeed`, `_newsFeedRest`, `_newsSpalte`), `16-sheet-infra.js` (`openSheet`, `_sheetForceClose`), `31-news-detail.js`, `18a-badge-popover.js`, `09-ui-infra.js` (`render`, `renderNav`, `_renderNachEingabe`, `schlittenFahren`, `ZIEH_WEG`, `ZIEH_RUHE`, `_ligaAktualisieren`, `FAB_WEG`), `06-db.js` (`setConn`), `05-nav-sheet.css` (der Schlitten), `06c-stand.js` (kein Stand → Gerüst), `37-boot.js` (`_startBereit`), `00-prolog.js`, `01-shell.css` (das Zeichen), `17-bewegung.css`; die runden Ausschnitte mit eigenem Stapel: `02-ranking.css` (`.av.av-emoji`), `06-misc.css` (`.pp-av-inner`, `.av-opt`, `.pp-pos-combined`, `.pp-rd`, `.pp-rank-card`, `.pp-slider`), `07-icons-profil.css` (`.nf-card`, `.bsh-card`, `.nd-chance-b`), `11-chronik.css` (`.lchron-wrap`); der Schein ohne `filter`: `05-nav-sheet.css` (`.ach-toast-ic`), `06-misc.css` (`.pp-tr .ic`), `07-icons-profil.css` (`.pp-tr .ic.svg-ic`, `.bsh-card-ic`, `.nf-gross-band svg`), `09-recap.css` (`.nd-ms-band svg`), `10-award-sheet.css` (`.aw-winner-crown`, `.aw-winner-shared-marker`), `11-chronik.css` (`.tmark`, `.pp-av-mark`), `15-zeichen.css` (`.zn-ti`). Dazu `09e-leben.js` (`_lebenAnkommen`, `_lebenKommt`, `_lebenEnde`, `_zahlZaehlen`, `LEBEN_SCHMUCK`, `_lebenSchmuecken`, `_lebenBereit`, `LEBEN_DRUCK`, `_reiterHuepft`) und `19-leben.css`.

## Prüfung

`tests/leben` (jedes Licht füllt genau seinen Träger, jedes Band ist über eine Sekunde zu sehen und kommt von außen; beim langsamen Scrollen ist jede Karte am Rand schon zu sehen, beim schnellen Wischen keine leer, auch in einem Blatt; in einem Teil, das hereinkommt, bewegt sich nichts noch einmal; eine Berührung mitten im Aufbau lässt ihn ausklingen; im ersten Bild kein leises Licht, danach nur `transform` und `opacity` im Takt ab vier Sekunden, keines im Kopf des Profils; Zahlen enden bei ihrem Wert, auch nach einer Berührung; neue Daten und das Blättern im Verlauf spielen nichts noch einmal; nach dem Ankommen bleibt keine Spur; das Licht unter dem Finger, die Zeit am Hinweis, der Verlauf hinter dem Fuß; bei Bewegungsruhe nichts davon).

`tests/feedleben` (jede Karte des Feeds lebt nach dem Aufbau weiter, auf mindestens sechs Arten, nur mit Verschiebung und Deckkraft, im Takt ab vier Sekunden, nie im SVG, außerhalb des Bildes und bei Bewegungsruhe nicht; bei zu null schlägt der Ball gleich nach dem Hereinscrollen ein, auch beim Zurückscrollen, und der Stand kommt mit ihm).

`tests/bedienung` (Herunterziehen holt erst ab 140 px oben auf der ruhigen Seite, nicht schräg, nicht nach dem Scrollen, nicht mitten auf der Seite und nicht unter einem Blatt), `tests/zeichen` (das Kreuz in Blatt, Story und Hinweiskarte kommt einmal herein; der Fuß trägt nie Glas). `tests/bewegung` (das Licht um Platz 1 bis 3 ist blasser und schmaler als um eine Story und fährt einmal herum; der Knopf zum Eintragen steht beim Scrollen und in jedem Reiter außer der Eingabe, und am Ende der Seite liegt nichts unter ihm; kein Keyframe bewegt Breite, Höhe oder Lage; die Balken einer Partie und des Positionsprofils wachsen und enden bei ihrem Anteil; die linke Spalte jeder Karte trägt ihre Form als Klasse; eine Ziffer auf der Kante liegt vor dem Kantenlicht).

`tests/start` (die Kopfleiste steht mit dem Zeichen, bevor ein Skript läuft, ohne Bild davor, die Pille „News" schon als Gerüst, still, ohne Ebene neben sich; mit dem Stand steht sie, bevor das Netz antwortet; ohne Stand das Gerüst, bis die Datenbank antwortet; beim Öffnen baut sich die Liga auf, mit Licht im Metall um Platz 1 bis 3, um das Zeichen und den Knopf; auch direkt nach dem Schließen wieder; nach seiner Zeit nichts übrig, auch kein leeres style-Attribut; der Punkt oben links beim ersten „verbunden"; bei Bewegungsruhe nichts davon; der Start lädt das große Symbol nicht), `tests/blatt` (im Feed läuft endlos nur, was im Bild steht, auch wenn das Öffnen das Layout erzwingt; im Profil trägt kein Element zwei Bewegungen auf `transform`; ein über die Leiste betretener Reiter baut sich auf, mit Licht im Metall, dessen Kegel die Karte deckt; nur transform und opacity; neue Daten nehmen das Licht nicht mit; nach seiner Zeit nichts übrig, gleich zurück kein zweites Mal; der leuchtende Schlitten steht unter dem gewählten Knopf; rechnet ein Reiter lange, fährt der Schlitten sofort und der Schleier überbrückt, und steht er, ist der Schleier fort; unter der Kopfleiste läuft dabei keine Linie, auch nicht, solange Daten kommen; ein Wechsel im Reiter wählt den Knopf vor der Rechnung, der Schleier beginnt unter dem Wähler, der Schlitten fährt über das Neuzeichnen hinweg weiter; die neue Liste baut sich unter dem stehenden Wähler auf, mit einem Licht je Platz und keinem alten; ebenso eine vergangene Saison und die Rekorde; dieselbe Wahl und neue Daten bauen nichts auf; dieselbe Ansicht glänzt erst nach der Pause wieder; um den Hinweis auf neue Stories fährt Licht, von der Pille ein Ring, nichts läuft endlos, die Pille gleitet herein, bei Bewegungsruhe nichts davon; der Feed kommt gestaffelt, mit Licht um die ungelesenen Stories im Bild, ohne eine Karte höher zu machen, beim Filtern nicht noch einmal; was das Blatt verdeckt, steht still und läuft danach weiter, und wechselt darunter eine Klasse, läuft danach nur die neue Bewegung; Story und Auszeichnung öffnen mit Licht genau an ihrer Kante, das ihnen nichts zu scrollen gibt und beim Scrollen endet, und sind geschlossen leer; im laufenden Betrieb eine leise, langsame Linie um eine Karte, die zählt und ganz im Bild steht, deren Licht endet, wenn sie das Bild verlässt, reihum zwischen den Plätzen, der Pille mit Neuem, dem Knopf und dem Zeichen, nie zweimal dasselbe hintereinander, nie um eine angeschnittene Karte, die Karte aus dem offenen Reiter und seiner Ansicht — auch gleich nach einer Berührung, nicht neben anderem Licht, nicht unter einem Blatt, alle 7 bis 12 s und nach einem ausgesetzten Versuch nach 2 s, nicht bei Bewegungsruhe; im Feed und im Profil steht, was endlos läuft und nicht im Bild ist, und läuft wieder, wenn es hereinkommt; mit einem Beobachter, der SVG-Inhalt wie Safari nie sichtbar meldet, läuft das Feuer im Profilkopf, und kein SVG-Inhalt wird beobachtet; kein Teil mit z-index oder Filter liegt in einem runden Ausschnitt ohne eigenen Stapel — in jedem Reiter, im Feed, in Stories jeder Art und den Blättern, mit Emoji als Gesichtern; kein Symbol, Emoji oder Zeichen trägt seinen Schein über `filter`; im ersten Bild trägt jede der ersten drei Karten nur ihr eigenes Einblenden, Licht und Band warten ohne Kasten und laufen danach — in Liga, Positionen, Duos und Awards; der Saison-Rückblick stellt vor, Bild für Bild gemessen: der Meister groß in der Mitte, dann auf seinem Platz, Platz 2 und 3, der Kranz, das Team, dann der Rest, nach weniger als zweieinhalb Sekunden, und danach wartet nichts im Bild; was nachkommt, rechnet erst nach dem ersten Bildschirm; unter dem Rand wartet die Tabelle still und kommt beim Hereinscrollen, mit Licht um Platz 1 bis 3; eine Berührung beendet die Vorstellung, alles im Bild steht sofort; die Woche stellt leiser vor, mit Licht und Ring um den Helden; ein anderer Monat ohne Auftritt, mit stehendem Kopf; der Kopf eines Rückblicks steht beim ersten Öffnen wie beim Wechsel, Marke, Titel und Wähler untereinander und auf der Mitte; kein Reiter und nicht „Partie bearbeiten" trägt eine Klasse der Vorstellung; zurück aus einem Blatt darüber und bei Bewegungsruhe nichts davon), `tests/start` (das Öffnen plant das leise Licht, Bewegungsruhe nicht; der Start zeichnet keine Zeichen der Laufbahn vor, das Profil die seines Rangs, und geschlossen zeichnet niemand weiter).

## Herleitung

Wie es dazu kam und was vorher falsch war — der Grund jeder Regel oben.

Beim Öffnen war bis zum ersten Skriptbefehl nur der dunkle Grund zu sehen:
`#app` war bis dahin versteckt, und auf einem Mittelklasse-Telefon dauert das
Übersetzen des Skripts rund eine halbe Sekunde. Danach stand die Liga mit
einem Schlag da. Gemessen (Chromium, CPU vierfach gedrosselt) malt die Seite
ihr erstes Bild bei 160 bis 290 ms, der erste Skriptbefehl läuft bei 400 bis
550 ms: was festes Markup ist, steht also, bevor das Skript übersetzt ist.

Der Entwurf (`mockup/start/`) überbrückte diese Zeit mit einem Startbild —
dem Zeichen der Liga in der Mitte, das danach in die Kopfleiste flog. Im
Einbau stand es zwischen dem Öffnen und der Liga; gewünscht war, dass die
Oberfläche sofort da ist. Es ist entfernt, und die Kopfleiste selbst steht
im ersten Bild. Ihr Zeichen war `icon.png` mit 1254 px und 1,2 MB — eine
eigene Anfrage und eine volle Dekodierung für ein Bild von 38 px — und kam
sichtbar später als alles andere; jetzt steht ein Bild von 7 kB in der Seite.

Eine Sperre zeigte nach einem Öffnen in den letzten fünf Minuten keine
Vorführung. Wer die App schloss und gleich wieder öffnete, sah nichts und
hielt die Effekte für kaputt. Sie läuft jetzt bei jedem Öffnen. Das Podest
glänzte zuerst einmal je Reiter und Sitzung: wer später zur Woche oder
zurück zur Saison kam, sah nie wieder Licht. Je Ansicht mit 45 s Pause
sieht es, wer ankommt, und nicht, wer zwischen zwei Ansichten hin- und
herschaltet.

Die Vorführung gehört echten Anlässen: dem ersten Bild eines Starts und
jedem Wechsel, den ein Tippen wählt. Zuerst baute sich nur ein über die
Leiste betretener Reiter auf; Zeitraum, Saison, Spieler und Duos, Awards,
Rekorde und Chronik wechselten ohne jede Bewegung, und auf einem langsamen
Telefon stand nach dem Tippen auf „Gesamt" alles still, bis gerechnet war —
auch der gedrückte Knopf. Ein `render` von anderswo — neue Daten, die
Prüfumgebungen der Tests, die die Ansicht direkt zeichnen — baut weiter
nichts auf. Das Verblassen der ganzen Liste bei jedem Filter wirkte schon
einmal wie ein Neustart (01-shell.css); deshalb stehen Überschrift und
Wähler, und nur was darunter neu ist, kommt.

Beim ersten Einbau der inneren Wechsel wanderte das Licht der alten Ansicht
mit in die neue: dieselbe Stelle im Baum ist in der Woche ein anderes
Element als in der Saison, und Platz 1 der Woche trug sein Licht und das
der Saison. Eine vergangene Saison steht in einem Rahmen ohne Kasten
(`display:contents`); als ein Teil bewegte er nichts sichtbar und nahm die
Wähler mit. Die Rekorde kamen als drei große Blöcke statt Karte für Karte.

Der Schlitten eines Wählers fuhr vorher erst nach der Rechnung los. Fährt er
sofort, zeichnet das Neuzeichnen einen neuen Wähler mitten in der Fahrt; er
sprang dann ans Ziel. Er fährt jetzt dort weiter, wo der alte war: seine
Transition beginnt um die vergangene Zeit später, gezählt ab dem Bild, mit
dem der Compositor die Fahrt übernahm. An der alten Transition ist der
Stand nicht abzulesen — solange der Hauptthread rechnet, steht sie für ihn
noch am Start, während sie im Bild längst fährt.

Gemessen (vierfach gedrosselt, verschachtelt, Median aus 16) kostet die
Bewegung eines inneren Wechsels 20 bis 30 ms bis zum ersten Bild, innerhalb
der Streuung: Awards 230 statt 201 ms, Rekorde 192 statt 170 ms. Der Aufbau
läuft etwas ruhiger als beim ersten Einbau (45 statt 30 ms Abstand, 0,56
statt 0,42 s je Teil); schneller wirkte er auf dem Telefon hektisch.

Die Platzziffer rückte auf die Oberkante ihrer Karte und blieb in der Ebene
unter dem Licht: die Linie lief durch die Ziffer, in der Ewigen Tafel, bei den
Awards, im Rückblick und in der Chronik. An der News-Pille war derselbe Fehler
schon behoben, aber nur dort; die Prüfung fährt jetzt jede Karte ab.

Um das Podest leuchten drei Karten untereinander zugleich. In derselben Stärke
wie um eine einzelne Story standen dort drei helle Rahmen mehrere Sekunden
lang, um Gold zwei Striche nebeneinander (Linie und Schein), und die Linie fuhr
noch anderthalbmal weiter: das Licht war heller als die Zahlen darin. Die
Bewegung blieb, die Stärke ging zurück.

Das Kantenlicht war zuerst nur im Profilkopf. Als Bauteil [§C27] trägt es
überall dieselben Bedeutungen; eine weitere machte jede unklar. Nach gut einer
Sekunde war es im Entwurf vorbei, bevor man die Karte angesehen hatte — es
steht deshalb einige Sekunden und blendet dann langsam aus. Kam in dieser
Zeit die Antwort der Datenbank, zeichnete die App die Liste neu, und das
Licht verschwand mitten im Leuchten mit den alten Zeilen; es wechselt jetzt
an dieselbe Stelle der neuen Liste. Ein Kegel so groß wie im Profilkopf
(1400 px) kostete bei dreifacher Pixeldichte ein Vielfaches an Speicher.

Beim Reiterwechsel blieb auf einem langsamen Telefon die alte Pille
gemessen 640 ms stehen: jeder Knopf trug seine eigene, und ihr Umfärben
wartete wie alles andere auf das Ende der Rechnung. Ein Schlitten, der nur
verschoben wird, fährt auf dem Compositor, ohne den Hauptthread. Gemessen
(vierfach gedrosselt, warme Reiter, Median aus 30) bleibt der Wechsel gleich
schnell: 57 ms bis zur neuen Ansicht, 136 ms bis zum gemalten Bild (vorher
141 ms).

Die Pille „News" erschien zuerst unvermittelt, sobald die Stories mit der
Datenbank abgeglichen waren — nach dem Netz, sichtbar später als alles
andere, und bis dahin war an ihrer Stelle eine Lücke. Sie steht jetzt als
Gerüst da und füllt sich; mit dem Stand des Geräts gemessen 34 ms nach der
Liga, ohne Stand (allererster Start) nach dem Abgleich. In ihrem Gerüst lief
zuerst derselbe Schimmer wie im Gerüst der Liga, eine Ebene, die links neben
der Pille beginnt und von ihrem runden Rand abgeschnitten werden sollte.
Safari auf dem iPhone schnitt die laufende Ebene dort nicht ab, und solange
der Start den Hauptthread hielt, stand ein heller Streifen fünf Sekunden
lang still neben der Pille in der Kopfleiste. Das Gerüst der Liga hat keinen
runden Rand, und sein Streifen beginnt links außerhalb des Bilds.

Nach dem Öffnen stand die Liga still, bis man etwas antippte; gewünscht war,
dass die Lichter hin und wieder an einzelnen Karten wiederkommen, als leises
Spiel, das nicht stört. Es ist dieselbe Zeichnung mit derselben Bedeutung —
eine dritte hätte jede unklar gemacht [§C41] — und nie dort, wo jemand
gerade etwas tut. Zuerst kam alle 30 bis 55 s das Licht des Ankommens, nur
halb so hell, immer um Platz 1 bis 3: zu selten, um die Liga lebendig
wirken zu lassen, und mit seinen drei Runden und dem aufleuchtenden Rahmen
zu schnell, um ruhig zu sein. Jetzt kommt es öfter, aber als eine einzige,
langsame Runde ohne Rahmen, und wandert über das, was zählt. Ein laufendes
Licht kostet den Hauptthread nur den Grundpreis jeder Animation in Chrome,
gleich ob Ring, Schein oder beides (gemessen vierfach gedrosselt rund 8 ms
je Sekunde, ohne Licht unter 1 ms): kein Stil, kein Layout, kein Malen.
Es wartete danach noch 4 s nach jeder Berührung: wer sich durch die App
bewegte, sah es nie. Und es kannte nur Karten der Rangliste, der Duos und
des Podests; in Rekorden und Verlauf zog es um Pille, Knopf und Zeichen,
nie um das, was der Reiter zeigt.

Was endlos läuft, lief auch, wo es niemand sah. Im Feed waren es 24 bis 27
Bewegungen der Karten — Glanz, Atmen, Puls —, die meisten weit außerhalb
des Bilds; Chrome hält sie dort nicht an. In Ruhe kostet das wenig, denn
der Compositor dreht sie, aber jedes Bild beim Scrollen rechnete sie alle
auf dem Hauptthread mit. Gemessen (vierfach gedrosselt, 40 Schritte durch
den Feed) sank mit dem Anhalten der Hauptthread von rund 1060 auf 620 ms je
Sekunde, die Bilder über 34 ms von rund 90 auf 34 bis 42, das längste von
517 bis 700 auf 117 bis 200 ms.
Im ersten Einbau beobachtete der Beobachter das bewegte Element selbst. Die
Bilder des Feuers sind Pfade im SVG des Avatars, und Safari meldet SVG-Inhalt
dem IntersectionObserver nie als sichtbar: auf dem iPhone stand das Feuer im
Profilkopf und in der Rangliste still, in Chromium lief es.

Blätter und die beiden Fenster liegen hinter einem Vorhang mit Unschärfe,
und jedes Bild einer Bewegung darunter rechnete sie neu — die Lichter über
Titeln in den Awards, der Puls des Punkts oben links. Angehalten wurde
zuerst mit `pause()` und `play()`: danach pulsierte der Punkt auch nach
„verbunden" weiter, und wechselte seine Klasse unter dem Blatt, liefen zwei
Pulse nebeneinander, die der Hauptthread in jedem Bild rechnete. Chrome
löst eine CSS-Animation, die einmal über die Schnittstelle gesteuert wurde,
von ihrer Regel. Jetzt hält das CSS an, und zwar nur, was läuft: eine
Klasse am ganzen verdeckten Bereich rechnete den Stil jedes Knotens neu,
in den Awards gemessen 65 ms beim Anhalten und 45 ms beim Fortsetzen
(vierfach gedrosselt) — das Fortsetzen mitten im Zuschieben des Blatts. An
den laufenden Elementen allein sind es 6 und 1 ms. Geschlossen behielten Story und
Auszeichnung ihren Inhalt, unsichtbar und mit allem, was darin endlos lief.
Ihr Licht lag im ersten Einbau im Fluss: der Inhalt einer Story steht in
einer Ebene (`.nd > *`, relative), und der Ring wurde ein vier Pixel
breiter Block am Ende, der dem Fenster Höhe zum Scrollen gab; in den Karten
des Feeds machte dieselbe Regel die Karte höher.

Gemessen wird beim Aufbau nichts: welche Teile im Bild stehen, sagt die
Reihenfolge. Eine vererbte Variable als Verzögerung ließ im Entwurf jeden
Knoten darunter seinen Stil neu rechnen, und ein Messen des Layouts im
ersten Bild kostete gemessen bis zu 1,3 s Hauptthread.

Auf dem iPhone standen Gesichter manchmal als leere graue Kreise da — im
Feed, im Blatt einer Partie, in der Liste eines Tafel-Moments —, in
derselben Karte daneben die Gesichter der Monatstabelle vollständig. Das
Emoji eines Gesichts lag mit `z-index:2` und einem `filter` über dem Kreis,
sein Glanz als `::after` mit `z-index:1`, und der Kreis selbst war kein
Stapel: beide Ebenen gehörten dem Stapel der Karte oder des Fensters. Läuft
dort eine Bewegung — der Aufbau, die Nadel der Siegchance, ein Licht an der
Kante —, legt Safari jedes Teil, das danach gemalt wird und sie überdecken
könnte, auf eine eigene Grafikebene, und die muss der runde Rand des
Kreises von außen schneiden. Genau diese Ebenen zeichnete es manchmal gar
nicht: übrig blieb der graue Grund. In der Monatstabelle liegt jedes
Gesicht in einem verschobenen Behälter, der damit sein eigener Stapel ist —
dort fehlte nie eines. Eine Suche über alle Reiter, den Feed, jede Art von
Story und die Blätter fand dasselbe Muster an 699 Gesichtern und in zehn
weiteren Behältern: das große Gesicht im Profil und die Auswahl der
Gesichter, Zeichen mit Schein auf den Auszeichnungskarten, Teile im Profil,
der Strich auf dem Balken der Siegchance, die stehende
Namensspalte der Chronik und die Teile der Karten, die damals ohne
`content-visibility` lagen (Breaking, große Karten). Chromium zeichnet all das richtig, deshalb fiel
es in keiner Suite auf; geprüft wird jetzt das Muster selbst.

Der Stapel allein half den Zeichen nicht. Auf den goldenen Karten im Blatt
der Auszeichnungen fehlte das Zeichen weiter oder kam spät, obwohl jede
Karte ihr eigener Stapel war: das Zeichen trug seinen Schein als
`drop-shadow`, und ein `filter` macht ein Teil für Safari zu einer eigenen
Ebene — dieselbe Ebene, die schon das Emoji im Gesicht verloren hatte. Der
Schein steht jetzt als Lichthof im Hintergrund, als Text- oder
Kastenschatten; Kronen, Marken in der Rangliste, die Sterne unter jedem
Wappen und das Zeichen im großen Band trugen denselben `filter`.

Platz 1 kam auf dem iPhone in jedem Reiter sichtbar nach Platz 2 und 3. Licht
und Band legte `_podestLicht` vom ersten Bild an in ihre Karte und ließ sie
über `animation-delay` warten — eine wartende Animation ist für Safari schon
eine laufende, mit eigener Ebene. Jede der drei Karten trug damit im ersten
Bild Kegel, Schein und Rahmen, Gold dazu das Band, zweieinhalb Karten
breit; im Podest der Awards lief über dem Ersten außerdem das dauerhafte
Band. In Chromium kam Platz 1 trotzdem zuerst — gemessen 308 gegen 358 ms
—, auf dem Telefon nicht.

Der Saison-Rückblick kam zuerst wie jedes andere Blatt, acht Teile 45 ms
auseinander, der Meister als eine Karte auf dem Podest unter vielen.
Gewünscht war eine Vorstellung, die das Wichtigste zuerst zeigt — der
Meister groß, der sich auf seinen Platz setzt, dann das Team der Saison,
dann alles andere —, schön und flüssig, aber nicht nervig und nicht zu
lang, und für die Woche dasselbe weniger spektakulär. Nach gut einer
Sekunde steht der Meister, ab 1,85 s kommt der Rest; wer
früher weiter will, tippt oder scrollt. Beim Durchblättern der Monate im
Blatt kam der große Auftritt jedes Mal wieder, zwei Sekunden je Monat, und
der Kopf mit dem Monat, auf den man eben getippt hatte, blendete aus und
wieder ein: der Wechsel stellt deshalb ohne Auftritt vor, und der Kopf
steht. Zurück aus einem Profil kam der Auftritt ebenfalls wieder.

Unter dem Rand wuchsen Balken, Linien, Zellen und Säulen beim Öffnen, wo
niemand sie sah; wer hinunterscrollte, fand fertige Bilder. Gemeldet erst
an der unteren Kante, stand beim Scrollen eine halbe Sekunde lang eine
leere Fläche, wo die Tabelle hingehörte — sie kommt deshalb 40 px früher.
Was nachkommt, kostet beim ersten Öffnen gemessen 790 ms Hauptthread
(vierfach gedrosselt, Juli); zur alten Zeit gerechnet, 380 ms nach dem
Öffnen, hielte es die Zeitgeber der Vorstellung so lange an, und Platz 2,
Platz 3 und der Kranz kämen auf einmal. Es rechnet deshalb nach dem ersten
Bildschirm.

Die Erklärkarte über jedem Reiter nannte ihren Kopf `.vs-kopf`, mit
`display:flex`. Dieselbe Klasse hängt die Vorstellung an den Kopf eines
Rückblicks, und die Regel der Karte galt überall: beim ersten Öffnen eines
Saison- oder Wochenrückblicks standen Marke, Monat und Wähler nebeneinander,
nach dem Wechsel des Monats — ohne `.vs-kopf` — wieder untereinander. Das VS
im Baukasten der Partie hieß `.vs`, und `.sheet.show .vs` griff im Blatt
„Partie bearbeiten" darauf. Die Namen der Vorstellung gehören seitdem ihr
allein.

**Herunterziehen.** Die Geste gab es nicht: das Herunterziehen des Browsers
war mit `overscroll-behavior` aus, weil es die ganze Seite neu lud, und an
seiner Stelle stand nichts. Man erwartet sie auf jedem Telefon, also gibt
es sie. Aber eine Geste, die beim Lesen auslöst, ist schlimmer als keine:
wer eine lange Tabelle mit Schwung nach oben schiebt, kommt oben an und
zieht weiter, und wer quer durch einen Wähler wischt, driftet nach unten.
Daher die Ruhe vor der Berührung, die Richtung, der Bereich, der quer
scrollt, und der lange Weg; wer loslässt, bevor der Ring voll ist, hat
nichts getan.

Der Knopf zum Eintragen machte beim Scrollen nach unten Platz, weil er über
der Elo der untersten Zeile lag. Wer eintragen wollte, suchte ihn dann: er
war mal da und mal nicht, und der Weg zurück nach oben war länger als die
eine verdeckte Zahl, die ein Finger freischiebt.

Die Balken einer Partie bewegten ihre Breite und kosteten in jedem Bild ein
Layout der Karte. Die Balken des Positionsprofils sollten dasselbe tun und
standen von Anfang an fertig da: `width:0 !important` in einem Keyframe ist
ungültig, der Browser lässt die Angabe weg. Teurer war etwas, das keine
Bewegung ist: das CSS fragte jede linke Spalte einer Karte mit `:has()`, ob
sie ein Gesicht oder einen Wert trägt. Während der Feed Karte um Karte
nachreichte, rechnete der Browser dafür jedes Mal alle Schriftteile neu,
gemessen 220 statt 132 ms Stil in der ersten Sekunde (CPU vierfach
gedrosselt).

Nach dem Aufbau stand jede Ansicht außer dem Feed still, und der erste
Entwurf des neuen Stils las sich dadurch „trostlos“. Das leise Licht, das
Ankommen beim Scrollen und die zählenden Zahlen sind die Antwort darauf.
Beim Einbau rechnete die offene Liga zuerst in jedem Bild den Stil neu,
60-mal je Sekunde: der Schein hinter dem Ersten blendete ein und atmete am
selben Element, und das Einblenden hielt seinen Endwert fest. Auf zwei
Elemente verteilt ist es wieder null. Und der Reiter der Rekorde trug sechzig
Lichter, von denen fünf zu sehen waren; jetzt kommt ein Licht dazu, wenn sein
Träger ins Bild kommt. Das Licht am Rand des Profilkopfs ist entfallen.

Das Ankommen beim Scrollen ruckelte anfangs an fünf Stellen. Zeilen in einer
Tafel, die selbst hereinkam, blendeten doppelt ein und standen halb
durchsichtig da. Der Vorlauf rechnete gegen das Fenster und galt deshalb in
keinem Blatt, denn ein Blatt schneidet ab, was darunter liegt. Beim Wischen
durch die Rekorde blieben Zeilen bis zu zehn Bilder leer, weil jede auf die
vor ihr wartete. Wer gleich nach dem Tippen weiterscrollte, sah alle Karten
in einem einzigen Bild auf volle Deckkraft springen. Und sechs Kartenarten
trugen `transition:.15s` für alles: fiel die Klasse des Ankommens weg,
blendete der Browser sie über diese Regel ein zweites Mal ein. Eine Zahl, die
von null an zählte, wuchs dabei von einer auf drei Stellen und schob, was
neben ihr stand.

Im neuen Stil liegt der Fuß eines Blatts ein paar Pixel höher. Beim
Saison-Rückblick meldete ihn der Beobachter deshalb vor dem ersten Abschnitt,
und weil jedes Teil auf das zuletzt gemeldete wartete, kam der Rest erst nach
der Zeit des Fußes, eine Sekunde nach dem Team der Saison. Ein Teil, dessen
eigene Zeit früher liegt, behält sie jetzt (`_vsPlanen`).

Über Platz 1 der Liste zog alle neun Sekunden ein goldenes Band, und
daneben schoss alle sechs ein weißer Streifen über die ganze Karte: der
Glanz der kleinen Platzmünze. Er füllt mit `inset:0` den nächsten Träger mit
Bezug, und den hatte nur die Zeile, nicht die Münze. Zu sehen war er 0,2
Sekunden. Auch die richtigen Bänder waren zu schnell. Ihre Dauer von ein bis
zwei Sekunden stimmte, aber die Kurve `--ease` legt den größten Teil des
Wegs in den ersten Zehnteln zurück, und ein Teil der Strecke lag weit
außerhalb: auf der Karte blieben 0,3 bis 0,8 Sekunden. Gemessen wird deshalb,
wie lange ein Band auf seiner Fläche steht, nicht wie lange es läuft.

Der Einschlag bei einem 10:0 kam „manchmal etwas zeitverzögert“. Der Ablauf
begann mit der Karte, achtzig Pixel unter dem Bildrand, und hielt außerhalb
des Bilds mitten im Takt an. Wer zurückscrollte, landete in der langen Pause
und wartete gemessen 6,4 Sekunden; beim ersten Mal war es eine gute Sekunde,
und der Stand stand längst da. Ball und Lichtring hielt je ein eigener
Beobachter an, danach liefen sie bis zu 150 ms auseinander. Jetzt schlägt der
Ball nach einer knappen halben Sekunde ein, beim Zurückscrollen wieder.
