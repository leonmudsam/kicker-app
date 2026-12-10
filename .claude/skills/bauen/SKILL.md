---
name: bauen
description: Führt den Bauablauf der Kicker-Liga aus (CLAUDE.md §1): bauen, kopieren, Verzeichnisse erzeugen, Wächter und auf Wunsch alle Suiten. Nur der Koordinator ruft ihn.
---

Führe im Wurzelverzeichnis dieser App nacheinander aus und brich beim ersten
roten Schritt ab:

1. `node tools/build.mjs`
2. `cp dist/index.html dist/sw.js .`
3. `node tools/doku.mjs`
4. `node tools/check.mjs` — jede Zeile ohne ✓ ist ein Befund.
5. Nur wenn gewünscht oder vor einem Commit: `node tests/run.mjs` im
   Hintergrund (rund eine Viertelstunde, nie zwei Läufe zugleich). Meldet er
   nur eine falsche Zahl der Checks in `tests/README.md`, wird die genannte
   Zahl übernommen.

Melde das Ergebnis knapp: welche Schritte grün waren, und zu jedem roten die
Zeile, die ihn nennt. `git status --short index.html sw.js` nach dem Commit
muss leer sein.
