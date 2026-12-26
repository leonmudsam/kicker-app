# §C47 Das Fenster „App installieren“

## Regel

- **Einmal je Gerät.** Wer die Liga auf dem Telefon im Browser öffnet, sieht beim Start ein Fenster, das zeigt, wie sie als App auf den Startbildschirm kommt. Nach seinem Knopf kommt es auf diesem Gerät nicht wieder, auch nicht nach einem Update; in den Einstellungen steht es unter „Als App“ weiter bereit. Wer die Seite jedes Mal verlässt, ohne zu drücken, sieht es höchstens dreimal (`INST_HOECHSTENS`). Merkt sich ein Gerät nichts, kommt es nie von selbst.
- **Nur, wo es etwas zu installieren gibt** (`_instArt`): nicht in der installierten App, nicht auf dem iPad, nicht am Computer. Dort gibt es auch den Eintrag in den Einstellungen nicht.
- **Es zeigt den Weg, den genau dieses Gerät gehen kann** (`_instGeraet`): das iPhone in Safari den Film mit den Schritten seiner Fassung, jeder andere Browser auf dem iPhone den Weg nach Safari, Android einen Knopf, sobald der Browser die Installation freigibt (`beforeinstallprompt`), ein Fenster in einer anderen App und der Browser von Samsung den Weg nach Chrome. Aus dem von Samsung führt ein Knopf direkt hinüber (`_instChromeWeg`); wer so in Chrome ankommt, sieht das Fenster dort in jedem Fall (`?app`), auch ohne Freigabe und auch, wenn es dort schon einmal zu war. Gibt Android nichts frei, startet die Liga nach höchstens anderthalb Sekunden (`INST_FRIST_MS`) ohne Fenster, und erst der dritte Start zeigt den Weg über das Menü. Eine Freigabe, die später kommt, unterbricht nichts.
- **Es steht mittig und schließt nur mit seinem Knopf.** Daneben tippen lässt es kurz nachgeben, ein ✕ und ein Wischen gibt es nicht. Die Zurück-Taste schließt, was oben liegt, wie überall; gemerkt wird das nicht.
- **Erst das Fenster, dann die Liga, dann der Rückblick** (`_instLage`, `_instVorLiga`, `_instHaelt`): solange es beim Start steht, ist die Liga dahinter nicht zu sehen und baut sich nicht auf, kein Rückblick öffnet sich [§C31] und kein Hinweis auf eine Story kommt. Geladen wird dahinter wie immer. Ist es zu, baut sich die Liga auf (`_oeffnungZeigen`) [§C43], danach kommen Rückblick und Hinweis.
- **Der Film beginnt, wenn jemand auf Abspielen tippt.** Bis dahin steht er auf dem ersten Schritt, das Ziel gerahmt, ohne Finger. Tippen hält ihn an, Wischen geht einen Schritt vor oder zurück, die Striche springen; am Ende steht er still. Bei „Bewegung reduzieren“ blättert der Knopf von Bild zu Bild.
- **Gezeichnet ist nur, was man antippt.** Safari ist nachgezeichnet, das Übrige liegt als stille Fläche da; ein Schritt nennt Zeichen oder Wort, wie es auf dem Telefon steht. Rahmen und Fingerkuppe bleiben auf ihrem Ziel.
- **Das Fenster passt auf jedes Telefon ohne Scrollen**, bis 320 × 480 px: auf niedrigen Bildschirmen wird das Bild kleiner (`--fk`), Schrift und Knopf nicht.
- **Das Manifest nennt drei Symbole:** 192 und 512 px, wie Android sie für eine App aus dem Browser verlangt, und eines mit Rand (`maskable`), das ein runder Ausschnitt nicht anschneidet. `tools/symbol.cjs` erzeugt sie.

## Stellen

`36a-installieren.js` (Gerät, Merkzettel, Reihenfolge, Fenster, Android, Einstellungen), `36b-installieren-film.js` (Zeichnung, Film, Gesten; in beiden Apps dieselbe Datei), `20-installieren.css`, `01-shell.css` (das Logo als gemeinsames Bild), `09d-bewegung.js` (`_oeffnungZeigen`), `09-ui-infra.js` (Zurück-Taste), `06-db.js`, `07b-rueckblick.js`, `18b-abschied.js` (die drei Rückblicke fragen `_instHaelt`), `30-news-ui.js` (`_isSheetActive`), `01-update.js` (`_updMittendrin`), `37-boot.js`, `manifest.webmanifest`, `tools/symbol.cjs`.

## Prüfung

`tests/installieren` (dieselbe Datei in beiden Apps, je Lage ein eigenes Gerät mit eigenem Speicher: fünfzehn Kennungen von Browsern bekommen den richtigen Weg; der Browser von Samsung führt nach Chrome, und dort kommt das Fenster einmal, ohne in der Adresse zu bleiben; Computer, iPad und installierte App kein Fenster, keinen Eintrag und die Liga samt Rückblick wie immer; auf dem iPhone steht erst das Fenster, dann baut sich die Liga auf, dann kommt der Rückblick; daneben tippen schließt nicht; nach dem Knopf kommt es weder beim nächsten Start noch in einer neuen Fassung, ohne ihn dreimal; Android mit, ohne und mit später Freigabe; der Film steht bis zum Tippen, jeder Rahmen liegt auf seinem Ziel, der Finger trifft es; Tippen, Wischen, Striche, Ende; 320, 360 und 375 px ohne Scrollen; Manifest und Symbole).

## Herleitung

Die Liga ist eine Seite im Browser. Als App auf dem Startbildschirm öffnet
sie ohne Adressleiste und Tabs, aber das wusste nur, wem es jemand gezeigt
hatte. Auf dem iPhone kann keine Seite sich selbst speichern: Apple gibt
dafür nichts frei, der Weg führt über das Teilen in Safari und heißt in jeder
Fassung etwas anders. Deshalb zeigt dort ein Film die Schritte, auf Android
ein Knopf.

**Das Fenster kam in den Entwürfen erst als Blatt von unten.** Ein Blatt
schließt mit einem Wisch, und der Hinweis war weg, bevor ihn jemand gelesen
hatte. Es steht deshalb in der Mitte und schließt nur mit seinem Knopf — und
weil ein Fenster, das man wegdrücken muss, beim zweiten Mal stört, kommt es
danach nicht wieder.

**Ohne eine Reihenfolge lief das Öffnen unter dem Fenster ab.** Die Liga
baute sich dahinter auf, und am Montag schob sich der Wochenrückblick
darüber. Wer das Fenster schloss, stand vor einer fertigen Liga oder hatte
zwei Fenster übereinander.

**Der Film lief von selbst los.** Wer erst den Titel las, war schon bei
Schritt zwei. Jetzt beginnt er, wenn jemand so weit ist.

**Der Fingerzeig zog am Ende eines Schritts zur Seite weg**, und man suchte,
wohin er zeigt. Rahmen und Kuppe blenden dort ein und aus, wo getippt wird.

**Der Browser von Samsung bekam erst denselben Knopf wie Chrome.** Er baut
beim Installieren ein eigenes Paket, und das hält Android auf neueren Geräten
als „Unsichere App“ an; ob er die Freigabe überhaupt noch schickt, sagen die
Quellen verschieden. Der Weg über sein Menü endet an derselben Stelle. Chrome
liegt auf diesen Telefonen schon bereit, deshalb führt der Knopf dorthin.
Darüber stand zuerst „Das geht in Chrome.“, ein Satz, der nur den Knopf
ankündigte. Jetzt steht dort dieselbe Zeile wie in jedem anderen Browser.

**Die Kennung des iPhones hinter „iPhone OS“ steht seit iOS 26 still**, sie
nennt auch auf neueren Geräten 18. Gelesen wird die Fassung von Safari
(`Version/`); eine, die es noch nicht gibt, bekommt die neuesten Schritte.
