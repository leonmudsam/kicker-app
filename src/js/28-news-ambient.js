// ─── §11.1b — Ambiente Fun-Fact-Stories (v8.5, v9.5) ─────────────────
// Erzeugt Fun Facts / persönliche Nuggets / Rivalitäten / Historie, damit der
// Feed auch OHNE neue Matches lebendig wirkt.
//
// KERNPRINZIP (kein Spam, Cross-Device-konsistent):
//   - RHYTHMUS: hoechstens ein Fun Fact pro Tag, fest um 15:00 Uhr, und nur
//     an den AMBIENT_RUHE_TAGE Kalendertagen nach dem letzten Spieltag.
//     Verpasste stille Tage im Feed-Fenster werden beim naechsten Oeffnen gefuellt.
//   - Story-ID ist tages+stunden-deterministisch: `ambient_<datum>_<stunde>`.
//     → ON CONFLICT DO NOTHING beim Upload: der erste Insert gewinnt den
//       Timestamp, alle Geräte sehen exakt dieselbe Story.
//   - Welchen Fun Fact der Slot zeigt, entscheidet ein aus dem Datum geseedeter
//     Pseudo-Zufall (mulberry32) — „random" fürs Gefühl, aber überall identisch.
//   - COOLDOWN: Fun-Fact-Typen, die in den letzten AMBIENT_COOLDOWN_DAYS Tagen
//     schon liefen, werden gesperrt → Rotation statt vorhersehbarer Reihenfolge,
//     keine schnellen Wiederholungen. Hat keine Frage etwas Frisches, springt
//     eine Grundfrage ein (`grund`), danach lösen sich die Sperren: ein
//     fälliger Tag bleibt nie leer.
//   - Die Inhalte stammen aus echten Daten (allPlayerStats, H2H-Map, Scores) —
//     nichts wird erfunden. Liefert ein Template kein Ergebnis (zu wenig Daten),
//     wird deterministisch das nächste genommen.
function _buildAmbientStories(now, pm, nameOf, tagesStories){
  const out = [];
  if(!Array.isArray(AMBIENT_SLOTS) || !AMBIENT_SLOTS.length) return out;
  // Taeglich; _isAmbientDay ist derzeit immer true.
  if(!_isAmbientDay(now)) return out;

  // Wann jede Frage zuletzt im Feed stand: eine Rangliste vergleicht mit
  // dem Stand dieses Tages, denn neu ist, was sich seit der letzten Karte
  // derselben Frage bewegt hat [§C33].
  const zuletztJe = {};
  (Array.isArray(_cache._stories) ? _cache._stories : []).forEach(s => {
    const m = s && typeof s.id === 'string' ? /^ambient_(\d{4}-\d{2}-\d{2})_/.exec(s.id) : null, sub = m && s.dataRef && s.dataRef.sub;
    if(!sub) return;
    const t = new Date(m[1] + 'T15:00:00').getTime();
    if(t <= now.getTime() && !(zuletztJe[sub] >= t)) zuletztJe[sub] = t;
  });
  const templates = _ambientTemplatePool(now, pm, nameOf, zuletztJe);
  if(!templates.length) return out;

  // ── Fällige Slots samt Nachlauf ──────────────────────────────────────
  // Ein Slot entsteht beim ersten Öffnen nach 15 Uhr. Wurde die Liga mehrere
  // Tage nicht geöffnet, werden stille vergangene Tage des Feed-Fensters
  // deterministisch nachgetragen. Tage mit Partien oder Saisonabschluss
  // bleiben frei, ebenso jeder Tag nach den AMBIENT_RUHE_TAGE Tagen, die
  // auf den letzten Spieltag folgen. Ein persistierter Slot wird
  // nie neu gezogen.
  //
  // Der Zeitstempel ist die SLOT-STUNDE und nicht der Moment des Entstehens.
  // Er war einmal `now`; damit nannte die Karte die Uhrzeit ihres Lesers und
  // nicht 15:00. Schlimmer: `event_at` gewinnt beim ersten Insert
  // und gilt dann für alle Geräte, also hing die Stelle der Karte im Feed
  // daran, wer die App zuerst geöffnet hat. Die Slot-Stunde ist dagegen aus
  // der ID ableitbar und auf jedem Gerät dieselbe. Dass die Karte damit unter
  // spätere Partien rutscht, ist richtig: der Feed ist chronologisch [§C33]
  // und eine Partie nach 15 Uhr darf den publizierten Funfact nicht entfernen.
  //
  // Datum und Uhrzeit kommen aus DERSELBEN lokalen Zeit. Vorher stand im
  // Schlüssel das UTC-Datum, in `when` aber die lokale Slot-Zeit — zwischen
  // Mitternacht und der UTC-Grenze trug eine Story deshalb ein Datum, das nicht
  // zu ihrem Zeitstempel passte.
  const _dayMs = 86400000;
  const dueSlots = [];
  const slotHours = AMBIENT_SLOTS.slice().sort((a, b) => a - b);
  const tageMitMatch = new Set((matches || []).map(m => tagKey(m.created_at)));
  // Ein Fun Fact gehört zu den drei Tagen nach einem Spieltag
  // (`AMBIENT_RUHE_TAGE`), gezählt in Kalendertagen ab dem Tag der letzten
  // Partie vor dem Slot; danach bleibt er leer, bis wieder gespielt wird.
  // Vorher waren es 72 Stunden ab der letzten Partie: nach einem Spieltag,
  // der vor 15 Uhr endete, fiel der dritte Tag aus, nach einem späteren
  // nicht, und welcher Tag noch einen Fun Fact bekam, hing an der Uhrzeit
  // des letzten Spiels. Gezählt wird ab der letzten Partie VOR dem Slot,
  // sodass jedes Gerät denselben Slot sieht.
  const partienMs = (matches || []).map(mts).filter(Number.isFinite).sort((a, b) => a - b);
  const tageSeitSpieltag = slot => {
    let lo = 0, hi = partienMs.length;
    while(lo < hi){ const mi = (lo + hi) >> 1; if(partienMs[mi] <= slot.getTime()) lo = mi + 1; else hi = mi; }
    if(!lo) return Infinity;
    const l = new Date(partienMs[lo - 1]);
    // Gerundet, weil ein Tag mit Zeitumstellung 23 oder 25 Stunden hat.
    return Math.round((new Date(slot.getFullYear(), slot.getMonth(), slot.getDate())
      - new Date(l.getFullYear(), l.getMonth(), l.getDate())) / _dayMs);
  };
  const generation = Array.isArray(tagesStories) ? tagesStories : [];
  // Fehlende stille Tage werden innerhalb des Feed-Fensters nachgetragen.
  // Vergangene Tage sind nur still, wenn an ihnen gar nicht gespielt wurde.
  // Heute entscheidet dagegen der Stand um exakt 15 Uhr: ein Match danach
  // darf den zu diesem Zeitpunkt bereits publizierten Funfact nicht löschen.
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - NEWS_FENSTER_TAGE + 1);
  for(let tag = new Date(start); tag <= now; tag.setDate(tag.getDate() + 1)){
    const dk = tagKey(tag), istHeute = dk === tagKey(now);
    for(const slotHour of slotHours){
      const faellig = new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), slotHour, 0, 0, 0);
      if(faellig.getTime() > now.getTime()) continue;
      if(!istHeute && tageMitMatch.has(dk)) continue;
      if(istHeute && (matches || []).some(m => tagKey(m.created_at) === dk && mts(m) <= faellig.getTime())) continue;
      if(tageSeitSpieltag(faellig) > AMBIENT_RUHE_TAGE) continue;
      const saisonEnde = generation.some(s => (s.dataRef || {}).type === 'season_recap'
        && tagKey(s.when) === dk && new Date(s.when).getTime() <= faellig.getTime());
      if(saisonEnde) continue;
      dueSlots.push({dateKey: dk, slotHour, when: faellig});
    }
  }
  if(!dueSlots.length) return out;

  // Bereits persistierte Ambient-Stories: (a) ein Slot, der schon existiert, wird
  // nicht neu abgeleitet (Daten-Drift-Schutz, er kommt ohnehin aus dem DB-Cache);
  // (b) die der letzten Tage sperren ihren Fun-Fact-Typ bzw. ihre Köpfe.
  const known = (Array.isArray(_cache._stories) ? _cache._stories : [])
    .filter(s => s && typeof s.id === 'string' && s.id.indexOf('ambient_') === 0);
  const knownById = new Map(known.map(s => [s.id, s]));
  // Wer in den drei Tagen vor einem Slot keine eigene Karte hatte — Spieler
  // des Tages, Woche, Runde, Tafel —, wird im ersten Durchgang bevorzugt.
  // Die Sperren darunter kennen nur die Fun Facts; gemessen standen damit
  // sieben von elf Spielern auf den ausgewählten Karten einer Woche und die
  // übrigen nur auf ihren Partien [§C33]. Eine Partie-Karte zählt nicht: wer
  // oft spielt, steht oft darauf, und das ist der Spielplan. Eine Karte ohne
  // Person bevorzugt niemanden und kommt erst im nächsten Durchgang.
  const feedPidsZwischen = (vonMs, bisMs) => {
    const set = new Set();
    if(typeof _newsPids !== 'function') return set;
    generation.forEach(s => {
      const t = new Date(s.when).getTime(), d = s.dataRef || {};
      if(!(t >= vonMs && t <= bisMs) || d.type === 'spiel' || d.type === 'ambient') return;
      try { (_newsPids(s) || []).forEach(p => set.add(p)); } catch(e){}
    });
    return set;
  };

  // v9.11: Cooldown ist PRO Typ. Standard = AMBIENT_COOLDOWN_DAYS; ein Template
  // darf ihn via `cooldown` verkürzen (z.B. fun_random_stat, dessen Inhalt bei
  // jedem Lauf variiert → darf früher wiederkommen).
  const cooldownDaysOf = {};
  for(const t of templates) cooldownDaysOf[t.key] = t.cooldown || AMBIENT_COOLDOWN_DAYS;
  const pidsOf = dr => !dr ? [] : (Array.isArray(dr.ambientPids) ? dr.ambientPids : (dr.ambientPid ? [dr.ambientPid] : []));
  // Die Rubrik jeder Frage [§C33]; die Präfixe darunter lesen gespeicherte
  // Karten, deren Zeile noch keine `ambientRubrik` trug. Ein Duo hat seine
  // eigene Rubrik: die Chemie stand unter „Spieler im Fokus" und nannte
  // zwei. Gespeicherte Karten tragen ihre Rubrik in der Zeile und bleiben,
  // wie sie sind. Je Rubrik stehen drei bis fünf Fragen, damit die Sperre
  // der Rubrik davor nie die halbe Liste nimmt.
  const RUBRIK = {
    form_aufwind:'form', form_erwartung:'form', form_gegen_laufbahn:'form', form_serie:'form', form_gipfel:'form', elo_schwankung:'form',
    tafel_karriere:'laufbahn', laufbahn_rennen:'laufbahn', titel_sterne:'laufbahn', laufbahn_tempo:'laufbahn',
    chronik_reihe:'chronik', saison_rueckblick:'chronik',
    duo_chemie:'duo', duo_rangliste:'duo', duo_lauf:'duo', duo_saison:'duo', duo_neu:'duo',
    rolle_seite:'persoenlich', positionen_spitze:'persoenlich', partner_netz:'persoenlich', saison_vergleich:'persoenlich', spieler_knapp:'persoenlich', knapp_monat:'persoenlich', partner_skala:'persoenlich',
    tag_stelle:'gewohnheit', wochentag:'gewohnheit', reaktion:'gewohnheit',
    prestige_leiter:'auszeichnung', auszeichnung_monat:'auszeichnung', prestige_quellen:'auszeichnung', laufbahn_weg:'auszeichnung',
    rivalitaet:'duell',
    liga_marke:'liga', liga_tempo:'liga', liga_abstand:'liga', saison_spitze:'liga',
    liga_ergebnis:'liga', liga_kalender:'liga', liga_duos:'duo', spieler_dabei:'persoenlich', duell_oft:'duell'
  };
  // Die Grafik des Fun Facts davor ist im ersten Durchgang gesperrt, nicht
  // nur ihre Form, sondern ihre Familie: was im Feed gleich aussieht.
  // Gemessen an allen Partien von Mai bis Oktober standen 13 von 60 Karten
  // direkt unter einer mit Bahnen derselben Art — die Erwartung unter der
  // Leiter, das Rennen der Duos unter der Ausbeute —, obwohl die Rubrik
  // wechselte; mit dieser Sperre sind es 4, alle in der ersten Woche der
  // Liga, bei derselben Zahl an Karten [§C33].
  //
  // Die Familie ist, was im Feed gleich aussieht, und sie steht nur hier.
  // Am 28.11. stand in der Padel-Liga „führt die Rangliste der Drive-Seite
  // an" als Podest unter „führt die Prestige-Rangliste an" als dasselbe
  // Podest; vier Fragen trugen ein Podest und sieben Bahnen. Jetzt hat jede
  // Frage ihre eigene Zeichnung aus ihrer Sache, und eine Familie mit zwei
  // Formen hat zwei, die sich nur im Grundzug gleichen (der Ring der Marke
  // und die Ringe der Duos, die Bahnen der Erwartung und die der Halbzeit,
  // die Säulen der Liga und die des Jahres, die Kurve des Aufwinds und das
  // Rennen der Duos). Die alten Formen stehen dabei, weil gespeicherte
  // Karten sie tragen (`bild.f`) und die Sperre auch sie kennt. Die Tafel
  // steht als `FF_FAMILIE` bei den Zeichnern (30c), damit Ziehung und
  // Prüfung dieselbe lesen.
  const familieVon = dr => { const f = ((dr || {}).bild || {}).f; return f ? (FF_FAMILIE[f] || f) : null; };
  // Die Familie der Rückblicke mit festem Termin: sie stehen an ihrem Tag
  // ohne Los, und keine Sperre hält sie auf. Damit die Halbzeit nicht unter
  // Bahnen steht, ist ihre Familie in der Woche davor gesperrt.
  const TERMIN_FAMILIE = {rueckblick_halbzeit:'bahnen', rueckblick_jahr:'saeulen'};
  // Jede Frage höchstens einmal in dreißig Tagen, in jedem Durchgang: im
  // Feed eines Monats stand „mehr Siege als erwartet" dreimal und die Marke
  // in Sicht sechsmal in fünf Monaten. `AMBIENT_COOLDOWN_DAYS` (sieben Tage)
  // galt nur im ersten Durchgang. Die Termine haben ihren Tag.
  const VORLAGE_SPERRE_TAGE = 30;
  const rubrikVon = key => {
    if(RUBRIK[key]) return RUBRIK[key];
    if(/^award_/.test(key)) return 'auszeichnung';
    if(/^rivalry_/.test(key)) return 'duell';
    if(/^personal_/.test(key)) return 'persoenlich';
    if(/^duo_/.test(key)) return 'duo';
    if(/^rolle_/.test(key)) return 'persoenlich';
    if(/^(insignium_|titelband_|laufbahn_)/.test(key)) return 'laufbahn';
    if(/^(chronicle_|season_|history_|chronik_)/.test(key)) return 'chronik';
    if(/^(form_|fun_streak|fun_comeback)/.test(key)) return 'form';
    return 'liga';
  };

  // Die Rotation der letzten Tage, aus dem was in der DB liegt. Steht der
  // Bestand noch nicht bereit — `loadAll` zeichnet, bevor `syncStoriesViaDb`
  // gelaufen ist —, zieht der Lauf ohne Sperren und damit eine andere Karte als
  // der Lauf mit Bestand. Fuer den Slot von heute ist das die erste und einzige
  // Ziehung; alles Aeltere steht schon in der DB. Damit der Bestand ueberhaupt
  // gesehen wird, traegt der Memo-Schluessel des Generators die Zahl der
  // gespeicherten Fun Facts, und `syncStoriesViaDb` laedt sie, bevor es zieht.
  // Der Stand einer Karte ist „Wertung#wer vorn steht" (`stand`), dieselbe
  // Sperre wie in der Padel-Liga: derselbe Führende, den die letzte Karte
  // dieser Frage schon zeigte, ist keine Nachricht. Ohne sie stand „Leon
  // holte drei der fünf Meistertitel" in jedem Monat wieder, nur mit einer
  // Zahl mehr — die Paar-Sperre hält dreißig Tage, ein Monat hat dreißig.
  const standTeile = st => { const i = String(st || '').lastIndexOf('#'); return i < 0 ? null : [st.slice(0, i), st.slice(i + 1)]; };
  const history = [];
  for(const s of known){
    const md = /^ambient_(\d{4}-\d{2}-\d{2})_/.exec(s.id);
    if(!md) continue;
    const sub = (s.dataRef && s.dataRef.sub) || null;
    history.push({day: md[1], ts: new Date(md[1] + 'T00:00:00').getTime(), sub,
                  rubrik:(s.dataRef && s.dataRef.ambientRubrik) || rubrikVon(sub || ''),
                  weg:_storyAbgemeldet(s), pids: pidsOf(s.dataRef), familie:familieVon(s.dataRef), stand:(s.dataRef && s.dataRef.stand) || null,
                  neg:!!(s.dataRef && s.dataRef.neg)});
  }

  for(const slot of dueSlots){
    // Steht der Slot schon in der DB, ist nichts nachzutragen — es sei denn,
    // die Karte dort ist abgemeldet (`_storyAbgemeldet`): dann gibt sie den
    // Slot frei, und der Ersatz bekommt die nächste freie ID (`_2`, `_3`, …),
    // weil die Datenbank keine Zeile ändert [§C33]. Am 28.10. schrieb ein
    // Gerät mit der Fassung vor dem Streichen des Umsteigers um 15:19 dessen
    // Karte in den Slot; die neue Fassung blendete sie aus und fand den Slot
    // belegt, und der Tag blieb ohne Fun Fact.
    let slotId = 'ambient_' + slot.dateKey + '_' + slot.slotHour, belegt = false;
    for(let n = 2; knownById.has(slotId); n++){
      if(!_storyAbgemeldet(knownById.get(slotId))){ belegt = true; break; }
      slotId = 'ambient_' + slot.dateKey + '_' + slot.slotHour + '_' + n;
    }
    if(belegt) continue;

    // Sperren immer aus Sicht des SLOT-TAGES, nicht aus Sicht von jetzt.
    const refMs = new Date(slot.dateKey + 'T00:00:00').getTime();
    // v9.11: Typ-Cooldown — was zuletzt lief, kommt nicht sofort wieder.
    const cooldownKeys = new Set();
    // Innerhalb desselben Tages bleibt der Typ eindeutig.
    const usedToday = new Set();
    const usedRubriken = new Set();
    const recentRubriken = new Set();
    // v9.10 + v9.14: Same-Player-Sperre, heute (usedPids) und über die letzten
    // AMBIENT_PLAYER_COOLDOWN_DAYS (recentPids). Viele Templates sind „Wer führt
    // bei Stat X?"-Superlative und zeigen bei einem dominanten Spieler alle auf
    // denselben Kopf — ohne die Sperre feiert der Feed tagelang den Platzhirsch.
    const usedPids = new Set();
    const recentPids = new Set();
    // Typ und Kopf zusammen: `sub|pid` der letzten AMBIENT_PAAR_COOLDOWN_DAYS Tage.
    const recentPaare = new Set();
    // Die Fragen der letzten dreißig Tage, gesperrt in jedem Durchgang.
    const vorlage30 = new Set();
    for(const h of history){
      if(h.day === slot.dateKey){
        if(h.sub) usedToday.add(h.sub);
        if(h.rubrik) usedRubriken.add(h.rubrik);
        for(const pid of h.pids) usedPids.add(pid);
      }
      const age = refMs - h.ts;
      if(age < 0) continue;   // liegt nach diesem Slot — zählt hier nicht
      if(h.sub && age <= (cooldownDaysOf[h.sub] || AMBIENT_COOLDOWN_DAYS) * _dayMs) cooldownKeys.add(h.sub);
      if(h.sub && !TERMIN_FAMILIE[h.sub] && age <= VORLAGE_SPERRE_TAGE * _dayMs) vorlage30.add(h.sub);
      if(h.rubrik && age <= AMBIENT_RUBRIK_COOLDOWN_DAYS * _dayMs) recentRubriken.add(h.rubrik);
      if(age <= AMBIENT_PLAYER_COOLDOWN_DAYS * _dayMs){ for(const pid of h.pids) recentPids.add(pid); }
      if(h.sub && age <= AMBIENT_PAAR_COOLDOWN_DAYS * _dayMs){
        // Eine These OHNE Person ist der Typ selbst. Gemerkt wurde sie nicht,
        // weil die Schleife ueber die Koepfe lief und es dort keinen gibt:
        // „2 tragen den Reif, 7 den Schildring" haengt an der ganzen Liga.
        // Gemessen ueber vierzig nachgespielte Tage stand `insignium_stand`
        // damit nach drei, vier und sechs Tagen wieder da — der Typ-Cooldown
        // von sieben Tagen faellt ab dem zweiten Durchgang, und ein
        // personenloses Template liefert immer ein Ergebnis.
        if(!h.pids.length) recentPaare.add(h.sub + '|');
        for(const pid of h.pids) recentPaare.add(h.sub + '|' + pid);
      }
    }

    // Die Rubrik des Fun Facts davor ist immer gesperrt, egal wie lange er
    // her ist. Zwischen zwei stillen Tagen liegen oft Spieltage ohne Slot,
    // und die Sperre ueber zwei Tage liess nach vier Tagen „Auszeichnung"
    // unter „Auszeichnung" stehen — im Feed direkt untereinander.
    let letzte = null;
    for(const h of history){ if(h.ts < refMs && h.rubrik && (!letzte || h.ts > letzte.ts)) letzte = h; }
    if(letzte) recentRubriken.add(letzte.rubrik);
    // Gesperrte Familien: die des Fun Facts davor und die eines Termins in
    // den sieben Tagen danach.
    const gesperrteFamilien = new Set(letzte && letzte.familie ? [letzte.familie] : []);
    for(let i = 1; i <= 7; i++){
      const k = tagKey(new Date(refMs + i * _dayMs + 12 * 3600000));
      Object.keys(TERMIN_FAMILIE).forEach(key => { if(AMBIENT_TERMIN[key] && AMBIENT_TERMIN[key](k)) gesperrteFamilien.add(TERMIN_FAMILIE[key]); });
    }
    // Wann jede Frage zuletzt stand: was am längsten fehlt, ist an der Reihe.
    const zuletztAm = {};
    for(const h of history){ if(h.sub && h.ts < refMs && (zuletztAm[h.sub] == null || h.ts > zuletztAm[h.sub])) zuletztAm[h.sub] = h.ts; }
    // Je Frage und Wertung, wen die letzte Karte vorn zeigte.
    const standZuletzt = {}, standZeit = {};
    for(const h of history){
      const st = standTeile(h.stand);
      if(!st || !h.sub || h.ts >= refMs) continue;
      const k = h.sub + '|' + st[0];
      if(standZeit[k] == null || h.ts > standZeit[k]){ standZeit[k] = h.ts; standZuletzt[k] = st[1]; }
    }
    // Nie zweimal hintereinander dieselbe Person [§C33]: wer auf dem Fun
    // Fact davor steht (oder danach, wenn ein Tag nachgetragen wird), steht
    // in keinem Durchgang auf diesem, auch nicht als Teil eines Duos und
    // auch nicht, wenn Spieltage dazwischen liegen. Die Sperre galt nur
    // im ersten Durchgang und nur zwei Tage: an den echten Partien
    // nachgespielt stand siebenmal bei 64 Karten derselbe Name zweimal. Eine abgemeldete Karte sperrt
    // niemanden, denn sie steht nicht im Feed.
    const personZu = new Set();
    let tsVor = -Infinity, tsNach = Infinity;
    for(const h of history){ if(h.weg) continue; if(h.ts <= refMs) tsVor = Math.max(tsVor, h.ts); else tsNach = Math.min(tsNach, h.ts); }
    // Die Frage der Karte davor und danach gilt genauso immer.
    const frageZu = new Set();
    for(const h of history){ if(!h.weg && (h.ts === tsVor || h.ts === tsNach)){ h.pids.forEach(p => personZu.add(p)); if(h.sub) frageZu.add(h.sub); } }
    const feedPids = feedPidsZwischen(refMs - 3 * _dayMs, slot.when.getTime());
    // Nie zwei Fun Facts nach unten hintereinander [§C33]: eine Frage kann
    // beide Richtungen tragen (`neg`), und ohne diese Sperre standen an
    // zwei stillen Tagen zwei Formtiefs untereinander. Gemeint ist die
    // Karte direkt davor, auch eine desselben Tages, und die danach, wenn
    // ein nachgetragener Tag vor einer gespeicherten liegt.
    let vorige = null, danach = null;
    for(const h of history){
      if(h.ts <= refMs && (!vorige || h.ts >= vorige.ts)) vorige = h;
      if(h.ts > refMs && (!danach || h.ts < danach.ts)) danach = h;
    }
    const ohneNeg = !!((vorige && vorige.neg) || (danach && danach.neg));

    const rng = _ambientRng(_ambientHash(slot.dateKey + '_' + slot.slotHour));
    // Die Vorlagen in geseedeter Reihenfolge; sie entscheidet nur noch bei
    // gleichem Gewicht (unten). Ein Template mit `weight` > 1 kommt
    // `weight`-fach in den Lostopf.
    const bag = [];
    templates.forEach((t, i) => { const w = Math.max(1, t.weight || 1); for(let k = 0; k < w; k++) bag.push(i); });
    const seenIdx = new Set();
    const order = [];
    for(const i of _ambientShuffle(bag, rng)){ if(!seenIdx.has(i)){ seenIdx.add(i); order.push(i); } }
    let chosen = null, chosenKey = null;
    // PFLICHT-SLOTS gehen vor: Ein Rückblick, der auf ein Datum gehört,
    // darf nicht vom Losverfahren abhängen. Trifft eine Pflicht-Bedingung
    // zu und liefert das Template ein Ergebnis, ist der Slot vergeben.
    let chosenPflicht = null, chosenPflichtKey = null;
    for(const t of templates){
      if(typeof t.pflicht !== 'function') continue;
      if(!t.pflicht(slot.dateKey, slot.slotHour)) continue;
      let res = null;
      try { res = t.make(_ambientRng(_ambientHash(slot.dateKey + '_p'))); } catch(e){ res = null; }
      if(res){ chosenPflicht = res; chosenPflichtKey = t.key; break; }
    }

    // Der 15-Uhr-Slot mischt aktuelle Staende und Rueckblicke.
    const rolle = _ambientRolleFuerSlot(slot.slotHour);
    // Jede Vorlage zieht bis zu drei Karten, jede mit ihrem eigenen Los aus
    // Tag und Frage: die Sperre einer Person nimmt so nicht die ganze Frage,
    // und welche Karte eine Frage liefert, hängt nicht davon ab, welche
    // Fragen vor ihr gezogen wurden.
    const karten = {};
    const kartenVon = idx => {
      if(karten[idx]) return karten[idx];
      const t = templates[idx], l = [], titel = new Set();
      for(let k = 0; k < 3; k++){
        let res = null;
        try { res = t.make(_ambientRng(_ambientHash(slot.dateKey + '_' + slot.slotHour + '_' + t.key + '_' + k)), ohneNeg); } catch(e){ res = null; }
        if(res && !titel.has(res.title)){ titel.add(res.title); l.push(res); }
        if(!res) break;
      }
      return karten[idx] = l;
    };
    // Der Vorrang ordnet, er verdrängt nicht [§C33]. Unter allen Karten,
    // die ein Durchgang zulässt, gewinnt die mit dem höchsten Gewicht: die
    // Tage, seit die Frage zuletzt stand (höchstens neunzig; nie gezeigt
    // zählt wie neunzig), dazu fünfzehn, wenn ihr Anlass in den sieben Tagen
    // vor dem Slot liegt, fünf mehr in den zwei Tagen, und ein Los bis zehn.
    // Eine feste Reihenfolge „Jüngeres zuerst" ließ die Fragen der Laufbahn
    // und der Chronik nie mehr zum Zug kommen; als Gewicht kommen sie, wenn
    // sie am längsten fehlen, und Jüngeres gewinnt unter denen, die gerade
    // an der Reihe sind.
    const wrng = _ambientRng(_ambientHash(slot.dateKey + '_' + slot.slotHour + '_w'));
    const lose = {};
    order.forEach(idx => { lose[idx] = wrng(); });
    const gewicht = (idx, res) => {
      const key = templates[idx].key;
      const seit = zuletztAm[key] == null ? 90 : Math.min(90, (refMs - zuletztAm[key]) / _dayMs);
      const an = res.anlass != null ? (slot.when.getTime() - res.anlass) / _dayMs : Infinity;
      return seit + (an <= 7 ? 15 : 0) + (an <= 2 ? 5 : 0) + lose[idx] * 10;
    };
    // Durchgang um Durchgang fällt eine Sperre weg: erst die der Frage über
    // sieben Tage, dann die Rubrik, zuletzt die Köpfe der zwei Tage davor.
    // Fielen Rubrik und Köpfe zugleich, stand unter einer anderen Rubrik
    // wieder derselbe Name. Bis Durchgang 3 gelten die Paar-Sperre (derselbe
    // Fakt über dieselbe Person höchstens einmal im Monat), die Sperre der
    // Frage über dreißig Tage, die ihres Stands und die der Bildfamilie davor:
    // ohne die Paar-Sperre stand dieselbe Duo-Chemie über dieselben zwei nach
    // acht Tagen wieder, ohne die Familie die Halbzeit in Bahnen unter Bahnen.
    // Durchgang −1 ist Durchgang 0 mit einer Bedingung mehr: die Karte zeigt
    // jemanden, der in den drei Tagen davor keine eigene Karte hatte.
    //
    // Ein fälliger Tag bleibt nie leer [§C33]. Findet bis Durchgang 3 keine
    // Frage etwas Frisches, kommen die Grundfragen (4), dann alle Fragen
    // nach sieben Tagen statt dreißig (5), zuletzt jede außer der direkt
    // davor und danach (6). Vorher blieb der Tag leer: an den echten Partien
    // neunmal in den ersten zwei Wochen der Liga. In jedem Durchgang gilt:
    // nie dieselbe Person wie auf der Karte davor, niemand, der nicht mehr
    // spielt, nie zweimal nach unten. Das kostet keinen Tag, weil drei
    // Grundfragen niemanden zeigen und immer antworten.
    for(let pass = -1; pass < 7 && !chosen && !chosenPflicht; pass++){
      let best = null, bestW = -Infinity;
      for(const idx of order){
        const t = templates[idx];
        // Ein Rückblick mit festem Termin gehört seinem Tag und nicht dem
        // Los: die Halbzeit stand gezogen am 9. im Feed.
        if(typeof t.pflicht === 'function') continue;
        if(usedToday.has(t.key) || frageZu.has(t.key)) continue;
        if(pass < 5 && (!!t.grund !== (pass === 4) || vorlage30.has(t.key))) continue;
        if((pass <= 0 || pass === 5) && cooldownKeys.has(t.key)) continue;
        if(pass < 2 && (usedRubriken.has(rubrikVon(t.key)) || recentRubriken.has(rubrikVon(t.key)))) continue;
        if(pass < 2){
          const r = _ambientRolleVon(t.key);
          if(rolle !== 'mix' && r && r !== rolle) continue;
        }
        for(const res of kartenVon(idx)){
          const pids = pidsOf(res.dataRef);
          if(ohneNeg && res.dataRef && res.dataRef.neg) continue;
          // Wer nicht mehr spielt, steht in keinem Durchgang [§C33].
          if(_ambientVeraltet(res.dataRef, t.key, slot.when.getTime())) continue;
          if(pids.some(p => personZu.has(p))) continue;
          if(pass < 3){
            // Sowohl heute schon gefeierte (usedPids) als auch in den letzten
            // AMBIENT_PLAYER_COOLDOWN_DAYS Tagen gefeierte (recentPids) Köpfe meiden.
            if(pids.length && pids.some(p => usedPids.has(p) || recentPids.has(p))) continue;
          }
          if(pass < 0 && (!pids.length || pids.some(p => feedPids.has(p)))) continue;
          if(pass < 6 && gesperrteFamilien.has(familieVon(res.dataRef))) continue;
          // Derselbe Fakt über dieselbe Person nicht zweimal im Monat.
          if(pass < 5 && (pids.length
              ? pids.some(p => recentPaare.has(t.key + '|' + p))
              : recentPaare.has(t.key + '|'))) continue;
          // Derselbe Stand wie auf der letzten Karte der Frage: erst wenn
          // ein anderer vorn gezeigt wurde.
          const st = standTeile(res.dataRef && res.dataRef.stand);
          if(pass < 6 && st && standZuletzt[t.key + '|' + st[0]] === st[1]) continue;
          const w = gewicht(idx, res);
          if(w > bestW){ bestW = w; best = {res, key:t.key}; }
          break;
        }
      }
      if(best){ chosen = best.res; chosenKey = best.key; }
    }
    if(chosenPflicht){ chosen = chosenPflicht; chosenKey = chosenPflichtKey; }
    if(!chosen) continue;
    // Sofort in die Historie eintragen: ein nachfolgender Backfill-Tag sieht
    // diesen Eintrag bereits und meidet Typ und Kopf.
    history.push({day: slot.dateKey, ts: refMs, sub: chosenKey,
                  rubrik:rubrikVon(chosenKey), pids: pidsOf(chosen.dataRef), familie:familieVon(chosen.dataRef),
                  stand:(chosen.dataRef && chosen.dataRef.stand) || null, neg:!!(chosen.dataRef && chosen.dataRef.neg)});

    out.push({
      id:    slotId,
      cat:   chosen.cat,
      ic:    chosen.ic,
      title: chosen.title,
      desc:  chosen.desc,
      when:  slot.when,
      // Niedrige Prio + KEIN limitierender dataRef.pid (nur ambientPid/-Pids),
      // damit ambiente Stories nicht vom Per-Player-Limit geschluckt werden.
      // Der Rang eines Templates (2 bis 7) ordnet nur den Fun-Fact-Topf
      // untereinander. Als blanke Zahl stand er auf derselben Skala wie eine
      // Pleitenserie und damit im falschen Band [§11.0a]; er wird deshalb
      // auf das Fun-Fact-Band abgebildet.
      prio:  STORY_PRIO.ambient
             + Math.max(0, Math.min(AMBIENT_PRIO_SPANNE, (chosen.prio || 4))),
      // v9.17: vv/vl = optionale Kennzahl für den Mini-Chip rechts auf der Karte
      // (_newsVisual). Fun Facts standen bisher als reiner Text im Feed, während
      // jede andere Story ihre Zahl groß anzeigt — die Kennzahl macht sie auf
      // einen Blick lesbar. Wandert in dataRef, damit sie mitpersistiert wird.
      // `anlass`: der Tag, an dem geschah, wovon die Karte erzählt — die
      // Ziehung gibt Jüngerem Vorrang, und die Messung zählt ihn nach.
      dataRef: Object.assign({type:'ambient', sub: chosenKey, ambientRubrik:rubrikVon(chosenKey)},
                             chosen.anlass != null ? {anlass:tagKey(new Date(chosen.anlass))} : {},
                             chosen.dataRef || {},
                             // Der große Wert wie der Satz: lange Zahlen mit Tausenderpunkt.
                             chosen.vv != null ? {vv: tausender(chosen.vv), vl: chosen.vl || ''} : {})
    });
  }
  return out;
}

// FNV-1a-Hash → 32-bit Seed (deterministisch, schnell).
function _ambientHash(str){
  let h = 2166136261 >>> 0;
  for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// mulberry32 PRNG → reproduzierbare Pseudo-Zufallszahlen [0,1).
function _ambientRng(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Fisher-Yates mit geseedetem rng (verändert das Original nicht).
function _ambientShuffle(arr, rng){
  const a = arr.slice();
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

// ── Was ein Fun Fact ist [§C33] ───────────────────────────────────────
// Ein Fun Fact erzählt eine Entwicklung, keinen Einzeleintrag. Hier standen
// vierzig Vorlagen, und die meisten nannten einen Stand: „Jannik holte
// zuletzt Gold", „Johannes führt bei ‚Der makellose Tag', 29 von 118
// vergeben", „Leo ist Dauergast, 312 Partien", eine Zufallskennzahl eines
// Zufallsspielers. Dazu dieselben Bilder immer wieder — Podest, Rennen,
// Strichliste —, und was eine Karte sagte, sagte die Rangliste schon.
//
// Jede Vorlage beantwortet jetzt genau EINE Frage, und jede hat ihr eigenes
// Bild aus echten Daten (`bild.f`, gezeichnet in 30c-news-fakt.js):
//   form_aufwind         wer hat in vierzehn Tagen am meisten Elo geholt?
//   form_erwartung       wer gewinnt mehr, als die Elo aller vier erwarten ließ?
//   form_gegen_laufbahn  wessen Form liegt am weitesten über der eigenen Laufbahn?
//   chronik_reihe        wessen Reihe in der Chronik ist ununterbrochen, wer ist neu?
//   duo_chemie           welches Duo spielt am deutlichsten über der Erwartung?
//   rolle_seite          wer wechselte die Position, wer spielt meist auf der schwächeren?
//   liga_marke           welche runde Zahl hat die Liga erreicht, und wie wuchs sie?
// Mit acht Fragen blieb jeder zweite Slot leer; dazu kamen zwanzig, jede
// mit einer Frage, die keine andere stellt:
//   saison_spitze        wer kletterte in einer Woche aufs Podest des Monats?
//   tafel_karriere       was bewegte sich auf dem Podest der Ewigen Tafel?
//   laufbahn_rennen      wer holt bei Siegen, Partien, Toren der Laufbahn auf?
//   titel_sterne         wie verteilen sich die Meistertitel?
//   prestige_leiter      was bewegte sich vorn im Prestige, auf der Leiter?
//   auszeichnung_monat   wer holt im Monat die meisten Auszeichnungen?
//   form_serie           wessen Serie läuft, und wie weit ist die Bestmarke?
//   form_gipfel          wer steht so hoch wie in keinem Monat zuvor?
//   saison_vergleich     wer sprang vom Ende des Vormonats aufs Podest?
//   saison_rueckblick    wo steht das Podest des Vormonats jetzt?
//   positionen_spitze    was bewegte sich in der Rangliste einer Position?
//   partner_netz         mit wem bildete jemand noch nie ein Duo?
//   duo_rangliste        welches Duo kam vorn in die Teams-Liste?
//   duo_lauf             welches Duo gewinnt gerade zusammen in Folge?
//   duo_saison           wer liegt im Rennen um das Team der Saison vorn?
//   rivalitaet           welches Duell hat sich gedreht oder steht gleich?
//   prestige_quellen     wer holte in vierzehn Tagen das meiste Prestige, und woher?
//   laufbahn_tempo       wer holte nach gleich vielen Partien die meisten Siege?
//   laufbahn_weg         wie weit kam jemand auf der Leiter seit der ersten Partie?
//   tag_stelle           die wievielte Partie des Tages gewinnt jemand am häufigsten?
//   wochentag            an welchem Wochentag gewinnt jemand öfter als sonst?
//   reaktion             wer gewinnt nach einer Niederlage öfter als nach einem Sieg?
//   partner_skala        mit wem gewinnt jemand viel öfter als mit einem anderen?
//   elo_schwankung       wessen Elo geht gerade am stärksten rauf und runter?
//   liga_abstand         wie eng ist es vorn, gemessen am selben Tag der Monate davor?
// Dazu die Halbzeit am 15. und der Jahresrückblick am 1. Januar, die am
// Datum hängen und nicht am Los.
//
// Kein Fun Fact zählt auf einen Anlass hin, den eine Karte des Spieltags
// selbst feiert: „fehlen 2 Siege bis zum 200. Sieg" stand im Feed, und
// zwei Partien später feierte die Karte der Partie den 200. Sieg. Die
// Marke in Sicht (Siege, Partien, Tore, Prestige-Stufe) und der Rekord in
// Reichweite sind deshalb keine Fragen mehr; die runden Marken feiert die
// Partie, eine neue Stufe die Insignium-Karte, einen Rekord die Karte, die
// ihn bricht. Ihre Bilder (`marke`, `tacho`) bleiben für gespeicherte Karten.
//
// Ein Fun Fact liest sich beim ersten Mal [§C33]. Der Titel ist ein
// Hauptsatz — wer, was, wie viel —, das Bild belegt ihn, und der Text
// (`desc`) steht nur im Blatt: zwei bis drei kurze Sätze, was gemessen ist
// und ab wann es zählt, ohne eine Zahl der Karte. Keine verneinte Steigerung
// („Kein Duo spielt deutlicher … als …"), keine Rechenwörter („über der
// Erwartung", „ließ … erwarten", „Prozentpunkte"), erwartete Siege ganz:
// „die Elo der vier ließ 43,7 erwarten" stand über einem Duo, und niemand
// verstand den Satz beim ersten Lesen.
//
// Jede Vorlage nennt ihre Mindestmenge als Konstante in ihrem Kopf, gemessen
// an den echten Partien: ein Fun Fact entsteht nur, wenn seine Daten tragen.
// Die Liga spielt an etwa vier Tagen der Woche, ein Spieler kommt in
// vierzehn Tagen auf zwanzig bis vierzig Partien.
//
// Gesehen wird nur, was bis zum Zeitpunkt der Ziehung gespielt war
// (`mts(m) <= now`): die Karte von 15 Uhr weiß nichts von einer Partie um
// 17 Uhr. Gesperrt ist jeder Ruheständler [§C40] — ein Fun Fact vergleicht
// über die Laufbahn mit der Liga von heute (`ligaAktiv`).
function _ambientTemplatePool(now, pm, nameOf, zuletztJe){
  const aktiv = id => ligaAktiv(pm[id]);
  const activePids = Object.keys(pm).filter(aktiv);
  const T = [];
  const TAG = 86400000, jetzt = now.getTime(), ab14 = jetzt - 14 * TAG, ab30 = jetzt - 30 * TAG, ab56 = jetzt - 56 * TAG;

  // ── Eine Schleife für alle ──────────────────────────────────────────
  // Laufbahn, die vierzehn Tage und die sechs Wochen davor, je Spieler in
  // einem Durchgang über die Partien bis zur Ziehung. Gemerkt für den einen
  // Aufbau des Pools: jede Vorlage fragt dieselben Zahlen.
  let _memo = null;
  const lage = () => {
    if(_memo) return _memo;
    const bis = (matches || []).filter(m => mts(m) <= jetzt);
    const je = {};
    const zu = id => je[id] || (je[id] = {g:0, w:0, gf:0, g14:0, w14:0, e14:0, d14:0, gf14:0,
      aG14:0, dG14:0, gV:0, wV:0, aGV:0, dGV:0, dV:0, tage:new Map(), tageN:new Map(), tage14:new Set(),
      fav:[0, 0, 0], aus:[0, 0, 0], t:0, kn:0, kw:0, on:0, ow:0, kw14:0, kl14:0, knLetzt:null, klLetzt:null, l30:[]});
    // Die Liga zählt mit, wie viele ihrer Partien knapp endeten: der
    // Maßstab der dreißig Tage (`knapp_monat`).
    let ligaN = 0, ligaKn = 0;
    bis.forEach(m => {
      const t = mts(m), e = m.exp_a != null && isFinite(m.exp_a) ? Number(m.exp_a) : .5, aW = m.winner === 'A';
      const knapp = Math.abs((m.score_a || 0) - (m.score_b || 0)) === 1;
      ligaN++; if(knapp) ligaKn++;
      [[m.a1, m.a1_pos, true], [m.a2, m.a2_pos, true], [m.b1, m.b1_pos, false], [m.b2, m.b2_pos, false]].forEach(([id, pos, aufA]) => {
        if(!id || !pm[id]) return;
        const x = zu(id), w = aufA ? aW : !aW, gf = (aufA ? m.score_a : m.score_b) || 0;
        const dl = Number((m.deltas || {})[id]) || 0;
        x.g++; if(w) x.w++; x.gf += gf; x.t = Math.max(x.t, t);
        // Knapp ist ein Tor Unterschied (10:9), wie in der Monatschronik.
        // Das Ergebnis aus Sicht des Spielers, für die Kacheln des Bilds.
        if(t >= ab30) x.l30.push([t, w, knapp, `${aufA ? m.score_a : m.score_b}:${aufA ? m.score_b : m.score_a}`]);
        if(knapp){
          x.kn++;
          if(w){ x.kw++; x.knLetzt = t; if(t >= ab14) x.kw14++; } else { x.klLetzt = t; if(t >= ab14) x.kl14++; }
        } else { x.on++; if(w) x.ow++; }
        // Der Verlauf je Spieltag, im Fenster getrennt vom Tag davor: der
        // Tag, an dem das Fenster um 15 Uhr beginnt, hat Partien auf beiden
        // Seiten der Grenze.
        if(t >= ab56){
          const k = (t >= ab14 ? 'b' : 'a') + tagKey(m.created_at);
          x.tage.set(k, (x.tage.get(k) || 0) + dl); x.tageN.set(k, (x.tageN.get(k) || 0) + 1);
        }
        if(t >= ab14){
          const ex = aufA ? e : 1 - e, seite = ex >= .5 ? x.fav : x.aus;
          x.g14++; if(w) x.w14++; x.e14 += ex; x.d14 += dl; x.gf14 += gf;
          seite[0]++; if(w) seite[1]++; seite[2] += ex;
          if(pos === 'atk') x.aG14++; else x.dG14++;
          x.tage14.add(tagKey(m.created_at));
        } else {
          x.gV++; if(w) x.wV++;
          if(pos === 'atk') x.aGV++; else x.dGV++;
          if(t >= ab56) x.dV += dl;
        }
      });
    });
    return _memo = {bis, je, ligaN, ligaKn};
  };
  const von = id => lage().je[id] || null;
  // Wer gerade dabei ist [§C33]: in den AMBIENT_DABEI_TAGE Tagen vor der
  // Ziehung selbst gespielt. Verglichen wird weiter mit der ganzen aktiven
  // Liga, genannt nur, wer dabei ist. Gefiltert wird vor dem Los, sonst fiele
  // die ganze Frage aus, wenn es auf jemanden fällt, der fehlt.
  const dabei = id => { const x = von(id); return !!x && jetzt - x.t <= AMBIENT_DABEI_TAGE * TAG; };
  // Auf einem Podest nennt „eng" und „auf" zwei: bewegt hat es einer von ihnen.
  const podestDabei = c => dabei(c.id) || (!!c.vor && dabei(c.vor));
  // Die letzte Partie eines Spielers bis zur Ziehung: der Anlass der Karte,
  // wo die Karte von seiner Form oder seinem Stand erzählt [§C33].
  const zuletzt = id => (von(id) || {}).t || null;
  // Der Beste nach einem Wert, bei Gleichstand der mit mehr Partien im
  // Fenster und dann der Name: dieselbe Ziehung auf jedem Gerät.
  const besteNach = (ids, wert) => ids.map(id => ({id, v:wert(id)})).filter(x => x.v != null && isFinite(x.v))
    .sort((a, b) => b.v - a.v || (von(b.id).g14 - von(a.id).g14) || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
  const pct = q => Math.round(q * 100);
  // Gezogen wird unter den ersten drei, die die Schwelle nehmen, nicht
  // immer der Erste: die Sperre derselben These über dieselbe Person
  // (`AMBIENT_PAAR_COOLDOWN_DAYS`) ließ sonst nach wenigen Tagen jede Frage
  // leer, weil sie stets denselben Kopf nannte, und der Notnagel schrieb
  // genau die Wiederholung, die sie verhindern soll. Ein Superlativ steht
  // nur im Satz, wenn der Gezogene der Erste ist.
  const ziehe = (l, rng) => l[Math.min(l.length - 1, Math.floor((rng ? rng() : 0) * Math.min(3, l.length)))];
  // Beide Richtungen einer Frage [§C33]: wer am meisten verliert, steht
  // unter derselben Frage wie wer am meisten holt, mit demselben Bild in
  // umgekehrter Richtung (`neg`, rot). Zieht beides, entscheidet das Los
  // der Karte; `ohneNeg` sperrt die Richtung nach unten, wenn die Karte
  // davor schon nach unten zeigte. Gerechnet wird die zweite Richtung erst,
  // wenn sie gebraucht wird, aus denselben Zahlen (`lage`).
  const zweiseitig = (rng, ohneNeg, hoch, tief) => {
    const h = hoch(), t = ohneNeg ? null : tief();
    if(t) t.dataRef = Object.assign({}, t.dataRef, {neg:1});
    if(h && t) return (rng ? rng() : 1) < .5 ? t : h;
    return h || t;
  };
  const wort = n => ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'][n] || String(n);
  // Der erste Tag des Fensters, so wie ihn die Erklärung im Blatt nennt.
  // Liegt der Anfang des Fensters vor dem ersten Spieltag, nennt der Satz
  // den ersten Spieltag: in der ersten Woche der Liga stand „seit dem
  // 18.05." über einer Liga, die am 22.05. begann.
  const ligaAb = (matches || []).reduce((t, m) => { const x = mts(m); return x <= jetzt && x < t ? x : t; }, Infinity);
  const seit14 = datumFmt(new Date(Math.max(ab14, Number.isFinite(ligaAb) ? ligaAb : ab14)), 'tm');
  // Womit eine Rangliste vergleicht: mit dem Stand am Tag der letzten Karte
  // derselben Frage, höchstens sechzig Tage zurück; stand sie nie, mit dem
  // Stand vor dreißig Tagen. Eine Frage steht höchstens einmal in dreißig
  // Tagen [28 `VORLAGE_SPERRE_TAGE`]: mit vierzehn Tagen fiel jede Bewegung
  // dazwischen unter den Tisch, und die Ewige Tafel stand nach Juli nie mehr.
  // Vor der ersten Woche der Liga gibt es keinen Stand, mit dem sich
  // vergleichen ließe (`null`, die Frage schweigt): eine junge Liga las
  // „Am 03.05. standen die beiden noch nicht in der Liste" über eine Liga,
  // die am 22.05. begann, und jeder Platz war „neu". Liegt der Vergleich
  // davor, rückt er auf das Ende der ersten Woche, solange danach noch eine
  // Woche bleibt.
  const vergleichAb = key => { const z = (zuletztJe || {})[key];
    const roh = z != null ? Math.max(jetzt - 60 * TAG, Math.min(jetzt - 14 * TAG, z)) : jetzt - 30 * TAG;
    const frueh = ligaAb + 7 * TAG;
    return roh >= frueh ? roh : jetzt - frueh >= 7 * TAG ? frueh : null; };

  // ── Die Karte zeigt, das Blatt erklärt [§C33] ─────────────────────────
  // Titel, Bild und Satz sagten dreimal dasselbe: „gewinnen sieben Partien
  // mehr als erwartet" über „+7 Siege mehr als erwartet" und „51 von 79 ·
  // erwartet 44", darunter „51 Siege aus 79 Partien. Nach Elo waren 44 zu
  // erwarten." Die Karte trägt jetzt nur Titel und Bild, und `desc` ist die
  // Erklärung, die das Blatt unter dem Bild zeigt: was gemessen ist, über
  // welchen Zeitraum, gegen wen, ab welcher Schwelle. Sie nennt keine Zahl,
  // die Titel oder Bild schon zeigen, nur ihre eigenen (Zeitraum,
  // Mindestmenge, Vergleichswert).

  // ── 1. Der Aufwind: wer holt in vierzehn Tagen am meisten Elo ────────
  // Gezählt werden die Punkte der Partien, nicht der Stand: die Elo beginnt
  // jeden Monat neu [§3.5a], und ein Stand am 3. sagte über die Form so
  // wenig wie einer am 30. Die Summe der Deltas läuft über die Grenze des
  // Monats hinweg. Die Kurve zeigt acht Wochen, die letzten zwei hell, und
  // die sechs Wochen davor stehen im Satz: ohne sie ist ein Plus von 60 kein
  // Aufwind, sondern vielleicht der Normalfall. Ein Aufwind holt in zwei
  // Wochen mehr als in den sechs davor und mindestens AUFWIND_MIN_ELO: an
  // den echten Partien holt der Beste der vierzehn Tage zwischen 50 und 340,
  // und unter hundert war es meist der Erste eines ruhigen Fensters. Ohne
  // AUFWIND_MIN_DAVOR Partien vor dem Fenster gibt es kein Davor: „In den
  // sechs Wochen davor stand die Elo still" stand über einem, der erst zwei
  // Wochen dabei war.
  // Und gespielt haben muss man auch davor: nach einer langen Pause war jeder
  // Gewinn „mehr als in sechs Wochen davor", in denen es keine Partie gab.
  const AUFWIND_TAGE_DAVOR = 2;
  const AUFWIND_MIN_PARTIEN = 8, AUFWIND_MIN_ELO = 100, AUFWIND_MIN_DAVOR = 20;
  // So viele andere braucht ein „die meisten“ oder „die längste“: gegen
  // einen einzigen hieß „länger als jede Serie der Liga“ nichts.
  const VERGLEICH_ANDERE = 3;
  // Nach unten dieselbe Frage: wer in den vierzehn Tagen mindestens
  // AUFWIND_MIN_ELO verliert und mehr als in den sechs Wochen davor.
  T.push({ key:'form_aufwind', make: (rng, ohneNeg) => {
    const karte = vz => {
      const ids = activePids.filter(id => { const x = von(id);
        return x && x.g14 >= AUFWIND_MIN_PARTIEN && x.gV >= AUFWIND_MIN_DAVOR
          && [...x.tage.keys()].filter(t => t[0] === 'a').length >= AUFWIND_TAGE_DAVOR && vz * x.d14 >= AUFWIND_MIN_ELO && vz * x.d14 > vz * x.dV; });
      const r = besteNach(ids, id => vz * von(id).d14);
      if(!r.length) return null;
      const pid = ziehe(r, rng).id, x = von(pid), plus = Math.round(x.d14), vor = Math.round(x.dV);
      const ks = [...x.tage.keys()].sort();
      let sum = 0;
      const v = [0].concat(ks.map(k => Math.round(sum += x.tage.get(k))));
      const k = ks.filter(z => z[0] === 'a').length;
      // Die Spieltage des Fensters für das Blatt: Tag, Elo, Partien.
      const tg = ks.filter(z => z[0] === 'b').map(z => { const d = new Date(z.slice(1) + 'T12:00:00');
        return [datumFmt(d, 'wt').slice(0, 2) + ' ' + datumFmt(d, 'tm'), Math.round(x.tage.get(z)), x.tageN.get(z)]; });
      // Der Satz nennt den Nächsten: hinter dem Ersten den Zweiten, sonst den,
      // der noch mehr holte (oder verlor).
      const i = r.findIndex(y => y.id === pid), neben = i === 0 ? r[1] : r[0];
      const zweiter = neben ? {p:neben.id, d:Math.round(von(neben.id).d14), vorn:i !== 0} : null;
      const neg = vz < 0;
      return { cat:'personal', ic:neg ? 'trendDown' : 'trendUp', prio:5, anlass:zuletzt(pid),
        // Der Titel vergleicht, statt eine Zahl zu nennen: „holt in 14 Tagen
        // 287 Elo" sagte nicht, ob das viel ist. Das Plus steht im Bild.
        title:neg ? `${nameOf(pid)} verliert in 14 Tagen mehr Elo als in sechs Wochen davor`
          : `${nameOf(pid)} holt in 14 Tagen mehr Elo als in sechs Wochen davor`,
        desc:`Es zählt die Elo aus allen Partien seit dem ${seit14}, auch über einen Monatswechsel hinweg. `
          + `Dabei ist, wer mindestens ${AUFWIND_MIN_ELO} Elo ${neg ? 'verliert' : 'holt'} und mehr als in den sechs Wochen davor.`,
        vv:(neg ? '−' : '+') + Math.abs(plus), vl:'Elo in 14 Tagen',
        dataRef:{ ambientPid:pid, bild:{f:'aufwind', p:pid, v, k, d:plus, vor, g:x.g14, w:x.w14,
          x:[datumFmt(new Date(ab56), 'tm'), datumFmt(now, 'tm')], nb:zweiter, tg} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 2. Über der Erwartung: mehr Siege, als die Elo aller vier versprach ─
  // Die Erwartung ist die der Partie (`m.exp_a`), aus der Elo von Gegnern
  // und Mitspieler vor ihr — dieselbe Erwartung wie im Positionsprofil
  // [§C44]. Wer viele Siege holt, weil er mit Starken spielt, steht hier
  // nicht vorn; wer mit Schwächeren gewinnt, schon. Gezählt wird der Sieg,
  // nicht das Torverhältnis: „gewinnt 3,4 Partien mehr als erwartet" ist
  // ein Satz, den man nachzählen kann.
  // Ab drei Siegen über der Erwartung: an den echten Partien lag der Erste
  // der vierzehn Tage zwischen 1,5 und 7, und darunter trennte ihn vom
  // Zweiten oft eine Zehntelpartie.
  const ERWARTUNG_MIN_PARTIEN = 10, ERWARTUNG_MIN_PLUS = 3;
  // Nach unten: wer so viele Partien weniger gewinnt, als die Elo sagt.
  T.push({ key:'form_erwartung', make: (rng, ohneNeg) => {
    const ids = activePids.filter(id => { const x = von(id); return x && x.g14 >= ERWARTUNG_MIN_PARTIEN; });
    const karte = vz => {
      const r = besteNach(ids, id => vz * (von(id).w14 - von(id).e14)).filter(y => y.v > 0);
      const q = r.filter(y => y.v >= ERWARTUNG_MIN_PLUS);
      if(!q.length) return null;
      const c = ziehe(q, rng), pid = c.id, x = von(pid), i = r.indexOf(c), neg = vz < 0;
      // Die Zeilen sind die ersten drei, der Gezogene steht darin; ist er
      // Vierter, steht er als dritte Zeile.
      const zeilen = r.slice(0, 3).concat(i > 2 ? [c] : []).slice(-3).map(y => { const z = von(y.id);
        return {p:y.id, w:z.w14, g:z.g14, e:+z.e14.toFixed(1), hell:y === c ? 1 : 0}; });
      return { cat:'personal', ic:neg ? 'sollMinus' : 'sollPlus', prio:5, anlass:zuletzt(pid),
        title:`${nameOf(pid)} gewinnt ${Math.round(c.v)} Partien ${neg ? 'weniger' : 'mehr'} als erwartet`,
        desc:`Die Siegchance vor jeder Partie kommt aus der Elo der vier Spieler. `
          + `Zusammengezählt ergeben die Chancen seit dem ${seit14} die erwarteten Siege.`,
        vv:(neg ? '−' : '+') + Math.round(c.v), vl:neg ? 'Siege weniger als erwartet' : 'Siege mehr als erwartet',
        dataRef:{ ambientPid:pid, bild:{f:'erwartung', z:zeilen,
          fav:[x.fav[0], x.fav[1], +x.fav[2].toFixed(1)], aus:[x.aus[0], x.aus[1], +x.aus[2].toFixed(1)]} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 3. Form gegen Laufbahn: die Quote der vierzehn Tage gegen die davor ─
  // „Beste Siegquote der letzten 14 Tage" stand hier und kürte meist, wer
  // ohnehin am meisten gewinnt. Gefragt ist, wer über oder unter sich
  // selbst spielt: die Laufbahn davor ist der Maßstab. Beide Richtungen
  // [§C33], je unter sich: nach oben die drei, die am weitesten zulegen,
  // nach unten die drei, die am weitesten nachlassen.
  const FORM_MIN_PARTIEN = 10, FORM_MIN_LAUFBAHN = 40, FORM_MIN_ABSTAND = .12;
  T.push({ key:'form_gegen_laufbahn', make: (rng, ohneNeg) => {
    const ids = activePids.filter(id => { const x = von(id); return x && x.g14 >= FORM_MIN_PARTIEN && x.gV >= FORM_MIN_LAUFBAHN; });
    const karte = vz => {
      const r = besteNach(ids, id => { const x = von(id); return vz * (x.w14 / x.g14 - x.wV / x.gV); }).filter(y => y.v > 0);
      const q = r.filter(y => y.v >= FORM_MIN_ABSTAND);
      if(!q.length) return null;
      const c = ziehe(q, rng), pid = c.id, x = von(pid), jetztQ = pct(x.w14 / x.g14), sonst = pct(x.wV / x.gV), neg = vz < 0;
      const zeilen = r.slice(0, 3).concat(r.indexOf(c) > 2 ? [c] : []).slice(-3).map(y => { const z = von(y.id);
        return {p:y.id, v:pct(z.wV / z.gV), j:pct(z.w14 / z.g14), g:z.g14, w:z.w14, hell:y === c ? 1 : 0}; });
      return { cat:'personal', ic:neg ? 'sollMinus' : 'steigerung', prio:5, anlass:zuletzt(pid),
        // Nach unten nennt der Titel die Laufbahn mit: „gewinnt zuletzt 38 %
        // der Partien" läse sich ohne sie wie ein Lob. Das Bild zeigt die
        // Quoten als Punkte und nur den Abstand als Zahl.
        title:neg ? `${nameOf(pid)} gewinnt zuletzt ${jetztQ}\u00a0% der Partien statt ${sonst}\u00a0%`
          : `${nameOf(pid)} gewinnt zuletzt ${jetztQ}\u00a0% der Partien`,
        desc:`Die Siegquote seit dem ${seit14} im Vergleich mit der ganzen Laufbahn davor. `
          + `Dabei ist, wer zuletzt mindestens ${FORM_MIN_PARTIEN} und davor ${FORM_MIN_LAUFBAHN} Partien gespielt hat.`,
        vv:jetztQ + '\u00a0%', vl:'Siegquote in 14 Tagen',
        dataRef:{ ambientPid:pid, bild:{f:'steigung', z:zeilen} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 4. Die knappen Partien: gewinnt jemand das 10:9 öfter als sonst ──
  // Gezählt wird die Laufbahn: knappe Partien gegen alle übrigen. Stehen
  // darf die Karte nur nach KNAPP_JUNG knappen Partien in den vierzehn
  // Tagen, gewonnen oder verloren wie die Richtung, sonst sagte sie Monat
  // für Monat dasselbe; eine einzelne war kein Anlass, wie in der
  // Padel-Liga mit ihren knappen Sätzen. Der Titel vergleicht und behauptet keinen Sieg: an den echten
  // Partien gewann der Beste nach oben 42 % der knappen Partien gegen 18 %
  // der übrigen, und „gewinnt die knappen Partien" hätte über einem
  // gestanden, der die meisten verliert. Ein 10:9 ist fast ein Münzwurf,
  // ein Unterschied unter KNAPP_ABSTAND ist Zufall; an den echten Partien
  // lagen die Abstände bis zu 24 Punkte weit, nach beiden Seiten.
  const KNAPP_MIN = 15, KNAPP_ANDERE = 40, KNAPP_ABSTAND = .1, KNAPP_JUNG = 2;
  T.push({ key:'spieler_knapp', make: (rng, ohneNeg) => {
    const ids = activePids.filter(id => { const x = von(id); return x && x.kn >= KNAPP_MIN && x.on >= KNAPP_ANDERE; });
    const karte = vz => {
      const neg = vz < 0;
      const r = besteNach(ids.filter(id => (neg ? von(id).kl14 : von(id).kw14) >= KNAPP_JUNG),
        id => { const x = von(id); return vz * (x.kw / x.kn - x.ow / x.on); }).filter(y => y.v >= KNAPP_ABSTAND);
      if(!r.length) return null;
      const pid = ziehe(r, rng).id, x = von(pid);
      return { cat:'personal', ic:neg ? 'sollMinus' : 'target', prio:4, anlass:neg ? x.klLetzt : x.knLetzt,
        title:`${nameOf(pid)} gewinnt knappe Partien ${neg ? 'seltener' : 'öfter'} als die übrigen`,
        desc:`Knapp ist eine Partie mit nur einem Tor Unterschied, also 10:9 oder 9:10. `
          + `Dabei ist, wer mindestens ${KNAPP_MIN} solche Partien gespielt hat.`,
        vv:pct(x.kw / x.kn) + '\u00a0%', vl:'Siegquote in knappen Partien',
        dataRef:{ ambientPid:pid, bild:{f:'anzeige', p:pid, kn:x.kn, kw:x.kw, on:x.on, ow:x.ow} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 4b. Die knappen Siege und Niederlagen der dreißig Tage ─────────
  // Eine andere Frage als die davor: nicht, ob jemand die knappen Partien
  // gewinnt, sondern wie viele der eigenen Siege (nach unten: Niederlagen)
  // in dreißig Tagen knapp waren — gemessen am Anteil knapper Partien in
  // der ganzen Liga. An den echten Partien endet etwa jede siebte Partie
  // mit einem Tor Unterschied; ab acht Siegen, drei davon knapp und einem
  // Anteil 15 Prozentpunkte über dem der Liga stand die Karte an knapp
  // einem Drittel der Spieltage, für fünf Spieler, nach unten an einem
  // guten Drittel für sechs. Mit weniger als acht Siegen war ein Anteil ein
  // Zufall (drei von fünf sind zwei Partien). Der Abstand ist ein Zuschlag
  // und kein Vielfaches: in der Padel-Liga ist jeder zweite Satz knapp, das
  // Doppelte wäre dort unerreichbar, und beide Ligen zählen gleich.
  // Das Bild zeigt höchstens die letzten zwölf knappen als Kacheln; der
  // Balken darüber trägt alle.
  const KNAPP30_MIN = 8, KNAPP30_K = 3, KNAPP30_PLUS = .15, KNAPP30_KACHELN = 12;
  const ordinal = n => ['', 'jede', 'jede zweite', 'jede dritte', 'jede vierte', 'jede fünfte', 'jede sechste', 'jede siebte',
    'jede achte', 'jede neunte', 'jede zehnte', 'jede elfte', 'jede zwölfte'][n] || `jede ${n}.`;
  T.push({ key:'knapp_monat', make: (rng, ohneNeg) => {
    const L = lage(), ligaQ = L.ligaN ? L.ligaKn / L.ligaN : 0;
    if(!(ligaQ > 0)) return null;
    const karte = vz => {
      const neg = vz < 0;
      const r = besteNach(activePids.filter(dabei), id => {
        const l = von(id).l30.filter(z => z[1] !== neg), k = l.filter(z => z[2]).length;
        return l.length >= KNAPP30_MIN && k >= KNAPP30_K && k / l.length >= ligaQ + KNAPP30_PLUS ? k / l.length : null; });
      if(!r.length) return null;
      const pid = ziehe(r, rng).id, N = nameOf(pid);
      const l = von(pid).l30.filter(z => z[1] !== neg), kn = l.filter(z => z[2]);
      const W = neg ? 'Niederlagen' : 'Siege', k = kn.length, n = l.length;
      const zahlwort = wort(k);
      return { cat:'personal', ic:neg ? 'sollMinus' : 'target', prio:4, anlass:kn[kn.length - 1][0],
        title:`${zahlwort[0].toUpperCase() + zahlwort.slice(1)} der ${wort(n)} ${W} von ${N} in 30 Tagen waren knapp`,
        desc:`Knapp ist eine Partie mit nur einem Tor Unterschied, also 10:9 oder 9:10. `
          + `In der ganzen Liga endet etwa ${ordinal(Math.round(1 / ligaQ))} Partie so.`,
        vv:pct(k / n) + ' %', vl:neg ? 'knappe Niederlagen in 30 Tagen' : 'knappe Siege in 30 Tagen',
        dataRef:{ ambientPid:pid, bild:{f:'knappreihe', p:pid, neg:neg ? 1 : 0, n, k, liga:pct(ligaQ),
          kn:kn.slice(-KNAPP30_KACHELN).map(z => [datumFmt(new Date(z[0]), 'tm'), z[3]])} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── Der Spieltag eines Spielers: ein Gang für fünf Fragen ──────────
  // Die wievielte Partie des Tages, der Wochentag, was nach einem Sieg und nach
  // einer Niederlage kam, die Elo je Spieltag und die Partner. Die ersten
  // drei zählen ein halbes Jahr und nicht die Laufbahn: über Jahre gleichen
  // sich die Quoten an, und nach und nach fände keine der Fragen mehr
  // jemanden. Die Partner zählen die Laufbahn, wie im Profil.
  const GEWOHNT_TAGE = 182;
  let _tagweise = null;
  const tagweise = () => {
    if(_tagweise) return _tagweise;
    const je = {}, wt = new Set(), ab = jetzt - GEWOHNT_TAGE * TAG;
    const neu = () => ({stelle:[0, 1, 2, 3].map(() => [0, 0]), wt:[0, 1, 2, 3, 4, 5, 6].map(() => [0, 0, 0]),
      nachN:[0, 0], nachS:[0, 0], tage:[], pa:{}});
    lage().bis.forEach(m => {
      const t = mts(m), k = tagKey(t), wd = (new Date(t).getDay() + 6) % 7, aW = m.winner === 'A';
      [[m.a1, m.a2, aW], [m.a2, m.a1, aW], [m.b1, m.b2, !aW], [m.b2, m.b1, !aW]].forEach(([id, mit, w]) => {
        if(!id || !pm[id]) return;
        const x = je[id] || (je[id] = neu()), plus = z => { z[0]++; if(w) z[1]++; };
        if(mit) plus(x.pa[mit] || (x.pa[mit] = [0, 0]));
        if(t < ab) return;
        let d = x.tage[x.tage.length - 1];
        if(!d || d.k !== k){ x.tage.push(d = {k, t, n:0, d:0, w:null}); x.wt[wd][2]++; }
        plus(x.stelle[Math.min(3, d.n)]);
        plus(x.wt[wd]);
        if(d.w != null) plus(d.w ? x.nachS : x.nachN);
        d.n++; d.w = w; d.t = t; d.d += Number((m.deltas || {})[id]) || 0;
        wt.add(wd);
      });
    });
    return _tagweise = {je, wt:[...wt].sort((a, b) => a - b)};
  };
  const quote = z => z[0] ? z[1] / z[0] : 0;
  const summe = l => l.reduce((s, z) => [s[0] + z[0], s[1] + z[1]], [0, 0]);
  // Die Gezogenen einer Frage: wer dabei ist und die Schwelle nimmt, der
  // größte Abstand zuerst.
  const gewohnt = suche => activePids.filter(dabei).map(pid => ({pid, x:tagweise().je[pid]})).filter(o => o.x)
    .map(o => Object.assign(o, suche(o.x, o.pid))).filter(o => o.v > 0)
    .sort((a, b) => b.v - a.v || (a.pid < b.pid ? -1 : 1));
  const einer = (l, rng) => l[Math.min(l.length - 1, Math.floor((rng ? rng() : 0) * Math.min(3, l.length)))];

  // ── Die Partie des Tages, die jemand am häufigsten gewinnt ─────
  // Vier Punkte: die erste, zweite und dritte Partie des Tages und alle danach. Gesucht ist
  // eine Stelle, die sich von jeder anderen abhebt, nicht nur vom Schnitt:
  // sonst stimmte „öfter als jede andere“ nicht. Nach unten dieselbe
  // Rechnung mit den Niederlagen, das Bild zeigt weiter die Siegquoten.
  T.push({key:'tag_stelle', make: (rng, ohneNeg) => {
    const karte = neg => {
      const l = gewohnt(x => {
        if(x.stelle.some(z => z[0] < 10)) return {v:0};
        const r = x.stelle.map((z, i) => ({i, q:neg ? 1 - quote(z) : quote(z)})).sort((a, b) => b.q - a.q || a.i - b.i);
        return {i:r[0].i, v:r[0].q - r[1].q >= .08 ? r[0].q - r[1].q : 0};
      });
      if(!l.length) return null;
      const {pid, x, i} = einer(l, rng), N = nameOf(pid), W = neg ? 'verliert' : 'gewinnt', q = pct(quote(x.stelle[i]));
      return {cat:'personal', ic:'clock', prio:4, anlass:zuletzt(pid),
        title:i < 3 ? `${['Die erste Partie', 'Die zweite Partie', 'Die dritte Partie'][i]} des Tages ${W} ${N} öfter als jede andere`
          : `Ab der vierten Partie des Tages ${W} ${N} öfter als davor`,
        desc:`Die Punkte zeigen die Siegquote in der ersten, zweiten, dritten und jeder späteren Partie eines Tages in den letzten sechs Monaten. `
          + `Dabei ist, wer für jeden Punkt mindestens zehn Partien gespielt hat.`,
        vv:q + ' %', vl:'Siegquote an dieser Stelle',
        dataRef:{ambientPid:pid, stand:`stelle#${pid}|${i}`, bild:{f:'tageslauf', p:pid, hl:i, neg:neg ? 1 : 0,
          z:x.stelle.map(z => z.slice()), q:pct(quote(summe(x.stelle)))}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── Der Wochentag, an dem jemand am meisten gewinnt ────────────────
  // Verglichen mit allen anderen Tagen zusammen, und nur ein Wochentag mit
  // mehreren Spieltagen: acht Siege an einem einzigen Mittwoch
  // machten sonst den Mittwoch zum besten Tag.
  const WOCHENTAGE = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
  T.push({key:'wochentag', make: (rng, ohneNeg) => {
    const karte = neg => {
      const l = gewohnt(x => {
        const r = x.wt.map((z, i) => { const rest = summe(x.wt.filter((_, j) => j !== i)), v = (quote(z) - quote(rest)) * (neg ? -1 : 1);
          return {i, v:z[0] >= 15 && z[2] >= 4 && rest[0] >= 30 && v >= .1 ? v : 0}; }).sort((a, b) => b.v - a.v || a.i - b.i);
        return r[0];
      });
      if(!l.length) return null;
      const {pid, x, i} = einer(l, rng), tage = tagweise().wt;
      return {cat:'personal', ic:'calendar', prio:4, anlass:zuletzt(pid),
        title:`${nameOf(pid)} ${neg ? 'verliert' : 'gewinnt'} ${WOCHENTAGE[i]} öfter als an anderen Tagen`,
        desc:`Jede Säule ist die Siegquote an diesem Wochentag in den letzten sechs Monaten. `
          + `Dabei ist, wer an diesem Wochentag mindestens 15 Partien an vier Tagen gespielt hat.`,
        vv:pct(quote(x.wt[i])) + ' %', vl:'Siegquote ' + WOCHENTAGE[i],
        dataRef:{ambientPid:pid, stand:`wochentag#${pid}|${i}`, bild:{f:'wochentage', p:pid, hl:i, neg:neg ? 1 : 0,
          z:tage.map(j => [j].concat(x.wt[j]))}}};
    };
    return zweiseitig(rng, ohneNeg, () => karte(false), () => karte(true));
  }});

  // ── Nach einer Niederlage und nach einem Sieg ──────────────────────
  // Es zählt nur die nächste Partie am selben Tag. Beide Antworten sind
  // gleich viel wert: wer sich nach einer Niederlage fängt, und wer auf
  // einem Sieg weiterläuft.
  T.push({key:'reaktion', make: rng => {
    const l = gewohnt(x => { const v = Math.abs(quote(x.nachN) - quote(x.nachS));
      return {v:x.nachN[0] >= 20 && x.nachS[0] >= 20 && v >= .1 ? v : 0}; });
    if(!l.length) return null;
    const {pid, x} = einer(l, rng), N = nameOf(pid), konter = quote(x.nachN) > quote(x.nachS);
    return {cat:'personal', ic:'cycle', prio:4, anlass:zuletzt(pid),
      title:konter ? `Nach einer Niederlage gewinnt ${N} öfter als nach einem Sieg`
        : `Nach einem Sieg gewinnt ${N} öfter als nach einer Niederlage`,
      desc:`Es zählt die nächste Partie am selben Tag, über die letzten sechs Monate. `
        + `Dabei ist, wer nach Siegen und nach Niederlagen mindestens zwanzigmal weitergespielt hat.`,
      vv:pct(quote(konter ? x.nachN : x.nachS)) + ' %', vl:konter ? 'nach einer Niederlage' : 'nach einem Sieg',
      dataRef:{ambientPid:pid, stand:`reaktion#${pid}|${konter ? 'n' : 's'}`, bild:{f:'zehner', p:pid, hl:konter ? 0 : 1, n:x.nachN.slice(), s:x.nachS.slice()}}};
  }});

  // ── Zwei Partner im Vergleich ──────────────────────────────────────
  // Alle Partner stehen mit ihrer gemeinsamen Siegquote auf einer Skala;
  // genannt sind der beste und der schwächste, die gerade spielen. Das
  // Verhältnis steht als Wort, die Quoten zeigt das Bild. Ab vier Partnern
  // und 25 Punkten Abstand: bei zweien ist es kein Vergleich, darunter
  // liest man den Abstand auf der Skala nicht.
  const SKALA_ZEIGT = 9;
  T.push({key:'partner_skala', make: rng => {
    const l = gewohnt((x, pid) => {
      const r = Object.keys(x.pa).filter(id => aktiv(id) && id !== pid && x.pa[id][0] >= 12)
        .map(id => ({id, q:quote(x.pa[id]), n:x.pa[id][0], w:x.pa[id][1]})).sort((a, b) => b.q - a.q || b.n - a.n || (a.id < b.id ? -1 : 1));
      const da = r.filter(z => dabei(z.id)), a = da[0], b = da[da.length - 1];
      return {r, a, b, v:r.length >= 4 && da.length > 1 && b.q > 0 && a.q - b.q >= .25 ? a.q - b.q : 0};
    });
    if(!l.length) return null;
    const {pid, r, a, b} = einer(l, rng), f = a.q / b.q;
    const mal = f >= 3.2 ? 'mehr als dreimal so oft wie' : f >= 2.9 ? 'dreimal so oft wie' : f >= 2.15 ? 'mehr als doppelt so oft wie'
      : f >= 1.95 ? 'doppelt so oft wie' : f >= 1.75 ? 'fast doppelt so oft wie' : 'viel öfter als';
    const zeigt = r.filter(z => z !== a && z !== b).sort((x, y) => y.n - x.n).slice(0, SKALA_ZEIGT - 2).concat(a, b);
    return {cat:'team', ic:'users', prio:4, anlass:zuletzt(pid),
      title:`Mit ${nameOf(a.id)} gewinnt ${nameOf(pid)} ${mal} mit ${nameOf(b.id)}`,
      desc:`Je weiter rechts ein Partner steht, desto höher ist die gemeinsame Siegquote der Laufbahn. Dabei ist, wer mindestens zwölf Partien mit ${nameOf(pid)} gespielt hat.`,
      vv:pct(a.q) + ' %', vl:'mit ' + nameOf(a.id),
      dataRef:{ambientPid:pid, stand:`skala#${pid}|${a.id}|${b.id}`, bild:{f:'skala', p:pid, a:a.id, b:b.id,
        z:zeigt.map(z => [z.id, z.n, z.w])}}};
  }});

  // ── Rauf und runter: wessen Elo am stärksten schwankt ──────────────
  // Der Weg, der rauf und wieder runter ging, je Spieltag über dreißig
  // Tage: die kleinere der beiden Richtungen zählt doppelt. Der Ausschlag
  // ohne Vorzeichen fand auch, wer einmal fiel und dann nur stieg — das ist
  // der Aufwind (`form_aufwind`), keine Schwankung. Je Spieltag und nicht
  // als Summe: sonst stünde vorn, wer am häufigsten spielt.
  T.push({key:'elo_schwankung', make: () => {
    const l = activePids.map(pid => { const t = ((tagweise().je[pid] || {}).tage || []).filter(d => d.t >= jetzt - 30 * TAG);
        const weg = r => t.reduce((s, d) => s + Math.max(0, r * d.d), 0);
        return {pid, t, v:t.length >= 5 ? 2 * Math.min(weg(1), weg(-1)) / t.length : 0}; })
      .filter(o => o.v > 0).sort((a, b) => b.v - a.v || (a.pid < b.pid ? -1 : 1));
    const o = l[0];
    if(l.length < VERGLEICH_ANDERE + 1 || !dabei(o.pid)) return null;
    const dreht = o.t.filter((d, i) => i && d.d * o.t[i - 1].d < 0).length;
    if(dreht < 2) return null;
    return {cat:'form', ic:'trendUp', prio:4, anlass:zuletzt(o.pid),
      title:`Die Elo von ${nameOf(o.pid)} schwankt gerade stärker als jede andere`,
      desc:`Die Bahn zeigt, wie weit es an den Spieltagen der letzten 30 Tage rauf und wieder runter ging. `
        + `Dabei ist, wer in dieser Zeit an mindestens fünf Tagen gespielt hat.`,
      vv:'±' + Math.round(o.v), vl:'Elo je Spieltag',
      dataRef:{ambientPid:o.pid, stand:`schwankung#${o.pid}`, bild:{f:'achterbahn', p:o.pid,
        t:o.t.slice(-12).map(d => [datumFmt(new Date(d.t), 'tm'), Math.round(d.d)])}}};
  }});

  // ── Wie eng es vorn zugeht: dieser Monat gegen die Monate davor ────
  // Die Elo beginnt jeden Monat neu, deshalb zählt der Stand am selben Tag:
  // am 20. gegen den 20. der Monate davor, nicht gegen ihr Ende. Eng sind
  // die ersten drei, weit vorn der Erste gegen den Zweiten; beides nur,
  // wenn es kein Monat davor so sah.
  T.push({key:'liga_abstand', make: () => {
    const heute = now.getDate(), ms = {}, mk = tagKey(now).slice(0, 7);
    if(heute < 8 || heute > 27) return null;
    lage().bis.forEach(m => {
      const k = tagKey(mts(m));
      if(Number(k.slice(8, 10)) > heute) return;
      const s = ms[k.slice(0, 7)] || (ms[k.slice(0, 7)] = {}), d = m.deltas || {};
      [m.a1, m.a2, m.b1, m.b2].forEach(id => { if(!id) return; const x = s[id] || (s[id] = [0, 0]); x[0]++; x[1] += Number(d[id]) || 0; });
    });
    const vorn = k => { const s = ms[k];
      const r = Object.keys(s).filter(id => s[id][0] >= 5 && (k !== mk || aktiv(id))).map(id => [id, s[id][1]])
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3);
      return r.length < 3 ? null : {k, ids:r.map(z => z[0]), ab:r.map(z => Math.round(r[0][1] - z[1]))}; };
    const mon = Object.keys(ms).sort().map(vorn).filter(Boolean), j = mon.pop();
    if(!j || j.k !== mk || mon.length < 3 || !dabei(j.ids[0])) return null;
    const eng = Math.min(...mon.map(o => o.ab[2])), weit = Math.max(...mon.map(o => o.ab[1]));
    const art = j.ab[2] <= eng * .9 ? 'eng' : j.ab[1] >= weit * 1.1 && j.ab[1] >= 20 ? 'weit' : null;
    if(!art) return null;
    // Fünf Monate davor, und der Monat, der bisher vorn lag, ist dabei.
    const zeig = mon.slice(-5), best = mon.find(o => art === 'eng' ? o.ab[2] === eng : o.ab[1] === weit);
    if(!zeig.includes(best)) zeig.splice(0, 1, best);
    return {cat:'history', ic:'chartBar', prio:4, anlass:mts(lage().bis[lage().bis.length - 1]),
      // „Als je zuvor“ stimmte nicht: verglichen ist nur derselbe Tag.
      title:art === 'eng' ? `So eng war es vorn zu dieser Zeit im Monat noch nie`
        : `So klar wie ${nameOf(j.ids[0])} führte zu dieser Zeit im Monat noch niemand`,
      desc:`Die Elo beginnt jeden Monat neu, jede Spalte zeigt einen Monat bis zum selben Tag. Oben steht der Führende, darunter die beiden nächsten.`,
      vv:String(art === 'eng' ? j.ab[2] : j.ab[1]), vl:'Elo Abstand',
      dataRef:{ambientPids:art === 'eng' ? j.ids : [j.ids[0]], bild:{f:'abstand', art, hl:j.ids,
        mon:zeig.concat(j).map(o => [o.k, o.ab[1], o.ab[2]])}}};
  }});

  // ── 5. Die Chronik einer Laufbahn ───────────────────────────────────
  // Die Chronik vergibt jeden Monat ihre Einträge [§C39], und wer sie
  // Monat für Monat hält, sieht man nur in der Matrix. Gezählt werden die
  // abgeschlossenen Monate: der laufende kann bis zu seinem Ende noch
  // wechseln. Er steht im Bild gestrichelt dabei, wie in der Matrix, und
  // zählt nicht mit. Eine Schattenseite zählt nicht als Eintrag einer
  // Reihe — sie steht rot in der Zelle, aber eine Reihe aus Schattenseiten
  // ist kein Fun Fact über jemanden.
  //   gold   in jedem der letzten Monate ein legendärer Eintrag, ab zwei
  //   reihe  in jedem der letzten Monate ein Eintrag, ab CHRONIK_MIN_REIHE,
  //          und nur, solange es höchstens CHRONIK_MAX_GLEICH andere so
  //          weit gebracht haben: an den echten Partien hielten zehn von
  //          zwölf im Juni und im Juli einen Eintrag, und „steht in jedem
  //          Monat" war dann die Regel und keine Nachricht
  //   neu    der erste Eintrag überhaupt im letzten Monat, nach Monaten ohne
  //   erstgold  der erste legendäre Eintrag überhaupt im letzten Monat: an
  //          den echten Partien hielt fast jeder jeden Monat einen Eintrag,
  //          und die Reihe stand nur im Oktober zur Wahl; der erste legendäre
  //          ist dagegen jedes Mal eine Nachricht
  // Die Reihe ist ein Stand und wächst nur am Monatsende: sie steht in den
  // CHRONIK_FRISCH_TAGE nach dem Schluss des Monats, der sie verlängert hat
  // [§C33]. „steht seit Juni in jedem Monat der Chronik" stand am 30.10.,
  // einen Monat nach dem Schluss, der es zuletzt bewegt hatte.
  const CHRONIK_MIN_REIHE = 3, CHRONIK_MAX_GLEICH = 2, CHRONIK_MIN_GOLD = 2, CHRONIK_FRISCH_TAGE = 16;
  T.push({ key:'chronik_reihe', make: rng => {
    let alle = [];
    try { alle = allSeasonTitles().slice().reverse(); } catch(e){ alle = []; }
    const zu = alle.filter(t => !t.live && seasonEnd(t.sid).getTime() <= jetzt);
    if(zu.length < 2) return null;
    const schluss = seasonEnd(zu[zu.length - 1].sid).getTime();
    if(jetzt - schluss > CHRONIK_FRISCH_TAGE * TAG) return null;
    // Gezählt wird über die ganze Laufbahn, gezeichnet die letzten acht
    // Monate. Mit acht Monaten als Zählfenster hieß es nach Jahren „hält zum
    // ersten Mal eine legendäre Chronik", wenn die letzte zwei Jahre alt
    // war, und eine Reihe über zwanzig Monate stand als acht da, „seit" dem
    // Monat, an dem das Fenster begann.
    const cols = alle.filter(t => seasonStart(t.sid).getTime() <= jetzt);
    const zellen = id => cols.map(t => {
      const a = chronikEintragVon(t, id), offen = !zu.includes(t);
      const gewertet = (t.awarded || []).some(x => x.pid === id) || (t.empty || []).includes(id);
      if(!a) return [t.sid, gewertet ? '' : null, '', '', offen ? 1 : 0];
      return [t.sid, chronikZellStufe(t, id) || '', a.ic || 'trophy', a.short || a.name || '', offen ? 1 : 0];
    });
    const kand = [];
    activePids.forEach(id => {
      const z = zellen(id), fest = z.filter(c => !c[4]);
      const positiv = c => !!(c[1] && c[1] !== 'schatten');
      let lauf = 0, gold = 0;
      for(let i = fest.length - 1; i >= 0 && positiv(fest[i]); i--) lauf++;
      for(let i = fest.length - 1; i >= 0 && fest[i][1] === 'legendaer'; i--) gold++;
      const gesamt = fest.filter(positiv).length, gespielt = fest.filter(c => c[1] !== null).length;
      const legendaer = fest.filter(c => c[1] === 'legendaer').length;
      // `z` ist die ganze Laufbahn; das Bild trägt davon die letzten acht.
      if(gold >= CHRONIK_MIN_GOLD) kand.push({id, art:'gold', z, lauf:gold, w:300 + gold});
      else if(legendaer === 1 && fest.length && fest[fest.length - 1][1] === 'legendaer' && gespielt >= 2) kand.push({id, art:'erstgold', z, lauf:1, w:250});
      else if(lauf >= CHRONIK_MIN_REIHE) kand.push({id, art:'reihe', z, lauf, w:200 + lauf});
      else if(gesamt === 1 && positiv(fest[fest.length - 1]) && gespielt >= 3) kand.push({id, art:'neu', z, lauf:1, w:100 + gespielt});
    });
    const gleich = c => kand.filter(y => y.art === c.art && y.lauf >= c.lauf).length - 1;
    const r = kand.filter(c => c.art !== 'reihe' || gleich(c) <= CHRONIK_MAX_GLEICH)
      .sort((a, b) => b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    if(!r.length) return null;
    const c = ziehe(r, rng), n = nameOf(c.id), letzterT = zu[zu.length - 1];
    // Der Monat mit Jahr, wenn es nicht das laufende ist: „seit Mai" hieß
    // nach Jahren nicht mehr, welcher Mai.
    const monat = sid => { const l = String(seasonLabel(sid));
      return String(sid).slice(0, 4) === String(sidJetzt || '').slice(0, 4) ? l.split(' ')[0] : l; };
    const e = chronikEintragVon(letzterT, c.id) || {};
    const andere = gleich(c);
    const title = c.art === 'gold' ? `${n} hält ${wort(c.lauf)} Monate in Folge eine legendäre Chronik`
      : c.art === 'erstgold' ? `${n} hält zum ersten Mal eine legendäre Chronik`
      : c.art === 'reihe' ? `${n} steht seit ${monat(c.z.filter(y => !y[4]).slice(-c.lauf)[0][0])} in jedem Monat der Chronik`
      : `${n} steht zum ersten Mal in der Chronik`;
    const ohne = c.z.filter(y => !y[4] && y[1] !== null).length - 1;
    const desc = c.art === 'erstgold'
      ? `Legendär ist die höchste Stufe der Chronik. Im ${monat(letzterT.sid)} kam „${e.name || 'der Eintrag'}“ dazu, `
        + `nach ${ohne === 1 ? 'einem gewerteten Monat' : wort(ohne) + ' gewerteten Monaten'} ohne legendären Eintrag.`
      : c.art === 'neu'
      ? `Die Einträge der Chronik werden jeden Monat neu vergeben. Im ${monat(letzterT.sid)} kam „${e.name || 'der erste Eintrag'}“ dazu, `
        + `nach ${ohne === 1 ? 'einem gewerteten Monat' : wort(ohne) + ' gewerteten Monaten'} ohne.`
      : (c.art === 'gold' ? `Legendär ist die höchste Stufe der Chronik. ` : `Die Einträge der Chronik werden jeden Monat neu vergeben. `)
        + `Es zählen nur abgeschlossene Monate. `
        // Verglichen ist mit den Reihen, die gerade laufen: „schaffte das
        // sonst keiner" hieß über Jahre auch alle Reihen davor, und die
        // wurden nie gezählt.
        + (andere > 0 ? (andere === 1 ? `So lange schafft das gerade sonst nur einer.` : `So lange schaffen das gerade sonst nur ${wort(andere)}.`)
          : `So lange schafft das gerade sonst niemand.`);
    return { cat:'history', ic:'verlauf', prio:4, title, desc, anlass:schluss,
      vv:String(c.lauf), vl:c.art === 'neu' ? 'erster Eintrag' : c.art === 'erstgold' ? 'erste legendäre' : 'Monate in Folge',
      // So viele Zeilen zu acht Monaten, dass der Monat aus dem Titel im
      // Bild ist (dazu der laufende und einer davor), höchstens drei: der
      // Titel nannte den ersten Monat der Reihe, und bei mehr als acht
      // Monaten in Folge lag er vor der ersten Zelle.
      // Eine Reihe derselben Person wächst jeden Monat um einen: sie steht
      // erst wieder, wenn die Karte dazwischen eine andere zeigte.
      dataRef:{ ambientPid:c.id, stand:c.art + '#' + c.id, bild:{f:'chronik', p:c.id, art:c.art,
        z:c.z.slice(-Math.min(24, Math.max(8, Math.ceil(((c.art === 'reihe' || c.art === 'gold' ? c.lauf : 0) + 2) / 8) * 8))), lauf:c.lauf} } };
  }});

  // ── 6. Die Chemie eines Duos ────────────────────────────────────────
  // Dieselbe Rechnung wie das Netz der Duos [§C44]: Sieg und Torverhältnis
  // gegen die Erwartung der Partie, je zur Hälfte, die Summe geteilt durch
  // die gemeinsamen Partien plus `POS_SCHRUMPF`. Die Siegquote fragte etwas
  // anderes: zwei Starke gewinnen zusammen immer, zwei Schwächere nie, und
  // „gewinnen zusammen" stand über einem Duo, das genau so spielte, wie
  // seine Elo es versprach. Gezeigt wird nur ein Duo, das in den vierzehn
  // Tagen zusammen gespielt hat — die Chemie von vor drei Monaten ist
  // Geschichte, kein Fun Fact.
  // Die Chemie über die Laufbahn ist ein Stand; erzählt wird sie, wenn sie
  // in den vierzehn Tagen gewachsen ist, mindestens um CHEMIE_MIN_ZULETZT
  // Siege über der Erwartung [§C33]. Sonst stand dasselbe Duo nach einem
  // Monat mit demselben Satz wieder da („Leon und Martin gewinnen sechs
  // Partien mehr als erwartet", 5.08. und 9.09.).
  const CHEMIE_MIN_PARTIEN = 12, CHEMIE_MIN_WERT = .05, CHEMIE_MIN_ZULETZT = 1;
  // Nach unten dasselbe mit umgekehrtem Vorzeichen: ein Duo, das zusammen
  // weniger gewinnt, als die Elo sagt, ab denselben Schwellen.
  T.push({ key:'duo_chemie', make: (rng, ohneNeg) => {
    const duo = {};
    lage().bis.forEach(m => {
      const e = m.exp_a != null && isFinite(m.exp_a) ? Number(m.exp_a) : .5;
      [[m.a1, m.a2, m.winner === 'A', m.score_a, m.score_b, e], [m.b1, m.b2, m.winner === 'B', m.score_b, m.score_a, 1 - e]]
        .forEach(([a, b, w, gf, ga, ex]) => {
          if(!a || !b || !aktiv(a) || !aktiv(b)) return;
          const k = paarKey(a, b), d = duo[k] || (duo[k] = {g:0, s:0, w:0, e:0, t:0, w14:0, e14:0});
          d.g++; if(w) d.w++; d.e += ex; d.t = Math.max(d.t, mts(m));
          if(mts(m) >= ab14){ if(w) d.w14++; d.e14 += ex; }
          d.s += ((w ? 1 : 0) - ex + posTorLeistung(gf, ga, ex)) / 2;
        });
    });
    const wert = k => duo[k].s / (duo[k].g + POS_SCHRUMPF);
    const karte = vz => {
      const ks = Object.keys(duo).filter(k => duo[k].g >= CHEMIE_MIN_PARTIEN && duo[k].t >= ab14 && vz * wert(k) >= CHEMIE_MIN_WERT
          && vz * (duo[k].w14 - duo[k].e14) >= CHEMIE_MIN_ZULETZT)
        .sort((a, b) => vz * (wert(b) - wert(a)) || duo[b].g - duo[a].g || (a < b ? -1 : 1));
      if(!ks.length) return null;
      const k = ziehe(ks, rng), d = duo[k], [a, b] = k.split('|'), neg = vz < 0;
      // Gewählt wird nach der Rechnung des Netzes; gesagt wird, was man
      // nachzählen kann: Siege gegen die Siege, die die Elo erwarten ließ.
      // „Kein Duo spielt deutlicher über der Erwartung als …" verstand beim
      // ersten Lesen niemand.
      const pp = Math.round(wert(k) * 100), mehr = Math.round(vz * (d.w - d.e));
      const nn = `${nameOf(a)} und ${nameOf(b)}`, wie = neg ? 'weniger' : 'mehr';
      return { cat:'team', ic:neg ? 'sollMinus' : 'duo', prio:5, anlass:d.t,
        title:mehr >= 2 ? `${nn} gewinnen ${wort(mehr)} Partien ${wie} als erwartet` : `${nn} gewinnen zusammen ${wie} als erwartet`,
        // Der Satz sagt, woher die Erwartung kommt. „Die Elo der vier ließ
        // 43,7 erwarten" warf die Frage auf, was die Gegner damit zu tun haben.
        desc:`Die Siegchancen vor allen gemeinsamen Partien ergeben zusammen die erwarteten Siege. `
          + `Dabei sind Duos ab ${CHEMIE_MIN_PARTIEN} gemeinsamen Partien.`,
        vv:(neg ? '−' : '+') + mehr, vl:neg ? 'Siege weniger als erwartet' : 'Siege mehr als erwartet',
        // Ohne zweites Duo im Bild: eine Karte über ein Duo zeigte zwei, und
        // „Julian und Henry · 18 Partien" hatte mit der Aussage nichts zu tun.
        // `m` trägt das Vorzeichen: der Bogen ist darunter rot wie im Netz.
        dataRef:{ ambientPids:[a, b], pairKind:'team', bild:{f:'chemie', a, b, pp, m:vz * mehr, g:d.g, w:d.w, e:+d.e.toFixed(1)} } };
    };
    return zweiseitig(rng, ohneNeg, () => karte(1), () => karte(-1));
  }});

  // ── 7. Die Rolle: wo jemand spielt und wo er besser ist ─────────────
  // Das Positionsprofil [§C44] und seine Landkarte: waagerecht, wo jemand
  // spielt, senkrecht, wo er gegen den eigenen Schnitt besser ist. Erzählt
  // wird der Wechsel: in den vierzehn Tagen steht jemand deutlich öfter auf
  // der anderen Seite als davor. Der Spieler, der meist auf der schwächeren
  // Seite steht, ist ein Stand und stand Monat für Monat gleich da; gespeicherte
  // Karten dieser Art zeichnet die Landkarte weiter. „X gehört nach vorn" maß die rohe
  // Siegquote je Position und widersprach damit dem Profil im Profil.
  const ROLLE_MIN_PARTIEN = 10, ROLLE_MIN_LAUFBAHN = 30, ROLLE_MIN_WECHSEL = .15, ROLLE_MIN_MEIST = .55;
  T.push({ key:'rolle_seite', make: rng => {
    const L = {};
    activePids.forEach(id => { try { L[id] = positionsLage(posPerfFrom(id, lage().bis)); } catch(e){} });
    const ids = Object.keys(L).filter(id => L[id].aG + L[id].dG > 0);
    if(!ids.length) return null;
    const skala = Math.max(.10, ...ids.map(id => Math.abs(L[id].rA - L[id].rD)));
    const bonus = (l, pos) => { try { return Math.round((posFactor(l, pos, cfg.pos_swing) - 1) * 100); } catch(e){ return 0; } };
    const wechsel = besteNach(ids.filter(id => { const x = von(id); return x && x.g14 >= ROLLE_MIN_PARTIEN && x.gV >= ROLLE_MIN_LAUFBAHN; }),
      id => { const x = von(id); return Math.abs(x.aG14 / x.g14 - x.aGV / x.gV); })
      // Ein Wechsel heißt: die Mehrheit der Partien kippt auf die andere
      // Seite — davor weniger als die Hälfte dort, zuletzt mindestens
      // ROLLE_MIN_MEIST. Ein Sprung von 10 auf 45 % stand als „meist" im
      // Titel, und einer von 62 auf 86 % in der Abwehr war keiner.
      .filter(y => { const x = von(y.id), q = x.aG14 / x.g14, v = x.aGV / x.gV, sturm = q > v;
        return y.v >= ROLLE_MIN_WECHSEL && (sturm ? q : 1 - q) >= ROLLE_MIN_MEIST && (sturm ? v : 1 - v) < .5; });
    // Beim Wechsel steht das Gesicht dort, wo der Spieler in den vierzehn
    // Tagen stand, und der Ring dort, wo er davor stand; die Höhe bleibt die
    // des Profils über die ganze Laufbahn.
    const bild = (id, art, a, a0) => ({f:'landkarte', p:id, art, a:+a.toFixed(3), d:+(L[id].rA - L[id].rD).toFixed(3),
      st:L[id].staerker, s:+skala.toFixed(3), a0:a0 == null ? null : +a0.toFixed(3),
      aG:L[id].aG, dG:L[id].dG, rA:Math.round(L[id].rA * 100), rD:Math.round(L[id].rD * 100),
      // Was das Profil in der Elo bewirkt: der Positionsbonus eines Siegs
      // auf jeder Seite [§C44], so wie er am Tag der Karte galt.
      fa:bonus(L[id], 'atk'), fd:bonus(L[id], 'def')});
    // Nur der Wechsel: „steht meist in der Abwehr und ist im Sturm stärker"
    // ist ein Stand, der sich über Monate nicht bewegt, und ein Stand ist
    // kein Fun Fact [§C33].
    const alle = wechsel.map(y => ({id:y.id, art:'wechsel'}));
    if(!alle.length) return null;
    const wahl = ziehe(alle, rng);
    if(wahl.art === 'wechsel'){
      const id = wahl.id, x = von(id), sturm = x.aG14 / x.g14 > x.aGV / x.gV;
      const jetztN = sturm ? x.aG14 : x.dG14;
      const wo = sturm ? 'im Sturm' : 'in der Abwehr';
      return { cat:'personal', ic:'sideSwap', prio:5, anlass:zuletzt(id),
        title:`${nameOf(id)} steht zuletzt meist ${wo}`,
        desc:`Die Partien seit dem ${seit14} im Vergleich mit allen davor. `
          + `„Stärker“ steht an der Position, auf der ${nameOf(id)} über die ganze Laufbahn besser spielt.`,
        vv:pct(jetztN / x.g14) + '\u00a0%', vl:wo,
        dataRef:{ ambientPid:id, bild:bild(id, 'wechsel', x.aG14 / x.g14, x.aGV / x.gV) } };
    }
    return null;
  }});

  // ── 8. Die Liga in Zahlen: eine runde Marke und wie sie wuchs ───────
  // Hier standen „7.512 Tore in 466 Partien" und „Die Liga lebt seit 96
  // Tagen" — Zahlen, die jeden Tag stimmten und an keinem eine Nachricht
  // waren. Die Karte meldet sich nur, wenn die Liga eine runde Marke
  // überschritten hat, in den sieben Tagen davor.
  //
  // Das Bild zeigt die Marke selbst: die letzten runden Marken als Punkte
  // auf einer Zeitleiste, jeder an dem Tag, an dem er fiel, die neue in der
  // Farbe der Karte (30c `liga`). Stehen die Punkte enger, kam die Liga
  // schneller voran. Vorher stand oben die Partie, die die Marke riss —
  // „Stefan und Leo 10:9 02.12." über „Das 11.000. Tor" —, und wer nicht
  // nachdachte, las ein Ergebnis ohne Bezug; darunter Säulen je Monat, deren
  // letzte zwei Tage alt war und wie ein Einbruch aussah. Die Partie steht
  // jetzt als Satz im Blatt (31 `liga`), und die Karte nennt keinen Spieler.
  //
  // Wie oft: `_ligaMarkeRund` (26c) zählt Partien in Hunderten, Tore in
  // Tausenden, mit einem Schritt, der mit der Liga wächst. Mit festen
  // Fünftausendern kam die Karte bei 100.000 Toren alle paar Wochen.
  const LIGA_FRISCH_TAGE = 7;
  T.push({ key:'liga_marke', make: () => {
    const bis = lage().bis;
    if(bis.length < 50) return null;
    let tore = 0, hit = null;
    bis.forEach((m, i) => {
      const vor = tore; tore += (m.score_a || 0) + (m.score_b || 0);
      if(mts(m) < jetzt - LIGA_FRISCH_TAGE * TAG) return;
      if(_ligaMarkeRund('partien', i + 1)) hit = {art:'partien', n:i + 1, m};
      else if(!hit || hit.art !== 'partien'){
        const s = _markenSchritt(tore, LIGA_MARKE_BASIS.tore);
        for(let v = Math.floor(vor / s) * s + s; v <= tore; v += s) if(_ligaMarkeRund('tore', v)) hit = {art:'tore', n:v, m};
      }
    });
    if(!hit) return null;
    const mk = _ligaMarken(hit.art, hit.n, bis);
    if(mk.length < 2) return null;
    return { cat:'history', ic:'hundred', prio:5, anlass:mts(hit.m),
      title: hit.art === 'partien' ? `Die Liga hat ihre ${hit.n}. Partie gespielt` : `In der Liga ist das ${hit.n}. Tor gefallen`,
      // Was gemessen ist und wie das Bild zu lesen ist; die Partie, die die
      // Marke riss, setzt das Blatt aus `mid` dazu, auch unter gespeicherten
      // Karten. Keine Zahl des Bilds: der Schritt steht in dessen Legende.
      desc: (hit.art === 'partien' ? 'Es zählt jede Partie' : 'Es zählen die Tore beider Teams')
        + ` seit dem ersten Spieltag am ${datumFmt(bis[0].created_at, 'tmj')}. Jeder Punkt der Leiste ist eine runde Zahl`
        + ` an dem Tag, an dem sie erreicht war.`,
      vv:String(hit.n), vl:hit.art === 'partien' ? 'Partien' : 'Tore',
      dataRef:{ bild:{f:'liga', art:hit.art, n:hit.n, mid:hit.m.id, mk, s:_markenSchritt(hit.n, LIGA_MARKE_BASIS[hit.art]),
        summe:[bis.length, tore, new Set(bis.map(m => tagKey(m.created_at))).size]} } };
  }});

  // ── Das Tempo: mehr Partien je Spieltag als in den Monaten davor ────
  // Dieselbe Frage wie in der Padel-Liga. Gemessen gegen die letzten
  // TEMPO_MONATE Monate, nicht gegen alle: der erste Monat einer Liga ist
  // oft ihr dichtester, und „so viele wie nie" hätte danach nie mehr
  // gezogen. Kein Spieltag feiert das Tempo der Liga, also nimmt die Karte
  // keinen Anlass vorweg.
  const TEMPO_MONATE = 3;
  T.push({ key:'liga_tempo', make: () => {
    if(!sidJetzt) return null;
    const je = {}, tg = {};
    lage().bis.forEach(m => { const sid = (seasonOf(m.created_at) || {}).id; if(!sid) return;
      je[sid] = (je[sid] || 0) + 1; (tg[sid] || (tg[sid] = new Set())).add(tagKey(m.created_at)); });
    if(!je[sidJetzt] || tg[sidJetzt].size < 2) return null;
    const mon = Object.keys(je).sort(), q = k => je[k] / tg[k].size;
    const davor = mon.filter(k => k < sidJetzt), zuletzt = davor.slice(-TEMPO_MONATE);
    if(zuletzt.length < TEMPO_MONATE || q(sidJetzt) <= Math.max(...zuletzt.map(q))) return null;
    const hoeher = davor.filter(k => q(k) >= q(sidJetzt)).pop();
    // Ein Monat aus einem anderen Jahr trägt sein Jahr: „zuletzt im Mai"
    // hieße in einer Liga über Jahre nicht, welcher Mai.
    const wort = k => String(k).slice(0, 4) === String(sidJetzt).slice(0, 4) ? monatVon(k) : String(seasonLabel(k));
    const zeig = mon.filter(k => k <= sidJetzt).slice(-12), M = monatVon(sidJetzt);
    return { cat:'history', ic:'calendar', prio:4, anlass:mts(lage().bis[lage().bis.length - 1]),
      vv:komma(Math.round(q(sidJetzt) * 10) / 10, 1), vl:'Partien je Spieltag',
      // Die Zahl steht im Tacho; der Titel sagt, was sie bedeutet [§C33].
      title:hoeher ? `Im ${M} spielt die Liga mehr Partien je Spieltag als zuletzt`
        : `Im ${M} spielt die Liga so viele Partien je Spieltag wie nie`,
      desc:`Ein Spieltag ist jeder Tag mit mindestens einer Partie. `
        + (hoeher ? `Mehr waren es zuletzt im ${wort(hoeher)}.` : `Kein Monat davor hatte so viele Partien je Spieltag.`),
      dataRef:{ ambientPids:[], bild:{f:'tempo', mon:zeig.map(k => [k, Math.round(q(k) * 10)]), hl:zeig.length - 1} } };
  }});

  // ══ Die zweite Runde: Stände der Liga, Duos, Saisons ══════════════════
  // Mit acht Fragen blieb an rund jedem zweiten stillen Tag der Slot leer:
  // die Sperre derselben These über dieselbe Person hält dreißig Tage, und
  // acht Fragen über zwölf Spieler waren nach zwei Wochen ausgesprochen.
  // Abwechslung entsteht durch mehr Fragen, nicht durch eine weichere
  // Sperre [§C33]. Jede Frage unten fragt etwas, das keine andere fragt,
  // und jede liest die Rechnung des Teils der App, zu dem ihr Knopf führt.

  // Der Monat der Ziehung. `currentSeason` fragt die Uhr des Geräts, und ein
  // nachgetragener Slot gehört dem Monat seines Tages.
  const sidJetzt = (seasonOf(now) || {}).id || null;
  const tagImMonat = now.getDate();
  const monatVon = sid => String(seasonLabel(sid)).split(' ')[0];
  const sidVor = sid => { const [y, mo] = String(sid).split('-').map(Number);
    return mo > 1 ? y + '-' + String(mo - 1).padStart(2, '0') : (y - 1) + '-12'; };
  const sichtbarId = id => !!pm[id] && sichtbar(pm[id]);

  // ── Ein zweiter Durchgang für Reihen, Duos und Duelle ─────────────────
  // Die laufende Serie und die beste je Spieler, die Elo jeder Saison mit
  // ihrem höchsten Stand, jede gemeinsame Partie eines Duos in Folge und
  // jedes Duell zweier Spieler — alles bis zur Ziehung, in einem Lauf.
  let _memoV = null;
  const verlauf = () => {
    if(_memoV) return _memoV;
    const je = {}, duo = {}, duell = {};
    const zu = id => je[id] || (je[id] = {serie:0, best:0, seit:0, peak:null, peakSid:null, sid:{}, partner:new Map(), mitAb:new Map()});
    lage().bis.forEach(m => {
      const t = mts(m), sid = (seasonOf(m.created_at) || {}).id, aW = m.winner === 'A', dl = m.deltas || {};
      [[m.a1, m.a2, aW, m.score_a, m.score_b], [m.b1, m.b2, !aW, m.score_b, m.score_a]].forEach(([x, y, w, gf, ga]) => {
        [[x, y], [y, x]].forEach(([id, mit]) => {
          if(!id || !pm[id]) return;
          const z = zu(id), s = z.sid[sid] || (z.sid[sid] = {g:0, w:0, e:0});
          s.g++; if(w) s.w++; s.e += Number(dl[id]) || 0;
          // Die Elo einer Saison beginnt bei `cfg.start_elo` und ist die
          // Summe ihrer Punkte — dieselbe Zahl wie `seasonEndElos`, aber an
          // jedem Schnitt.
          const elo = cfg.start_elo + s.e;
          if(z.peak == null || elo > z.peak){ z.peak = elo; z.peakSid = sid; z.peakT = t; }
          z.serie = w ? z.serie + 1 : 0;
          if(w && z.serie === 1) z.seit = t;
          if(z.serie > z.best) z.best = z.serie;
          if(mit && pm[mit]){ z.partner.set(mit, (z.partner.get(mit) || 0) + 1); if(!z.mitAb.has(mit)) z.mitAb.set(mit, t); }
        });
        if(!x || !y || !pm[x] || !pm[y]) return;
        const k = paarKey(x, y), d = duo[k] || (duo[k] = {g:0, w:0, gf:0, ga:0, serie:0, best:0, t:0, se:{}, sg:{}, l:[]});
        d.g++; if(w) d.w++; d.gf += gf || 0; d.ga += ga || 0; d.t = t;
        d.serie = w ? d.serie + 1 : 0; if(d.serie > d.best) d.best = d.serie;
        // Fünftens die Elo beider aus der Partie: der Verlauf im Rennen um
        // das Team der Saison.
        d.l.push([t, w ? 1 : 0, gf || 0, ga || 0, (Number(dl[x]) || 0) + (Number(dl[y]) || 0)]);
        // Der gemeinsame Elo-Zuwachs eines Monats, die Rechnung des Teams
        // der Saison (`_seasonTeamOfBerechnet`: die Punkte beider aus den
        // gemeinsamen Partien).
        d.se[sid] = (d.se[sid] || 0) + (Number(dl[x]) || 0) + (Number(dl[y]) || 0);
        d.sg[sid] = (d.sg[sid] || 0) + 1;
      });
      [m.a1, m.a2].forEach(a => [m.b1, m.b2].forEach(b => {
        if(!a || !b || !pm[a] || !pm[b]) return;
        const k = paarKey(a, b);
        (duell[k] || (duell[k] = [])).push([t, aW ? a : b]);
      }));
    });
    return _memoV = {je, duo, duell};
  };
  const vl = id => verlauf().je[id] || null;

  // Die Tabelle eines Monats zu einem Zeitpunkt: Elo, Partien, Siege, je
  // Spieler, der darin gespielt hat. Ein Monat ist ein Zeitraum [§C40]: wer
  // in ihm spielte, steht darin. Geordnet wie `saisonRang`, nach der Elo.
  const tabelle = (sid, bisMs) => {
    const o = {};
    lage().bis.forEach(m => {
      if(mts(m) > bisMs || (seasonOf(m.created_at) || {}).id !== sid) return;
      const aW = m.winner === 'A';
      [[m.a1, aW], [m.a2, aW], [m.b1, !aW], [m.b2, !aW]].forEach(([id, w]) => {
        if(!id || !sichtbarId(id)) return;
        const x = o[id] || (o[id] = {id, e:0, g:0, w:0});
        x.e += Number((m.deltas || {})[id]) || 0; x.g++; if(w) x.w++;
      });
    });
    return Object.values(o).map(x => ({id:x.id, elo:Math.round(cfg.start_elo + x.e), g:x.g, w:x.w}))
      .sort((a, b) => b.elo - a.elo || b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
  };
  const platzIn = (l, id) => l.findIndex(x => x.id === id) + 1;
  // Der Platz jedes Spielers am Ende jedes Tages des Monats bis zum Slot,
  // in der Ordnung der Tabelle (`tabelle`): daraus zeichnet die Karte die
  // Vorschau des Positionsverlaufs (`posvMiniSvg`), wie sie unter der
  // Rangliste steht. Vorher zeigte sie die Tabelle selbst, die man beim
  // Öffnen der App ohnehin als Erstes sieht. Gespeichert werden die ersten
  // fünf und die Genannten; `N` ist das ganze Feld, damit die Achse stimmt.
  // Die Farben wie im Verlauf (`posvFarben`).
  const monatsVerlauf = (sid, bisMs, hl) => {
    const ms = lage().bis.filter(m => mts(m) <= bisMs && (seasonOf(m.created_at) || {}).id === sid);
    const D = new Date(bisMs).getDate(), o = {}, pos = {}, st = new Set();
    let i = 0;
    for(let tag = 1; tag <= D; tag++){
      for(; i < ms.length && new Date(mts(ms[i])).getDate() <= tag; i++){
        const m = ms[i], aW = m.winner === 'A';
        st.add(tag);
        [[m.a1, aW], [m.a2, aW], [m.b1, !aW], [m.b2, !aW]].forEach(([id, w]) => {
          if(!id || !sichtbarId(id)) return;
          const x = o[id] || (o[id] = {id, e:0, w:0});
          x.e += Number((m.deltas || {})[id]) || 0; if(w) x.w++;
        });
      }
      Object.values(o).map(x => ({id:x.id, elo:Math.round(cfg.start_elo + x.e), w:x.w}))
        .sort((a, b) => b.elo - a.elo || b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de'))
        .forEach((x, k) => { (pos[x.id] || (pos[x.id] = new Array(D).fill(0)))[tag - 1] = k + 1; });
    }
    const ende = Object.keys(pos).sort((a, b) => pos[a][D - 1] - pos[b][D - 1]), farbe = posvFarben(ende);
    return {f:'posv', sid, N:ende.length, D, st:[...st].sort((a, b) => a - b), hl:hl || [],
      r:ende.filter((id, k) => k < 5 || (hl || []).includes(id)).map(id => [id, pos[id], farbe[id]])};
  };

  // Die Karriere-Elo zu einem Zeitpunkt: der Schnitt der Saison-Endstände,
  // gewichtet nach Partien (`_eloErgebnis`), aus den Partien bis dahin.
  const karriere = bisMs => {
    const s = {};
    lage().bis.forEach(m => {
      if(mts(m) > bisMs) return;
      const sid = (seasonOf(m.created_at) || {}).id;
      [m.a1, m.a2, m.b1, m.b2].forEach(id => {
        if(!id || !pm[id]) return;
        const k = id + '|' + sid, x = s[k] || (s[k] = {id, e:0, g:0});
        x.e += Number((m.deltas || {})[id]) || 0; x.g++;
      });
    });
    const o = {};
    Object.values(s).forEach(x => { const y = o[x.id] || (o[x.id] = {id:x.id, sum:0, g:0});
      y.sum += (cfg.start_elo + x.e) * x.g; y.g += x.g; });
    return Object.values(o).filter(x => aktiv(x.id)).map(x => ({id:x.id, elo:Math.round(x.sum / x.g), g:x.g}))
      .sort((a, b) => b.elo - a.elo || b.g - a.g || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
  };

  // Was sich auf einem Podest in vierzehn Tagen getan hat. `jetzt` und
  // `vor` sind geordnete Listen mit `id`; zurück kommt der erste Wechsel
  // auf den drei Plätzen (wer neu oben steht, wer neu auf dem Podest) oder
  // der engste Abstand zweier Nachbarn darauf.
  const podestLage = (jetztL, vorL, wert, eng) => {
    const drei = jetztL.slice(0, 3), alt = vorL.map(x => x.id);
    const out = [];
    drei.forEach((x, i) => {
      // Wer vor vierzehn Tagen nicht in der Liste stand, ist neu darin.
      const vorher = alt.indexOf(x.id), neu = vorher < 0;
      if((neu || vorher > i) && (i === 0 || neu || vorher > 2)) out.push({art:i === 0 ? 'spitze' : 'podest', id:x.id, platz:i + 1,
        vorher:neu ? 0 : vorher + 1, ueber:vorL[i] && vorL[i].id !== x.id ? vorL[i].id : null});
    });
    for(let i = 0; i < drei.length - 1; i++){
      const d = wert(drei[i]) - wert(drei[i + 1]);
      if(d <= eng(drei[i])) out.push({art:'eng', id:drei[i + 1].id, vor:drei[i].id, platz:i + 2, d});
    }
    return out;
  };

  // ── 9. Die Spitze des Monats und wie sie sich in einer Woche bewegte ──
  // Der Verlauf der Plätze im Monat bis zum Tag der Karte. Zur Halbzeit
  // am 15. steht schon die Halbzeit, am Anfang eines Monats sagt eine Woche
  // nichts, am Ende steht der Meister bald selbst im Feed. Erzählt wird,
  // was sich bewegt: wer in einer Woche aufs Podest kletterte, wer die
  // Spitze übernahm, oder wie eng es oben steht. Ab SPITZE_MIN_TAGE
  // Spieltagen im Monat, sonst ist die Tabelle ein Zufall der ersten Abende;
  // eng heißt höchstens SPITZE_ENG Elo, an den echten Partien trennten
  // Erste und Zweite zur Monatsmitte meist 20 bis 90.
  const SPITZE_MIN_TAGE = 5, SPITZE_ENG = 12, SPITZE_MIN_PARTIEN = 10, SPITZE_SPRUNG = 2;
  T.push({ key:'saison_spitze', make: rng => {
    if(!sidJetzt || tagImMonat < 8 || tagImMonat > 27 || tagImMonat === 15) return null;
    const ab = jetzt - 7 * TAG;
    if(ab <= seasonStart(sidJetzt).getTime()) return null;
    const tage = new Set(lage().bis.filter(m => (seasonOf(m.created_at) || {}).id === sidJetzt).map(m => tagKey(m.created_at)));
    if(tage.size < SPITZE_MIN_TAGE) return null;
    const l = tabelle(sidJetzt, jetzt), v = tabelle(sidJetzt, ab);
    if(l.length < 5) return null;
    const kand = podestLage(l, v, x => x.elo, () => SPITZE_ENG)
      .filter(c => aktiv(c.id) && podestDabei(c) && (c.art !== 'podest' || c.vorher - c.platz >= SPITZE_SPRUNG || !c.vorher)
        && (l[platzIn(l, c.id) - 1] || {}).g >= SPITZE_MIN_PARTIEN
        && (c.art !== 'eng' || (l[platzIn(l, c.vor) - 1] || {}).g >= SPITZE_MIN_PARTIEN));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), x = l[platzIn(l, c.id) - 1], mon = monatVon(sidJetzt);
    const y = v[platzIn(v, c.id) - 1] || null, plus = x.elo - (y ? y.elo : cfg.start_elo);
    const n = nameOf(c.id);
    let title;
    if(c.art === 'spitze'){
      title = c.ueber ? `${n} übernimmt die Spitze des ${mon} von ${nameOf(c.ueber)}` : `${n} steht an der Spitze des ${mon}`;
    } else if(c.art === 'podest'){
      title = c.vorher ? `${n} klettert in einer Woche von Platz ${c.vorher} auf Platz ${c.platz}`
        : `${n} steht nach einer Woche auf Platz ${c.platz}`;
    } else {
      const um = c.d === 0 ? 'keine Elo' : c.d === 1 ? 'ein Elo' : c.d + ' Elo';
      title = c.d === 0 ? `${nameOf(c.vor)} und ${n} stehen im ${mon} gleichauf auf Platz ${c.platz - 1}`
        : c.platz === 2 ? `${nameOf(c.vor)} führt im ${mon} mit ${um} vor ${n}`
        : `${nameOf(c.vor)} liegt im ${mon} ${um} vor ${n} auf Platz 2`;
    }
    const desc = `Die Elo beginnt jeden Monat neu. `
      + `Verglichen wird mit dem Stand vor einer Woche, ab ${SPITZE_MIN_PARTIEN} Partien im Monat.`;
    const pids = c.art === 'eng' ? [c.vor, c.id] : [c.id];
    return { cat:'season', ic:'chartBar', prio:5, title, desc, anlass:zuletzt(c.id),
      vv:String(x.elo), vl:'Elo im ' + mon,
      // `pl`: die Elo des Genannten in den sieben Tagen, eine Zeile im Blatt.
      dataRef:{ ambientPids:pids, bild:Object.assign(monatsVerlauf(sidJetzt, jetzt, pids), {pl:[c.id, plus]}) } };
  }});

  // ── 10. Die Ewige Tafel: das Podest der Karriere-Elo ─────────────────
  // Die Karriere-Elo ist der Schnitt der Saisonenden, gewichtet nach
  // Partien, und bewegt sich langsam: ein Wechsel auf ihrem Podest ist eine
  // Nachricht, ein Stand nicht. Erzählt wird, wer in vierzehn Tagen aufs
  // Podest kam oder vorbeizog, oder welche Nachbarn darauf höchstens
  // TAFEL_ENG Elo trennen. Die Tafel ist die ganze aktive Liga, wie im
  // Reiter; wer genannt wird, hat TAFEL_MIN_PARTIEN Partien der Laufbahn,
  // so viele wie ein Monat — mit zwanzig Partien stand jemand nach seinem
  // ersten guten Monat auf dem Podest.
  // Steht das Podest still — an den echten Partien von Juli bis Oktober
  // dieselben drei —, ist eine Bewegung, wenn ein Nachbar seit dem Vergleich
  // mindestens TAFEL_AUF Elo aufgeholt hat [§C33].
  const TAFEL_MIN_PARTIEN = 40, TAFEL_ENG = 10, TAFEL_AUF = 20;
  T.push({ key:'tafel_karriere', make: rng => {
    const abT = vergleichAb('tafel_karriere');
    if(abT == null) return null;
    const l = karriere(jetzt), v = karriere(abT);
    if(l.length < 4 || v.length < 4) return null;
    const kand = podestLage(l, v, x => x.elo, () => TAFEL_ENG)
      .filter(c => l[c.platz - 1].g >= TAFEL_MIN_PARTIEN && (c.art !== 'eng' || l[c.platz - 2].g >= TAFEL_MIN_PARTIEN));
    for(let i = 0; i < 2 && !kand.length; i++){
      const a = l[i], b = l[i + 1], a0 = v.find(x => x.id === a.id), b0 = v.find(x => x.id === b.id);
      if(!a0 || !b0 || b.g < TAFEL_MIN_PARTIEN || a.g < TAFEL_MIN_PARTIEN) continue;
      const auf = (a0.elo - b0.elo) - (a.elo - b.elo);
      if(auf >= TAFEL_AUF && a.elo - b.elo > TAFEL_ENG) kand.push({art:'auf', id:b.id, vor:a.id, platz:i + 2, d:auf});
    }
    const da = kand.filter(podestDabei);
    if(!da.length) return null;
    const c = ziehe(da, rng), n = nameOf(c.id), x = l[c.platz - 1];
    const title = c.art === 'spitze' ? (c.ueber ? `${n} überholt ${nameOf(c.ueber)} an der Spitze der Ewigen Tafel` : `${n} führt die Ewige Tafel an`)
      : c.art === 'podest' ? `${n} steht neu auf Platz ${c.platz} der Ewigen Tafel`
      // „rückt 26 Elo an Leon heran" las sich wie ein Abstand von 26 Elo;
      // die 26 sind, um wie viel er kleiner wurde, und das sagt das „um".
      : c.art === 'auf' ? `${n} rückt ${nameOf(c.vor)} auf der Ewigen Tafel um ${c.d} Elo näher`
      : c.d === 0 ? `${nameOf(c.vor)} und ${n} stehen auf der Ewigen Tafel gleichauf`
      : `${nameOf(c.vor)} liegt auf der Ewigen Tafel ${c.d} Elo vor ${n}`;
    const desc = `Die Karriere-Elo ist der Schnitt der Elo am Ende jedes Monats. `
      // Der Tag des Vergleichs steht unter dem Podest (`seit`), nicht noch
      // einmal hier.
      + `Dabei ist, wer mindestens ${TAFEL_MIN_PARTIEN} Partien gespielt hat.`;
    const pids = c.art === 'eng' || c.art === 'auf' ? [c.vor, c.id] : [c.id];
    return { cat:'history', ic:'tafelStein', prio:5, title, desc, anlass:zuletzt(c.id), vv:String(x.elo), vl:'Karriere-Elo',
      dataRef:{ ambientPids:pids, bild:{f:'karriere', hl:pids, seit:datumFmt(new Date(abT), 'tm'),
        pd:l.slice(0, 5).map(z => ({p:z.id, t:z.elo + ' Elo', v:(v.findIndex(q => q.id === z.id) + 1) || 0, g:z.g}))} } };
  }});

  // ── 11. Die Laufbahn in Summen: wer aufholt ───────────────────────────
  // Die meisten Siege, Partien und Tore der Laufbahn, der Erste und der
  // Zweite. Ein Stand an der Spitze ist der Normalfall; erzählt wird, wenn
  // der Zweite in dreißig Tagen deutlich aufgeholt hat oder vorbeizog.
  // Aufgeholt heißt mindestens RENNEN_AUFHOLEN des alten Abstands und
  // RENNEN_MIN_ZAHL in der Einheit: an den echten Partien wuchs ein Abstand
  // um drei bis zehn Siege im Monat, und eine Partie weniger ist kein Rennen.
  // Vorbeigezogen heißt: der Zweite von heute führte vor dreißig Tagen.
  // Beide Stände brauchen RENNEN_BASIS in der Einheit — in den ersten
  // Wochen der Liga zog jeder an jedem vorbei.
  const RENNEN_AUFHOLEN = .3, RENNEN_MIN_ZAHL = {siege:4, partien:8, tore:40}, RENNEN_BASIS = {siege:50, partien:100, tore:800};
  T.push({ key:'laufbahn_rennen', make: rng => {
    const ab30 = jetzt - 30 * TAG;
    const zaehle = bisMs => { const o = {};
      lage().bis.forEach(m => { if(mts(m) > bisMs) return; const aW = m.winner === 'A';
        [[m.a1, aW, m.score_a], [m.a2, aW, m.score_a], [m.b1, !aW, m.score_b], [m.b2, !aW, m.score_b]].forEach(([id, w, gf]) => {
          if(!id || !aktiv(id)) return; const x = o[id] || (o[id] = {siege:0, partien:0, tore:0});
          x.partien++; if(w) x.siege++; x.tore += gf || 0; }); });
      return o; };
    const A = zaehle(jetzt), B = zaehle(ab30);
    const kand = [];
    ['siege', 'partien', 'tore'].forEach(art => {
      const r = Object.keys(A).sort((a, b) => A[b][art] - A[a][art] || nameOf(a).localeCompare(nameOf(b), 'de'));
      if(r.length < 3) return;
      const [eins, zwei] = r, alt = id => (B[id] || {})[art] || 0;
      if(alt(zwei) < RENNEN_BASIS[art]) return;
      const jetztAb = A[eins][art] - A[zwei][art], vorAb = alt(eins) - alt(zwei);
      // Gleichstand ist kein Überholen: „Jetzt steht es 265 zu 265".
      if(vorAb < 0 && jetztAb > 0)
        kand.push({art, an:'vorbei', p:eins, q:zwei, jetztAb, vorAb:-vorAb, w:3});
      else if(vorAb > jetztAb && vorAb - jetztAb >= RENNEN_MIN_ZAHL[art] && (vorAb - jetztAb) / Math.max(1, vorAb) >= RENNEN_AUFHOLEN)
        kand.push({art, an:'auf', p:zwei, q:eins, jetztAb, vorAb, w:2});
    });
    const da = kand.filter(x => dabei(x.p)).sort((a, b) => b.w - a.w);
    if(!da.length) return null;
    const c = ziehe(da, rng), n = nameOf(c.p), o = nameOf(c.q);
    const wortE = {siege:['Siegen', 'Siege', 'Sieg'], partien:['Partien', 'Partien', 'Partie'], tore:['Toren', 'Tore', 'Tor']}[c.art];
    const title = c.an === 'vorbei' ? `${n} überholt ${o} bei den ${wortE[0]} der Laufbahn`
      : `${n} liegt bei den ${wortE[0]} der Laufbahn nur noch ${tausender(String(c.jetztAb))} hinter ${o}`;
    const desc = `Es zählt die ganze Laufbahn. Verglichen wird mit dem Stand vom ${datumFmt(new Date(ab30), 'tm')}`;
    const fuehrt = c.an === 'vorbei' ? c.p : c.q, folgt = c.an === 'vorbei' ? c.q : c.p;
    return { cat:'personal', ic:'trendUp', prio:5, title, desc, anlass:zuletzt(c.p), vv:tausender(String(A[c.p][c.art])), vl:wortE[1],
      dataRef:{ ambientPid:c.p, bild:{f:'strecke', art:c.art, an:c.an,
        z:[[fuehrt, A[fuehrt][c.art], (B[fuehrt] || {})[c.art] || 0], [folgt, A[folgt][c.art], (B[folgt] || {})[c.art] || 0]], hl:c.p} } };
  }});

  // ── 12. Die Meistertitel der Liga ─────────────────────────────────────
  // Meister ist, wer einen abgeschlossenen Monat auf Platz 1 der Elo
  // beendet (`seasonChampion`). Ab TITEL_MIN_SAISONS abgeschlossenen Monaten
  // ist das eine Reihe; ging jeder Titel an einen anderen, sagt die Karte
  // das, ohne Person.
  // Die Verteilung der Titel ändert sich nur am Monatsende: sie steht in den
  // TITEL_FRISCH_TAGE nach dem Schluss eines Monats [§C33]. „Leon holte vier
  // der fünf Meistertitel" stand am 20.10., drei Wochen nach dem Titel.
  const TITEL_MIN_SAISONS = 3, TITEL_FRISCH_TAGE = 14;
  T.push({ key:'titel_sterne', make: () => {
    let zu = [];
    try { zu = (allPastSeasons() || []).filter(sid => seasonEnd(sid).getTime() < jetzt).sort(); } catch(e){ zu = []; }
    const meister = zu.map(sid => [sid, seasonChampion(sid)]).filter(x => x[1] && pm[x[1]]);
    if(meister.length < TITEL_MIN_SAISONS) return null;
    const schluss = seasonEnd(meister[meister.length - 1][0]).getTime();
    if(jetzt - schluss > TITEL_FRISCH_TAGE * TAG) return null;
    const n = {};
    meister.forEach(([, pid]) => { n[pid] = (n[pid] || 0) + 1; });
    const r = Object.keys(n).filter(aktiv).sort((a, b) => n[b] - n[a] || nameOf(a).localeCompare(nameOf(b), 'de'));
    if(!r.length) return null;
    const N = meister.length;
    const alleVerschieden = Object.keys(n).length === N;
    const eins = r[0], k = n[eins];
    if(!alleVerschieden && k < 2) return null;
    // Je Monat der Meister mit seiner Elo zum Monatsende und der Zweite:
    // der Abstand sagt, wie knapp der Titel war.
    const monate = meister.slice(-6).map(([sid, pid]) => { const t = tabelle(sid, seasonEnd(sid).getTime());
      return [sid, pid, (t[0] || {}).elo || 0, t[1] ? t[1].id : null, t[1] ? t[1].elo : null]; });
    const title = alleVerschieden ? `Jeder der ${wort(N)} Monate hatte einen anderen Meister`
      : k === N ? `${nameOf(eins)} holte alle ${wort(N)} Meistertitel der Liga`
      : `${nameOf(eins)} holte ${wort(k)} der ${wort(N)} Meistertitel der Liga`;
    const desc = `Meister wird, wer am Ende eines Monats die höchste Elo hat. `
      + `Der Vorsprung ist der Abstand zum Zweiten am letzten Tag.`;
    return { cat:'history', ic:'trophy', prio:4, title, desc:desc.trim(), anlass:schluss, vv:String(alleVerschieden ? N : k), vl:'Meistertitel',
      // Gezeigt sind die letzten sechs Monate; was davor liegt, fasst `alt`
      // zusammen (Monate davor, davon Titel des Genannten). Nach vierzig
      // Monaten nannte der Titel „fünf der vierzig“, und das Bild zeigte
      // sechs Monate ohne ein Wort über die übrigen vierunddreißig.
      // Der Stand ist, wer die meisten Titel hält: hält ihn noch derselbe,
      // kommt die Karte nicht wieder, auch nicht mit einem Titel mehr.
      dataRef:{ ambientPids:alleVerschieden ? [] : [eins], stand:'titel#' + (alleVerschieden ? 'alle' : eins), bild:{f:'meister', hl:alleVerschieden ? null : eins, m:monate,
        alt:N > monate.length ? [N - monate.length, alleVerschieden ? 0 : meister.slice(0, -monate.length).filter(x => x[1] === eins).length] : null} } };
  }});

  // ── 13. Die Leiter der Liga: das Prestige der Spitze ────────────────
  // Das Prestige ist die Insignium-Leiter [§C34]: die ersten fünf stehen
  // auf ihr an der Stelle ihrer Punkte, jede Stufe mit ihrem Zeichen.
  // Erzählt wird ein Wechsel auf den ersten drei Plätzen in vierzehn Tagen
  // oder ein Abstand zweier Nachbarn darauf von höchstens PRESTIGE_ENG der
  // Punkte des Vorderen. Gerechnet mit dem Zeitschnitt der Ziehung
  // (`prestigeTabelle`), wie jede Story [§11.0e].
  const PRESTIGE_ENG = .03, PRESTIGE_MIN = 300;
  T.push({ key:'prestige_leiter', make: rng => {
    let A = null, B = null;
    const abP = vergleichAb('prestige_leiter');
    if(abP == null) return null;
    try { A = prestigeTabelle(jetzt); B = prestigeTabelle(abP); } catch(e){ return null; }
    const liste = P => (P.rang || []).filter(aktiv).map(id => ({id, p:Math.round(P.byPid[id].punkte)})).filter(x => x.p > 0);
    const l = liste(A), v = liste(B);
    if(l.length < 4) return null;
    // Unter PRESTIGE_MIN Punkten ist ein Platz eine Frage der ersten
    // Auszeichnungen: am fünften Tag der Liga stand Maxi mit 29 auf Platz 2.
    const kand = podestLage(l, v, x => x.p, x => x.p * PRESTIGE_ENG).filter(c => l[c.platz - 1].p >= PRESTIGE_MIN && podestDabei(c));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), n = nameOf(c.id), x = l[c.platz - 1], y = v.find(z => z.id === c.id);
    const title = c.art === 'spitze' ? (c.ueber ? `${n} überholt ${nameOf(c.ueber)} im Prestige` : `${n} führt im Prestige`)
      : c.art === 'podest' ? `${n} steht im Prestige neu auf Platz ${c.platz}`
      : `${nameOf(c.vor)} liegt im Prestige ${c.d} Punkte vor ${n}`;
    const desc = `Prestige gibt es für Auszeichnungen, Monatschroniken und Rekorde. `
      // Der Tag des Vergleichs steht im Blatt über dem, was seitdem dazukam.
      + `Dabei ist, wer mindestens ${PRESTIGE_MIN} Prestige hat.`;
    const pids = c.art === 'eng' ? [c.vor, c.id] : [c.id];
    const stufen = INSIGNIEN.map(s => [s.key, s.min, s.name]);
    return { cat:'personal', ic:'peak', prio:5, title, desc, anlass:zuletzt(c.id), vv:tausender(String(x.p)), vl:'Prestige',
      // `pl`: was der Genannte in den vierzehn Tagen holte, `zt` dieselbe Zeit
      // als Zeitleiste im Blatt; der Stand davor ist der eine ms vor ihr.
      // Unter zwanzig Punkten stünde dort nur „3 kleine Auszeichnungen“.
      dataRef:{ ambientPids:pids, prestige:true, bild:{f:'insleiter', hl:pids, st:stufen, seit:datumFmt(new Date(abP), 'tm'), pl:y && y.p > 0 ? [c.id, x.p - y.p] : null, zt:y && Math.abs(x.p - y.p) >= 20 ? [c.id, abP + 1, jetzt] : null,
        z:l.slice(0, 5).map(z => { let q = null; try { q = prestigeOf(z.id, jetzt); } catch(e){}
          return [z.id, z.p, q ? q.insignie.key : null]; })} } };
  }});

  // ── 14. Die Auszeichnungen des Monats ─────────────────────────────────
  // Wer im laufenden Monat die meisten Auszeichnungen holte, gezählt wie
  // im Rückblick und in der Ehrung: als Unterschied zweier Stände des
  // Prestiges an den Grenzen des Zeitraums (`rcpLaufbahnDaten`) [§C27].
  // Verglichen mit dem ganzen Vormonat desselben Spielers — eine Zahl ohne
  // Maßstab ist ein Einzeleintrag. Ab dem 8., ab AUSZ_MIN Auszeichnungen:
  // an den echten Partien holte der Beste eines Monats 15 bis 40.
  // Ab AUSZ_MIN_TAGE Spieltagen im Monat: die Liga begann am 22. Mai, und
  // in ihrer ersten Woche stand diese Karte viermal, weil sonst noch keine
  // Frage Daten hatte — „holt im Mai die meisten Auszeichnungen" nach zwei
  // Spieltagen.
  // Wer im Monat vorn liegt, ist ein Stand; erzählt wird er, wenn er in
  // sieben Tagen neu ist (der Platz war vor einer Woche ein anderer) oder
  // knapp (höchstens AUSZ_ENG Auszeichnungen zum Nachbarn) [§C33]. Gemeint
  // ist nur, wer vorn steht: gezogen wurde aus den ersten drei, und „Henry
  // holt im Dezember die zweitmeisten Auszeichnungen" stand über einem Bild,
  // in dem jemand anderes mit 35 zu 24 führte.
  const AUSZ_MIN = 8, AUSZ_MIN_TAGE = 5, AUSZ_ENG = 2;
  T.push({ key:'auszeichnung_monat', make: rng => {
    if(!sidJetzt || tagImMonat < 8) return null;
    if(new Set(lage().bis.filter(m => (seasonOf(m.created_at) || {}).id === sidJetzt).map(m => tagKey(m.created_at))).size < AUSZ_MIN_TAGE) return null;
    const von = seasonStart(sidJetzt).getTime() + 1;
    let D = [], V = [];
    try { D = rcpLaufbahnDaten(von, jetzt); } catch(e){ return null; }
    const vs = sidVor(sidJetzt);
    try { const g = rcpMonatGrenzen(vs); V = rcpLaufbahnDaten(g.von, g.bis); } catch(e){ V = []; }
    const zahl = x => (x.posten || []).reduce((n, q) => n + (q.mal || 0), 0);
    const r = D.filter(x => aktiv(x.pid)).map(x => ({id:x.pid, n:zahl(x), posten:x.posten || []}))
      .filter(x => x.n > 0).sort((a, b) => b.n - a.n || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    let D7 = [];
    try { D7 = jetzt - 7 * TAG > von ? rcpLaufbahnDaten(von, jetzt - 7 * TAG) : []; } catch(e){ D7 = []; }
    const r7 = D7.filter(x => aktiv(x.pid)).map(x => ({id:x.pid, n:zahl(x)})).filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    const rang = (l, id) => { const x = l.find(y => y.id === id); return x ? l.filter(y => y.n > x.n).length + 1 : 0; };
    const bewegt = x => { const i = r.indexOf(x), nb = [r[i - 1], r[i + 1]].filter(Boolean);
      const vor = rang(r7, x.id);
      return !vor || vor > rang(r, x.id) || nb.some(y => Math.abs(y.n - x.n) <= AUSZ_ENG); };
    const q = r.filter(x => x.n >= AUSZ_MIN && x.n === r[0].n && dabei(x.id) && bewegt(x));
    if(!q.length || r.length < VERGLEICH_ANDERE + 1) return null;
    const c = ziehe(q, rng), n = nameOf(c.id), mon = monatVon(sidJetzt);
    const vor = V.find(x => x.pid === c.id), vorN = vor ? zahl(vor) : 0;
    const gleich = r.filter(x => x !== c && x.n === c.n).map(x => nameOf(x.id));
    // Der Titel nennt den Rang, nicht die Zahl: „holt schon 84
    // Auszeichnungen" stand über einer Bahn, an der dieselbe 84 stand.
    const title = gleich.length ? `${n} holt im ${mon} so viele Auszeichnungen wie ${_namenListe(gleich)}`
      : `${n} holt im ${mon} die meisten Auszeichnungen`;
    // Einen Vormonat ohne eine Partie der Liga gibt es nicht: „Im April
    // holte Maxi keine" stand im ersten Monat.
    const vorGespielt = lage().bis.some(m => (seasonOf(m.created_at) || {}).id === vs);
    const desc = `Es zählt jede Auszeichnung seit Beginn des ${mon}. `
      + `Dabei ist, wer mindestens ${AUSZ_MIN} geholt hat. `
      + (vorN ? `Im ganzen ${monatVon(vs)} holte ${n} ${vorN}.` : vorGespielt ? `Im ${monatVon(vs)} holte ${n} keine.` : '');
    // Je Zeile die Felder ihrer Klassen: legendär, selten, gewöhnlich.
    const klassen = x => ['legendary', 'rare', 'common'].map(k => x.posten.filter(p => p.klasse === k).reduce((s, p) => s + p.mal, 0));
    const zeilen = r.slice(0, 3).concat(r.indexOf(c) > 2 ? [c] : []).slice(-3);
    return { cat:'personal', ic:'medal', prio:5, title, desc:desc.trim(), anlass:zuletzt(c.id), vv:String(c.n), vl:'im ' + mon,
      dataRef:{ ambientPid:c.id, bild:{f:'stapel', sid:sidJetzt, hl:c.id, vor:vorN, vm:monatVon(vs),
        z:zeilen.map(x => [x.id, x.n].concat(klassen(x)))} } };
  }});

  // ── 15. Eine laufende Serie und wie weit es zur Bestmarke ist ────────
  // Wer gerade SERIE_MIN Partien in Folge gewonnen hat, gegen die eigene
  // beste Serie und die längste der Liga (der Rekord „Der Unaufhaltsame").
  // Eine Serie ist erst ab fünf eine Nachricht: an den echten Partien hatte
  // fast jeder schon einmal vier in Folge. Und sie läuft nur, solange jemand
  // spielt: ungerissen bleibt sie auch bei dem, der seit sechs Wochen fehlt.
  const SERIE_MIN = 5;
  T.push({ key:'form_serie', make: rng => {
    const ids = activePids.filter(id => { const z = vl(id); return z && z.serie >= SERIE_MIN && dabei(id); });
    if(!ids.length) return null;
    const r = besteNach(ids, id => vl(id).serie);
    const c = ziehe(r, rng), z = vl(c.id), n = nameOf(c.id);
    // Die längste Serie der anderen: wer den Rekord selbst hält, steht
    // sonst neben seiner eigenen Zahl.
    // Die Liga ist ein Maßstab erst ab VERGLEICH_ANDERE anderen mit einer
    // Serie. Ohne Vergleich steht die Serie nicht: „gewinnt seit 6 Partien"
    // meldete die Karte der Partie schon selbst, an ihrer Marke [§C33].
    const andere = Object.keys(verlauf().je).filter(id => id !== c.id && aktiv(id) && verlauf().je[id].best > 0);
    const liga = andere.length >= VERGLEICH_ANDERE ? Math.max(0, ...andere.map(id => verlauf().je[id].best)) : Infinity;
    const eigen = z.best, ab = datumFmt(new Date(z.seit), 'tm');
    const title = z.serie > liga ? `${n} gewinnt ${z.serie} Partien in Folge, länger als jede Serie der Liga`
      : z.serie === liga ? `${n} stellt mit ${z.serie} Siegen in Folge die längste Serie der Liga ein`
      : z.serie >= eigen ? `${n} gewinnt ${z.serie} Partien in Folge, so viele wie nie zuvor`
      : null;
    if(!title) return null;
    const desc = `Es zählen Siege in Folge, mit jedem Partner. `
      + `Zum Vergleich stehen die eigene beste Serie und die längste eines anderen Spielers.`;
    return { cat:'personal', ic:'flame', prio:5, title, desc, anlass:zuletzt(c.id), vv:String(z.serie), vl:'Siege in Folge',
      dataRef:{ ambientPid:c.id, bild:{f:'serie', p:c.id, n:z.serie, best:eigen, liga:isFinite(liga) ? liga : null, seit:ab} } };
  }});

  // ── 16. So hoch wie nie: die Elo des Monats gegen den eigenen Gipfel ──
  // Die Elo beginnt jeden Monat bei null [§3.5a]; der höchste Stand, den
  // jemand je in einem Monat hatte, ist der eigene Gipfel. Erzählt wird,
  // wer ihn in den vierzehn Tagen erreicht hat, ab GIPFEL_MIN_PARTIEN im
  // Monat und GIPFEL_MIN_ELO: ein Gipfel bei 60 Elo ist keiner. Wer nur
  // davor steht, ist keine Karte mehr: „fehlen 14 Elo zum eigenen
  // Höchststand" stand im Feed, und eine Partie später feierte die Karte
  // der Partie den Höchststand (`elo_hoch`).
  const GIPFEL_MIN_PARTIEN = 10, GIPFEL_MIN_ELO = 150;
  T.push({ key:'form_gipfel', make: rng => {
    if(!sidJetzt) return null;
    const kand = [];
    activePids.forEach(id => {
      const z = vl(id), s = z && z.sid[sidJetzt];
      if(!s || s.g < GIPFEL_MIN_PARTIEN || z.peak == null || z.peak < GIPFEL_MIN_ELO) return;
      const elo = cfg.start_elo + s.e, frisch = z.peakSid === sidJetzt && z.peakT >= ab14;
      if(frisch) kand.push({id, elo:Math.round(elo), peak:Math.round(z.peak), frisch, sid:z.peakSid});
    });
    if(!kand.length) return null;
    kand.sort((a, b) => (b.frisch - a.frisch) || b.peak - a.peak);
    const c = ziehe(kand, rng), n = nameOf(c.id), mon = monatVon(sidJetzt);
    // Der Verlauf des Monats Partie für Partie: am Ende eines Spieltags
    // fehlte der Gipfel, wenn er mitten am Tag lag.
    const tage = [];
    let sum = cfg.start_elo;
    const v = [cfg.start_elo];
    lage().bis.filter(m => (seasonOf(m.created_at) || {}).id === sidJetzt && [m.a1, m.a2, m.b1, m.b2].includes(c.id))
      .forEach(m => { sum += Number((m.deltas || {})[c.id]) || 0; v.push(Math.round(sum)); tage.push(tagKey(m.created_at)); });
    // Der höchste Stand vor diesem Monat, für den Satz und als Linie im
    // Bild: so hoch stand die Elo in keinem Monat davor.
    let vorher = null;
    { const s2 = {};
      lage().bis.forEach(m => { const sid = (seasonOf(m.created_at) || {}).id; if(sid === sidJetzt || ![m.a1, m.a2, m.b1, m.b2].includes(c.id)) return;
        s2[sid] = (s2[sid] || cfg.start_elo) + (Number((m.deltas || {})[c.id]) || 0);
        if(vorher == null || s2[sid] > vorher.e) vorher = {e:Math.round(s2[sid]), sid}; }); }
    // Ein Gipfel aus dem ersten Monat hat kein Davor: „so hoch wie nie"
    // stünde über jedem, der erst seit diesem Monat spielt.
    if(!vorher) return null;
    const neu = true;
    const title = c.elo >= c.peak ? `${n} steht mit ${c.elo} Elo so hoch wie nie` : `${n} erreichte im ${mon} den eigenen Höchststand`;
    const desc = `Verglichen wird mit dem höchsten Stand aus allen Monaten davor. `
      + `Dabei ist, wer im Monat mindestens ${GIPFEL_MIN_PARTIEN} Partien gespielt und ${GIPFEL_MIN_ELO} Elo erreicht hat.`;
    const tg = tage;
    // Der höchste Stand jedes Monats als Berg, der laufende zuletzt: so hoch
    // wie in keinem Monat zuvor heißt, sein Berg ist der höchste [30c `berge`].
    // Nur die sechs Kalendermonate bis jetzt: die letzten sechs gespielten
    // reichten bei einer Pause über ein Jahr zurück, und unter den Bergen
    // stand zweimal „MAI".
    let ab6 = sidJetzt; for(let k = 0; k < 5; k++) ab6 = sidVor(ab6);
    const zs = vl(c.id).sid, berge = Object.keys(zs).filter(sid => sid && sid !== 'undefined' && sid <= sidJetzt && sid >= ab6).sort().map(sid => {
      let e = cfg.start_elo, hoch = cfg.start_elo;
      lage().bis.forEach(m => { if((seasonOf(m.created_at) || {}).id !== sid || ![m.a1, m.a2, m.b1, m.b2].includes(c.id)) return;
        e += Number((m.deltas || {})[c.id]) || 0; if(e > hoch) hoch = e; });
      return [monatVon(sid).slice(0, 3), Math.round(hoch)]; });
    return { cat:'personal', ic:'peak', prio:5, title, desc:desc.trim(), anlass:zuletzt(c.id), vv:String(c.elo), vl:'Elo im ' + mon,
      dataRef:{ ambientPid:c.id, bild:{f:'berge', p:c.id, mp:berge, jetzt:c.elo, v, peak:neu ? (vorher ? vorher.e : null) : c.peak, neu:neu ? 1 : 0,
        x:tg.length ? [datumFmt(new Date(tg[0] + 'T12:00:00'), 'tm'), datumFmt(new Date(tg[tg.length - 1] + 'T12:00:00'), 'tm')] : [], mon} } };
  }});

  // ── 17. Der Monat gegen den Monat davor ───────────────────────────────
  // Wer jetzt auf dem Podest des Monats steht und den Monat davor weit
  // hinten beendete — der Sprung zwischen zwei Saisons. Ein Platz ist nur
  // auf dem Podest ein Fun Fact [§C33], also nur nach oben: wer vom Podest
  // des Vormonats fällt, zeigt schon der Rückblick (`saison_rueckblick`). Die Plätze der
  // letzten Monate stehen im Bild als Reihe, wie im Positionsverlauf.
  // Ab VERGLEICH_MIN_PARTIEN Partien in beiden Monaten und VERGLEICH_SPRUNG
  // Plätzen Sprung, ab dem 8. des Monats.
  const VERGLEICH_MIN_PARTIEN = 10, VERGLEICH_SPRUNG = 3;
  T.push({ key:'saison_vergleich', make: rng => {
    if(!sidJetzt || tagImMonat < 8) return null;
    const vs = sidVor(sidJetzt);
    const l = tabelle(sidJetzt, jetzt), v = tabelle(vs, seasonEnd(vs).getTime());
    if(l.length < 5 || v.length < 5) return null;
    // Der Sprung ist eine Nachricht, solange er neu ist: vor sieben Tagen
    // stand der Spieler im Monat noch nicht so weit vorn [§C33]. Sonst stand
    // derselbe Sprung bis zum Monatsende jeden Tag zur Wahl.
    const l7 = tabelle(sidJetzt, jetzt - 7 * TAG);
    const kand = l.slice(0, 3).map((x, i) => ({x, i, y:v.find(z => z.id === x.id)}))
      .filter(c => aktiv(c.x.id) && dabei(c.x.id) && c.y && c.x.g >= VERGLEICH_MIN_PARTIEN && c.y.g >= VERGLEICH_MIN_PARTIEN
        && platzIn(v, c.x.id) - (c.i + 1) >= VERGLEICH_SPRUNG
        && !(platzIn(l7, c.x.id) > 0 && platzIn(l7, c.x.id) <= c.i + 1));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), n = nameOf(c.x.id), pv = platzIn(v, c.x.id), mon = monatVon(sidJetzt);
    // Die Plätze der letzten sechs Monate, der laufende zuletzt.
    const sids = [];
    for(let s = sidJetzt, k = 0; k < 6; k++, s = sidVor(s)) sids.unshift(s);
    const reihe = sids.map(s => { const t = s === sidJetzt ? l : tabelle(s, seasonEnd(s).getTime());
      const p = platzIn(t, c.x.id); return [s, p, t.length]; }).filter(x => x[1] > 0);
    const qj = pct(c.x.w / c.x.g), qv = pct(c.y.w / c.y.g);
    return { cat:'season', ic:'steigerung', prio:5, anlass:zuletzt(c.x.id),
      title:`${n} springt von Platz ${pv} im ${monatVon(vs)} auf Platz ${c.i + 1}`,
      desc:`Der Platz im ${mon} im Vergleich mit dem Endstand des ${monatVon(vs)}. `
        + `Dabei ist, wer in beiden Monaten mindestens ${VERGLEICH_MIN_PARTIEN} Partien gespielt hat.`,
      vv:'Platz ' + (c.i + 1), vl:'im ' + mon,
      // `q`: die Siegquote beider Monate und die Elo von jetzt, Zeilen im Blatt.
      dataRef:{ ambientPid:c.x.id, bild:{f:'saisons', p:c.x.id, mo:reihe.map(x => [monatVon(x[0]).slice(0, 3), x[1], x[2]]),
        q:[[monatVon(vs), qv, c.y.g], [mon, qj, c.x.g]], elo:c.x.elo} } };
  }});

  // ── 19. Der Monat davor und wo sein Podest jetzt steht ───────────────
  // Der Rückblick auf den letzten Monat steht am Ersten im Feed. Ein paar
  // Tage später fragt man, was aus seinem Podest geworden ist: jeder der
  // drei mit dem Platz von jetzt. Vom 3. bis zum 12., ab drei Spieltagen
  // im neuen Monat; der Knopf öffnet den Saison-Rückblick [§C31].
  const RUECKBLICK_MIN_TAGE = 3;
  T.push({ key:'saison_rueckblick', make: () => {
    if(!sidJetzt || tagImMonat < 3 || tagImMonat > 12) return null;
    const vs = sidVor(sidJetzt);
    if(!(seasons || []).some(s => s.id === vs)) return null;
    const tage = new Set(lage().bis.filter(m => (seasonOf(m.created_at) || {}).id === sidJetzt).map(m => tagKey(m.created_at)));
    if(tage.size < RUECKBLICK_MIN_TAGE) return null;
    const alt = tabelle(vs, seasonEnd(vs).getTime()).slice(0, 3), l = tabelle(sidJetzt, jetzt);
    if(alt.length < 3) return null;
    const jetztP = alt.map(x => platzIn(l, x.id));
    const oben = alt.filter((x, i) => jetztP[i] >= 1 && jetztP[i] <= 3);
    const mv = monatVon(vs), mon = monatVon(sidJetzt), mei = alt[0].id;
    let team = null; try { team = seasonTeamOf(vs); } catch(e){ team = null; }
    const meisterVorn = jetztP[0] === 1;
    const title = meisterVorn ? `${nameOf(mei)}, Meister des ${mv}, führt auch den ${mon} an`
      : !oben.length ? `Das Podest des ${mv} steht im ${mon} nicht mehr vorn`
      : oben.length === 3 ? `Das Podest des ${mv} steht auch im ${mon} vorn`
      : `Vom Podest des ${mv} ${oben.length === 1 ? 'ist' : 'sind'} im ${mon} nur ${_namenListe(oben.map(x => nameOf(x.id)))} vorn`;
    const team2 = team && pm[team[0]] && pm[team[1]] ? `${nameOf(team[0])} und ${nameOf(team[1])}` : '';
    const desc = `Das Podest zeigt den Endstand des ${mv}. Im ${mon} beginnt die Elo wieder von vorn. `
      + (team2 ? `Team der Saison wurden ${team2}. ` : '') + (meisterVorn ? '' : `Im ${mon} führt ${nameOf(l[0].id)}.`);
    // Der große Wert wechselt mit dem Titel: der Platz des Meisters von
    // jetzt. Die Elo des Vormonats stand über allen Titeln gleich, die Zahl
    // der Podestplätze über zweien.
    // Der Monat als Kalender: an jedem Spieltag, wer die Tabelle am Abend
    // anführte. So sieht man, ob das Podest des Vormonats den neuen Monat
    // trägt, ohne dass ein zweites Podest unter dem der Ewigen Tafel steht.
    const [kj, km] = String(sidJetzt).split('-').map(Number), erster = new Date(kj, km - 1, 1);
    const kal = [];
    for(let d = 1; d <= tagImMonat; d++){
      const tag = new Date(erster.getFullYear(), erster.getMonth(), d), k = tagKey(tag);
      if(!tage.has(k)){ kal.push([d, null]); continue; }
      const t = tabelle(sidJetzt, Math.min(jetzt, new Date(tag.getFullYear(), tag.getMonth(), d, 23, 59, 59).getTime()));
      kal.push([d, t[0] ? t[0].id : null]);
    }
    return { cat:'season', ic:'calendar', prio:4, title, desc:desc.trim(), anlass:seasonEnd(vs).getTime(),
      vv:jetztP[0] ? 'Platz ' + jetztP[0] : String(alt[0].elo),
      vl:jetztP[0] ? 'Meister im ' + mon : 'Elo im ' + mv,
      dataRef:{ ambientPids:alt.map(x => x.id).filter(aktiv), seasonRecap:vs, bild:{f:'kalender', sid:vs, mon,
        kal, wd:(erster.getDay() + 6) % 7,
        pd:alt.map((x, i) => ({p:x.id, t:x.elo + ' Elo', j:jetztP[i], g:x.g})), team:team || null} } };
  }});

  // ── 20. Die Positions-Rangliste: wer auf einer Position vorn steht ───
  // Der Wert der Positions-Rangliste (`posWert` [§5.2]) über die Partien
  // bis zur Ziehung — die Frage, wer auf einer Position der Beste der Liga
  // ist, nicht die des Positionsprofils [§C44]. Erzählt wird ein Wechsel
  // auf dem Podest einer Position in vierzehn Tagen oder ein Abstand zweier
  // Nachbarn von höchstens POSITION_ENG Punkten im Wert.
  // Wer genannt wird, hat POSITION_MIN Partien dort, so viele wie ein
  // Liga-Rekord auf der Position verlangt: am fünften Tag stand Julian mit
  // sechs Sturmpartien auf Platz 2.
  const POSITION_ENG = 2, POSITION_MIN = 25;
  T.push({ key:'positionen_spitze', make: rng => {
    const liste = bisMs => {
      const ms = lage().bis.filter(m => mts(m) <= bisMs), o = {};
      ms.forEach(m => { const aW = m.winner === 'A';
        [[m.a1, m.a1_pos, aW, m.score_a, m.score_b], [m.a2, m.a2_pos, aW, m.score_a, m.score_b],
         [m.b1, m.b1_pos, !aW, m.score_b, m.score_a], [m.b2, m.b2_pos, !aW, m.score_b, m.score_a]].forEach(([id, pos, w, gf, ga]) => {
          if(!id || !aktiv(id)) return; const s = o[id] || (o[id] = {atkG:0, atkW:0, defG:0, defW:0, atkGoals:0, defConceded:0});
          if(pos === 'atk'){ s.atkG++; if(w) s.atkW++; s.atkGoals += gf || 0; } else { s.defG++; if(w) s.defW++; s.defConceded += ga || 0; } }); });
      const je = {atk:[], def:[]};
      Object.keys(o).forEach(id => { let perf = {}; try { perf = posPerfFrom(id, ms); } catch(e){ perf = {}; }
        ['atk', 'def'].forEach(pos => { const s = o[id], g = pos === 'atk' ? s.atkG : s.defG, w = pos === 'atk' ? s.atkW : s.defW;
          if(!g) return; const ga = (pos === 'atk' ? s.atkGoals : s.defConceded) / g;
          const pa = pos === 'atk' ? perf.aPerfAvg : perf.dPerfAvg;
          je[pos].push({id, g, w, wert:Math.round(posWert(pos, g, w, ga, pa) * 100), pa:pa || 0}); }); });
      ['atk', 'def'].forEach(pos => je[pos].sort((a, b) => b.wert - a.wert || b.pa - a.pa || b.w / b.g - a.w / a.g));
      return je;
    };
    const abS = vergleichAb('positionen_spitze');
    if(abS == null) return null;
    const A = liste(jetzt), B = liste(abS);
    const kand = [];
    ['atk', 'def'].forEach(pos => { if(A[pos].length < 4) return;
      podestLage(A[pos], B[pos], x => x.wert, () => POSITION_ENG)
        .filter(c => podestDabei(c) && A[pos][c.platz - 1].g >= POSITION_MIN && (c.art !== 'eng' || A[pos][c.platz - 2].g >= POSITION_MIN))
        .forEach(c => kand.push(Object.assign(c, {pos}))); });
    if(!kand.length) return null;
    const c = ziehe(kand, rng), n = nameOf(c.id), l = A[c.pos], x = l[c.platz - 1];
    const wo = c.pos === 'atk' ? 'im Sturm' : 'in der Abwehr', Wo = c.pos === 'atk' ? 'Im Sturm' : 'In der Abwehr';
    const title = c.art === 'spitze' ? (c.ueber ? `${n} löst ${nameOf(c.ueber)} als Bester ${wo} ab` : `${n} ist der Beste ${wo}`)
      : c.art === 'podest' ? `${n} steht ${wo} neu auf Platz ${c.platz}`
      : c.d === 0 ? `${Wo} stehen ${nameOf(c.vor)} und ${n} gleichauf`
      : `${nameOf(c.vor)} liegt ${wo} knapp vor ${n}`;
    // Der Wert der Rangliste verbindet drei Dinge; „einen Punkt" war ein
    // Wert, den die Karte nicht erklärt. Das Blatt sagt, woraus er besteht.
    const desc = `In den Wert zählen die Siegquote ${wo}, ${c.pos === 'atk' ? 'die eigenen Tore' : 'die Gegentore'}, die Stärke von Partner und Gegnern `
      + `und wie oft jemand dort spielt. `
      + `Verglichen wird mit dem Stand vom ${datumFmt(new Date(abS), 'tm')}, ab ${POSITION_MIN} Partien auf der Position.`;
    const pids = c.art === 'eng' ? [c.vor, c.id] : [c.id];
    return { cat:'personal', ic:c.pos === 'atk' ? 'bolt' : 'shield', prio:5, title, desc, anlass:zuletzt(c.id), vv:String(x.wert), vl:'Wert ' + wo,
      dataRef:{ ambientPids:pids, bild:{f:'stange', pos:c.pos, hl:pids,
        pd:l.slice(0, 5).map(z => ({p:z.id, t:String(z.wert), v:(B[c.pos].findIndex(q => q.id === z.id) + 1) || 0, g:z.g, w:z.w}))} } };
  }});

  // ── 21. Mit wem jemand noch nie zusammen stand ───────────────────────
  // Das Netz eines Spielers: jeder Partner der aktiven Liga, die Linie so
  // stark wie die gemeinsamen Partien. Erzählt wird, wem nach
  // NETZ_MIN_PARTIEN Partien höchstens NETZ_MAX_FEHLT Partner fehlen — nur
  // solche, die selbst NETZ_MIN_PARTNER Partien haben, sonst fehlt der
  // Neue —, oder wer in vierzehn Tagen den letzten fehlenden fand.
  const NETZ_MIN_PARTIEN = 60, NETZ_MAX_FEHLT = 3, NETZ_MIN_PARTNER = 30;
  T.push({ key:'partner_netz', make: rng => {
    const feld = activePids.filter(id => (von(id) || {}).g >= NETZ_MIN_PARTNER);
    if(feld.length < 6) return null;
    const kand = [];
    feld.forEach(id => {
      const z = vl(id), x = von(id);
      if(!z || x.g < NETZ_MIN_PARTIEN || !dabei(id)) return;
      // Wer fehlt, hat in den vierzehn Tagen selbst gespielt: mit jemandem,
      // der seit Wochen nicht kam, ist das Duo kein Ziel, und „Mit Alex …"
      // stand in vierzig Tagen fünfmal über fünf Spielern.
      const andere = feld.filter(o => o !== id), fehlt = andere.filter(o => !z.partner.has(o) && (von(o) || {}).g14 > 0);
      if(andere.some(o => !z.partner.has(o) && !fehlt.includes(o))) return;
      if(fehlt.length && fehlt.length <= NETZ_MAX_FEHLT) kand.push({id, art:'fehlt', fehlt, n:andere.length});
      // Mit allen heißt mit der ganzen aktiven Liga, nicht nur mit den
      // Stammspielern: „mit allen sechs" stand über einer Liga von zwölf.
      else if(!fehlt.length && activePids.every(o => o === id || z.partner.has(o))){
        const letzter = andere.map(o => [o, z.mitAb.get(o)]).sort((a, b) => b[1] - a[1])[0];
        if(letzter && letzter[1] >= ab14) kand.push({id, art:'voll', letzter:letzter[0], n:andere.length});
      }
    });
    if(!kand.length) return null;
    kand.sort((a, b) => (a.art === 'voll' ? 0 : a.fehlt.length) - (b.art === 'voll' ? 0 : b.fehlt.length));
    const c = ziehe(kand, rng), n = nameOf(c.id), z = vl(c.id);
    const title = c.art === 'voll' ? `${n} spielte jetzt mit jedem der Liga im Duo`
      : `${n} spielte noch nie mit ${_namenListe(c.fehlt.map(nameOf))} im Duo`;
    const desc = c.art === 'voll'
      ? `Es zählen alle Partien seit Beginn der Liga. Zuletzt kam ${nameOf(c.letzter)} dazu.`
      : `Als Partner zählt, wer selbst mindestens ${NETZ_MIN_PARTNER} Partien gespielt hat. `
        + `Wer noch fehlt, hat seit dem ${seit14} gespielt, das Duo ist also möglich.`;
    return { cat:'personal', ic:'users', prio:4, title, desc, anlass:c.art === 'voll' ? z.mitAb.get(c.letzter) : zuletzt(c.id),
      vv:String(c.n - (c.fehlt || []).length), vl:'von ' + c.n + ' Partnern',
      dataRef:{ ambientPid:c.id, bild:{f:'partnernetz', p:c.id, fehlt:c.fehlt || [], neu:c.letzter || null,
        z:feld.filter(o => o !== c.id).map(o => [o, z.partner.get(o) || 0])} } };
  }});

  // ── 22. Die Duo-Rangliste: wer oben steht und wer dazukam ────────────
  // Die Teams-Liste über alle Saisons: Duos ab `DUOS_AB` gemeinsamen
  // Partien, nach Siegquote, dann Torbilanz, dann Partien — dieselbe
  // Ordnung wie dort. Erzählt wird ein Wechsel auf den ersten drei Plätzen
  // in vierzehn Tagen; das Duo, um das es geht, hat DUOLISTE_MIN Partien,
  // sonst steht oben, wer viermal zusammen gewann.
  const DUOLISTE_MIN = 10;
  T.push({ key:'duo_rangliste', make: rng => {
    const liste = bisMs => Object.keys(verlauf().duo).map(k => { const d = verlauf().duo[k];
      const l = d.l.filter(e => e[0] <= bisMs), g = l.length, w = l.filter(e => e[1]).length;
      const gd = l.reduce((s, e) => s + e[2] - e[3], 0); return {id:k, g, w, gd}; })
      .filter(x => x.g >= DUOS_AB && x.id.split('|').every(aktiv))
      .sort((a, b) => b.w / b.g - a.w / a.g || b.gd - a.gd || b.g - a.g);
    const abD = vergleichAb('duo_rangliste');
    if(abD == null) return null;
    const seitD = datumFmt(new Date(abD), 'tm'), l = liste(jetzt), v = liste(abD);
    if(l.length < 5) return null;
    const kand = podestLage(l, v, x => x.w / x.g, () => -1).filter(c => (l[c.platz - 1] || {}).g >= DUOLISTE_MIN && c.id.split('|').every(dabei));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), x = l[c.platz - 1], [a, b] = c.id.split('|');
    const nn = `${nameOf(a)} und ${nameOf(b)}`;
    const title = c.art === 'spitze' ? `${nn} führen die Rangliste der Duos an` : `${nn} stehen bei den Duos neu auf Platz ${c.platz}`;
    const desc = `Vorn steht die beste Siegquote, ab ${DUOS_AB} gemeinsamen Partien. `
      + (c.vorher ? `Am ${seitD} standen die beiden auf Platz ${c.vorher}.` : `Am ${seitD} standen die beiden noch nicht in der Liste.`);
    return { cat:'team', ic:'duo', prio:5, title, desc, anlass:verlauf().duo[c.id].t, vv:pct(x.w / x.g) + '\u00a0%', vl:'Siegquote zusammen',
      dataRef:{ ambientPids:[a, b], pairKind:'team', bild:{f:'duoringe', hl:c.id,
        pd:l.slice(0, 5).map(z => [...z.id.split('|'), z.w, z.g, (v.findIndex(q => q.id === z.id) + 1) || 0])} } };
  }});

  // ── 23. Ein Duo in Serie ──────────────────────────────────────────────
  // Zwei, die zusammen DUOLAUF_MIN Partien in Folge gewonnen haben, mit
  // der eigenen besten Serie als Maßstab. Nur, wenn die letzte gemeinsame
  // Partie in den vierzehn Tagen liegt: eine Serie von vor zwei Monaten,
  // die nie gerissen ist, läuft nicht.
  const DUOLAUF_MIN = 5;
  T.push({ key:'duo_lauf', make: rng => {
    const D = verlauf().duo;
    const ks = Object.keys(D).filter(k => D[k].serie >= DUOLAUF_MIN && D[k].t >= ab14 && k.split('|').every(aktiv))
      .sort((a, b) => D[b].serie - D[a].serie || D[b].g - D[a].g || (a < b ? -1 : 1));
    if(!ks.length) return null;
    const k = ziehe(ks, rng), d = D[k], [a, b] = k.split('|'), nn = `${nameOf(a)} und ${nameOf(b)}`;
    // Der Rekord der Duos erst gegen VERGLEICH_ANDERE andere Duos mit einer
    // Serie; ohne Vergleich steht die Serie nicht: „gewinnen zusammen seit
    // 6 Partien" meldete die Karte der Partie schon selbst [§C33].
    const andere = Object.keys(D).filter(q => q !== k && q.split('|').every(aktiv) && D[q].best > 0);
    const liga = Math.max(d.best, ...andere.map(q => D[q].best));
    if(!(d.serie >= liga && andere.length >= VERGLEICH_ANDERE)) return null;
    const title = `${nn} halten mit ${d.serie} Siegen den Rekord der Duos`;
    const desc = `Es zählen die gemeinsamen Siege in Folge. `
      + `Zum Vergleich stehen die beste Serie der beiden und die längste eines anderen Duos.`;
    return { cat:'team', ic:'duo', prio:5, title, desc, anlass:d.t, vv:String(d.serie), vl:'Siege in Folge',
      dataRef:{ ambientPids:[a, b], pairKind:'team', bild:{f:'kette', a, b, n:d.serie, best:d.best, liga, w:d.w, g:d.g, seit:datumFmt(new Date((d.l[d.l.length - d.serie] || [d.t])[0]), 'tm')} } };
  }});

  // ── Ein neues Duo: zwei, die neuerdings zusammen spielen ───────
  // Dieselbe Frage wie in der Padel-Liga: neu heißt, in den vierzehn Tagen
  // an DUONEU_TAGE Spieltagen und mit DUONEU_MIN Partien zusammen, davor
  // höchstens eine. Kein Spieltag feiert ein neues Duo, also gibt es keinen
  // Anlass, den die Karte vorwegnähme. Das Netz im Bild zeigt die Partner,
  // mit denen jeder der beiden vorher stand: so sieht man, dass die
  // Verbindung neu ist. In den ersten 28 Tagen der Liga ist jedes Duo neu,
  // und „Davor spielten sie nie zusammen" stünde über der zweiten Woche.
  const DUONEU_MIN = 4, DUONEU_TAGE = 2;
  T.push({ key:'duo_neu', make: () => {
    const bis = lage().bis;
    if(!bis.length || !(mts(bis[0]) < jetzt - 28 * TAG)) return null;
    const D = verlauf().duo;
    const o = Object.keys(D).map(k => { const l = D[k].l, neu = l.filter(x => x[0] >= ab14 && x[0] <= jetzt);
        return {k, p:k.split('|'), l, neu, vor:l.filter(x => x[0] < ab14).length, tage:new Set(neu.map(x => tagKey(x[0]))).size}; })
      .filter(y => y.p.every(aktiv) && y.neu.length >= DUONEU_MIN && y.tage >= DUONEU_TAGE && y.vor <= 1)
      .sort((p, q) => q.neu.length - p.neu.length || (p.k < q.k ? -1 : 1))[0];
    if(!o) return null;
    const [a, b] = o.p, nn = `${nameOf(a)} und ${nameOf(b)}`;
    const partner = pid => Object.keys(D).filter(k => k !== o.k && k.split('|').includes(pid))
      .map(k => [k.split('|').find(id => id !== pid), D[k].g]).filter(y => aktiv(y[0]))
      .sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 3);
    const wochen = Array.from({length:10}, (_, i) => o.l.filter(x => x[0] <= jetzt - (9 - i) * 7 * TAG && x[0] > jetzt - (10 - i) * 7 * TAG).length);
    return { cat:'team', ic:'duo', prio:5, title:`${nn} bilden ein neues Duo`,
      desc:`Neu ist ein Duo, das erst in den letzten 14 Tagen an mehreren Spieltagen zusammen gespielt hat. `
        + (o.vor ? 'Davor spielten sie eine einzige Partie zusammen.' : 'Davor spielten sie nie zusammen.'),
      anlass:o.neu[o.neu.length - 1][0], vv:String(o.neu.length), vl:'Partien zusammen',
      dataRef:{ ambientPids:[a, b], pairKind:'team', bild:{f:'duonetz', a, b, v:wochen, n:o.neu.length,
        w:o.neu.filter(x => x[1]).length, pa:partner(a), pb:partner(b)} } };
  }});

  // ── 24. Das Rennen um das Team der Saison ────────────────────────────
  // Team der Saison wird das Duo mit dem höchsten gemeinsamen Elo-Zuwachs
  // des Monats (`_seasonTeamOfBerechnet`). Ab dem 8. steht hier, wer vorn
  // liegt und mit welchem Abstand, ab DUOSAISON_MIN gemeinsamen Partien im
  // Monat: die Regel des Titels verlangt zwei, und ein Duo mit zwei
  // Partien führt am 8. zufällig.
  // Wer vorn liegt, ist ein Stand; erzählt wird das Rennen, wenn die
  // Spitze in sieben Tagen gewechselt hat oder zwei Duos höchstens
  // DUOSAISON_ENG Elo trennen [§C33].
  const DUOSAISON_MIN = 5, DUOSAISON_ENG = 20;
  T.push({ key:'duo_saison', make: rng => {
    if(!sidJetzt || tagImMonat < 8) return null;
    const D = verlauf().duo;
    const ks = Object.keys(D).filter(k => (D[k].sg[sidJetzt] || 0) >= DUOSAISON_MIN && D[k].se[sidJetzt] > 0 && k.split('|').every(sichtbarId))
      .sort((a, b) => D[b].se[sidJetzt] - D[a].se[sidJetzt] || (a < b ? -1 : 1));
    if(ks.length < 3) return null;
    // Der Stand vor sieben Tagen: wer damals vorn lag.
    const ab7 = jetzt - 7 * TAG, imMonat = (k, bis) => D[k].l.filter(e => e[0] <= bis && (seasonOf(new Date(e[0])) || {}).id === sidJetzt);
    const vor7 = ks.slice().sort((a, b) => imMonat(b, ab7).reduce((n, e) => n + e[4], 0) - imMonat(a, ab7).reduce((n, e) => n + e[4], 0) || (a < b ? -1 : 1))[0];
    const se = k => D[k].se[sidJetzt];
    const q = ks.slice(0, 3).filter((k, i) => k.split('|').every(id => aktiv(id) && dabei(id))
      && ((i === 0 && vor7 !== k) || Math.abs(se(k) - se(ks[i === 0 ? 1 : i - 1])) <= DUOSAISON_ENG));
    if(!q.length) return null;
    const k = ziehe(q, rng), i = ks.indexOf(k), d = D[k], [a, b] = k.split('|'), mon = monatVon(sidJetzt);
    const e = Math.round(d.se[sidJetzt]), nn = `${nameOf(a)} und ${nameOf(b)}`;
    const neben = i === 0 ? ks[1] : ks[0], ne = Math.round(D[neben].se[sidJetzt]), [c1, c2] = neben.split('|');
    const title = i === 0 ? `${nn} führen im Rennen um das Team der Saison`
      : `${nn} liegen ${ne - e} Elo hinter ${nameOf(c1)} und ${nameOf(c2)}`;
    const desc = `Team der Saison wird das Duo, das im ${mon} zusammen die meiste Elo holt. `
      + `Dabei sind Duos ab ${DUOSAISON_MIN} gemeinsamen Partien im Monat.`;
    // Je Duo der Verlauf des Monats: die Summe nach jedem Spieltag, an dem
    // es spielte, als Tag des Monats und Elo [30c `teamrennen`].
    const verlaufVon = y => { let sum = 0; const o = new Map();
      imMonat(y, jetzt).forEach(e2 => { sum += e2[4]; o.set(new Date(e2[0]).getDate(), Math.round(sum)); });
      return [...o.entries()]; };
    const drei = ks.slice(0, 3).concat(i > 2 ? [k] : []).slice(-3);
    return { cat:'team', ic:'duo', prio:5, title, desc, anlass:d.t, vv:'+' + e, vl:'Elo zusammen',
      dataRef:{ ambientPids:[a, b], pairKind:'team', bild:{f:'teamrennen', sid:sidJetzt, hl:k, tag:tagImMonat,
        z:drei.map(y => [...y.split('|'), Math.round(D[y].se[sidJetzt]), D[y].sg[sidJetzt], verlaufVon(y)])} } };
  }});

  // ── 25. Ein Duell, das sich gedreht hat ───────────────────────────────
  // Zwei Spieler, die oft gegeneinander standen (RIVALE_MIN Duelle), und
  // was die letzten zehn sagen: wer die Bilanz insgesamt anführt und die
  // letzten zehn trotzdem verlor (`wende`), wer gerade RIVALE_SERIE in
  // Folge gewann (`serie`), oder ein Duell, das nach vielen Begegnungen
  // höchstens um eins auseinanderliegt (`knapp`). Das letzte Duell liegt in
  // den vierzehn Tagen.
  const RIVALE_MIN = 20, RIVALE_SERIE = 5, RIVALE_WENDE = 7;
  T.push({ key:'rivalitaet', make: rng => {
    const D = verlauf().duell, kand = [];
    Object.keys(D).forEach(k => {
      const l = D[k], [a, b] = k.split('|');
      if(l.length < RIVALE_MIN || l[l.length - 1][0] < ab14 || !aktiv(a) || !aktiv(b)) return;
      const wa = l.filter(e => e[1] === a).length, wb = l.length - wa;
      const zehn = l.slice(-10), za = zehn.filter(e => e[1] === a).length;
      let s = 0; const letzt = l[l.length - 1][1];
      for(let i = l.length - 1; i >= 0 && l[i][1] === letzt; i--) s++;
      if(s >= RIVALE_SERIE) kand.push({a, b, wa, wb, art:'serie', sieger:letzt, n:s, w:300 + s, l});
      else if(za >= RIVALE_WENDE && wa < wb) kand.push({a, b, wa, wb, art:'wende', sieger:a, n:za, w:200 + za, l});
      else if(10 - za >= RIVALE_WENDE && wb < wa) kand.push({a, b, wa, wb, art:'wende', sieger:b, n:10 - za, w:200 + 10 - za, l});
      else if(Math.abs(wa - wb) <= 1 && l.length >= RIVALE_MIN + 10) kand.push({a, b, wa, wb, art:'knapp', n:l.length, w:100 + l.length, l});
    });
    if(!kand.length) return null;
    kand.sort((x, y) => y.w - x.w || (x.a < y.a ? -1 : 1));
    const c = ziehe(kand, rng), na = nameOf(c.a), nb = nameOf(c.b);
    const s = c.sieger, o = s === c.a ? c.b : c.a, ns = s ? nameOf(s) : '', no = o ? nameOf(o) : '';
    const title = c.art === 'serie' ? `${ns} gewinnt ${c.n} Duelle in Folge gegen ${no}`
      : c.art === 'wende' ? `${ns} gewinnt ${c.n} der letzten zehn Duelle gegen ${no}`
      : `${na} und ${nb} stehen nach ${c.n} Duellen ${c.wa === c.wb ? 'gleichauf' : 'fast gleichauf'}`;
    const ws = s === c.a ? c.wa : c.wb, wo = s === c.a ? c.wb : c.wa;
    // Die Bilanz steht im Bild; der Satz sagt, was ein Duell ist und was
    // die Zahl im Titel bedeutet.
    const desc = `Ein Duell ist jede Partie, in der die beiden gegeneinander spielen, egal mit welchem Partner. `
      + (c.art === 'knapp' ? `Das letzte ging an ${nameOf(c.l[c.l.length - 1][1])}.`
        : c.art === 'wende' ? (wo > ws ? `Über alle Duelle liegt ${no} trotzdem noch vorn.` : `Über alle Duelle liegt ${ns} vorn.`)
        : `Die Serie läuft noch.`);
    return { cat:'rivalry', ic:'crossedSwords', prio:5, title, desc, anlass:c.l[c.l.length - 1][0], vv:String(c.n), vl:c.art === 'knapp' ? 'Duelle' : 'Siege',
      dataRef:{ ambientPids:[c.a, c.b], pairKind:'duell', bild:{f:'rivale', a:c.a, b:c.b, wa:c.wa, wb:c.wb, art:c.art, h:s === c.b ? 'b' : 'a',
        z:c.l.slice(-12).map(e => e[1] === c.a ? 'a' : 'b').join('')} } };
  }});

  // ── 26. Woher das Prestige kam: die vierzehn Tage nach Quellen ──────
  // Die Leiter (13.) erzählt, wer wo steht; hier zählt, wer gerade sammelt
  // und woher: Auszeichnungen, Monatschroniken, Rekorde. Gerechnet wie die
  // Laufbahn des Rückblicks (`rcpLaufbahnDaten`) und gezeichnet mit ihrer
  // Bahn [§C27]: was dazukam rechts der Null, ein verlorener Rekord links
  // davon. Genannt wird, wer vorn steht, ab QUELLEN_MIN in den vierzehn
  // Tagen: an den echten Partien holte der Beste eines Fensters 120 bis
  // 890, und unter 150 war es ein ruhiges Fenster ohne Geschichte.
  const QUELLEN_MIN = 150;
  const QUELLE_WORT = {auszeichnung:'Auszeichnungen', monat:'Monatschroniken', rekord:'Rekorde'};
  T.push({ key:'prestige_quellen', make: rng => {
    let D = [];
    try { D = rcpLaufbahnDaten(ab14, jetzt); } catch(e){ return null; }
    // Die Teile gerundet und ihre Summe als Zuwachs: Bahn und Zahl daneben
    // gehen so nie um einen Punkt auseinander.
    const r = D.filter(x => aktiv(x.pid)).map(x => { const t = ['auszeichnung', 'monat', 'rekord'].map(k => Math.round(x.teile[k] || 0));
      return {id:x.pid, t, d:t[0] + t[1] + t[2]}; })
      .filter(x => x.d > 0).sort((a, b) => b.d - a.d || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    if(r.length < 3) return null;
    const kand = r.filter(x => x.d === r[0].d && x.d >= QUELLEN_MIN && dabei(x.id));
    if(!kand.length) return null;
    const c = ziehe(kand, rng), n = nameOf(c.id);
    const gleich = r.filter(x => x !== c && x.d === c.d).map(x => nameOf(x.id));
    // Der Titel nennt den Rang, die Bahn die Zahl.
    const title = gleich.length ? `${n} holt in vierzehn Tagen so viel Prestige wie ${_namenListe(gleich)}`
      : `${n} holt in vierzehn Tagen das meiste Prestige`;
    // Welche Quelle trug: ab drei Fünfteln dessen, was dazukam.
    const plus = c.t.map(v => Math.max(0, v)), summe = plus.reduce((a, v) => a + v, 0), k = plus.indexOf(Math.max(...plus));
    const haupt = summe > 0 && plus[k] / summe >= .6 ? ['auszeichnung', 'monat', 'rekord'][k] : null;
    const desc = `Es zählt das Prestige seit dem ${seit14}, und ein verlorener Rekord zieht ab. `
      + `Dabei ist, wer mindestens ${QUELLEN_MIN} geholt hat.`
      + (haupt ? ` Den größten Teil brachten ${QUELLE_WORT[haupt]}.` : '');
    const zeilen = r.slice(0, 3);
    return { cat:'personal', ic:'peak', prio:5, title, desc, anlass:zuletzt(c.id), vv:tausender(String(c.d)), vl:'Prestige',
      dataRef:{ ambientPid:c.id, prestige:true, bild:{f:'quellen', hl:c.id, zt:[c.id, ab14, jetzt, c.d], z:zeilen.map(x => [x.id, x.d].concat(x.t))} } };
  }});

  // ── 27. Das Tempo der Laufbahn: Siege nach gleich vielen Partien ────
  // Wer die meisten Siege der Laufbahn hat, hat meist auch die meisten
  // Partien; ob jemand schneller sammelt, sieht man erst nach gleich
  // vielen. Erzählt wird, wenn jemand in den vierzehn Tagen eine runde Zahl
  // von Partien erreichte (je TEMPO_SCHRITT, ab TEMPO_MIN) und nach ihr die
  // meisten Siege aller hat, die so weit kamen, mit
  // mindestens TEMPO_VERGLEICH anderen. An den echten Partien lagen nach
  // hundert Partien 25 bis 67 Siege, und vorn stand nicht der mit den
  // meisten Siegen der Liga: Julian holte 67, Leon 62.
  const TEMPO_SCHRITT = 50, TEMPO_MIN = 100, TEMPO_VERGLEICH = 3, TEMPO_PUNKTE = 20;
  T.push({ key:'laufbahn_tempo', make: rng => {
    const seq = {};
    lage().bis.slice().sort((a, b) => mts(a) - mts(b)).forEach(m => { const aW = m.winner === 'A', t = mts(m);
      [[m.a1, aW], [m.a2, aW], [m.b1, !aW], [m.b2, !aW]].forEach(([id, w]) => {
        if(id && aktiv(id)) (seq[id] || (seq[id] = [])).push([t, w ? 1 : 0]); }); });
    const siegeBis = (s, n) => { let w = 0; for(let i = 0; i < n; i++) w += s[i][1]; return w; };
    const kand = [];
    Object.keys(seq).forEach(id => {
      const s = seq[id], N = Math.floor(s.length / TEMPO_SCHRITT) * TEMPO_SCHRITT;
      if(N < TEMPO_MIN || s[N - 1][0] < ab14) return;
      const feld = Object.keys(seq).filter(q => seq[q].length >= N).map(q => ({id:q, w:siegeBis(seq[q], N)}));
      if(feld.length < TEMPO_VERGLEICH + 1) return;
      const w = feld.find(x => x.id === id).w;
      if(!feld.some(x => x.w > w)) kand.push({id, N, w, feld, t:s[N - 1][0]});
    });
    if(!kand.length) return null;
    kand.sort((a, b) => b.N - a.N || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    const c = ziehe(kand, rng), n = nameOf(c.id), N = tausender(String(c.N));
    const gleich = c.feld.filter(x => x.id !== c.id && x.w === c.w).map(x => nameOf(x.id));
    // Kein Wert im Titel: die Siege aller stehen an ihren Linien.
    const title = gleich.length ? `${n} holte in den ersten ${N} Partien so viele Siege wie ${_namenListe(gleich)}`
      : `${n} holte in den ersten ${N} Partien mehr Siege als jeder andere`;
    // Wer insgesamt die meisten Siege hat, steht im Satz, wenn es ein
    // anderer ist: daran liegt die Überraschung.
    const meiste = Object.keys(seq).sort((a, b) => siegeBis(seq[b], seq[b].length) - siegeBis(seq[a], seq[a].length)
      || nameOf(a).localeCompare(nameOf(b), 'de'))[0];
    const desc = `Verglichen werden alle, die mindestens ${N} Partien gespielt haben, nach ihren ersten ${N}.` + (meiste && meiste !== c.id ? ` Die meisten Siege der Laufbahn hat ${nameOf(meiste)}.` : '');
    // Der Genannte und die zwei Besten außer ihm, je mit seiner Kurve der
    // Siege über die ersten N Partien in TEMPO_PUNKTE Schritten.
    const andere = c.feld.filter(x => x.id !== c.id).sort((a, b) => b.w - a.w || nameOf(a.id).localeCompare(nameOf(b.id), 'de')).slice(0, 2);
    const kurve = id => { const s = seq[id], o = [0]; let w = 0, k = 1;
      for(let i = 0; i < c.N; i++){ w += s[i][1]; while(k <= TEMPO_PUNKTE && Math.round(k * c.N / TEMPO_PUNKTE) === i + 1){ o.push(w); k++; } }
      return o; };
    const z = [{id:c.id, w:c.w}].concat(andere).sort((a, b) => b.w - a.w || (a.id === c.id ? -1 : 1)).map(x => [x.id, x.w, kurve(x.id)]);
    return { cat:'personal', ic:'trendUp', prio:5, title, desc, anlass:c.t, vv:String(c.w), vl:'Siege',
      dataRef:{ ambientPid:c.id, bild:{f:'tempolauf', n:c.N, art:'partien', hl:c.id, z} } };
  }});

  // ── 28. Der Weg durch die Leiter: seit der ersten Partie ─────────────
  // An einem runden Tag der Laufbahn — hundert Tage, ein halbes Jahr, jedes
  // volle Jahr nach der ersten Partie — der Weg des Prestiges bis heute
  // durch die Stufen des Insigniums [§C30]. Der Tag steht WEG_FRISCH_TAGE
  // lang zur Wahl, und erst ab dem Schildring: auf dem Reif ist noch kein
  // Weg. Die Kurve sind WEG_PUNKTE Schnitte des Prestiges (`prestigeOf`
  // mit Zeitschnitt), gerechnet nur für den, der gezogen ist: jeder Schnitt
  // kostet eine Tabelle der Liga.
  const WEG_FRISCH_TAGE = 7, WEG_PUNKTE = 12;
  T.push({ key:'laufbahn_weg', make: rng => {
    const erste = {};
    lage().bis.forEach(m => [m.a1, m.a2, m.b1, m.b2].forEach(id => {
      if(id && aktiv(id)) erste[id] = Math.min(erste[id] || Infinity, mts(m)); }));
    const tagNach = (t0, monate, tage) => { const d = new Date(t0); d.setMonth(d.getMonth() + monate); return d.getTime() + tage * TAG; };
    const kand = [];
    Object.keys(erste).forEach(id => {
      if(!dabei(id)) return;
      const t0 = erste[id];
      const marken = [[tagNach(t0, 0, 100), 'hundert Tagen'], [tagNach(t0, 6, 0), 'einem halben Jahr']];
      for(let j = 1; j <= 12; j++) marken.push([tagNach(t0, 12 * j, 0), j === 1 ? 'einem Jahr' : `${wort(j)} Jahren`]);
      const mk = marken.find(x => x[0] <= jetzt && jetzt - x[0] < WEG_FRISCH_TAGE * TAG);
      if(!mk) return;
      let P = null; try { P = prestigeOf(id, jetzt); } catch(e){ P = null; }
      if(P && P.stufe >= 1) kand.push({id, t0, mk, P});
    });
    if(!kand.length) return null;
    kand.sort((a, b) => b.P.punkte - a.P.punkte || nameOf(a.id).localeCompare(nameOf(b.id), 'de'));
    const c = ziehe(kand, rng), n = nameOf(c.id), P = c.P;
    const v = [0];
    for(let k = 1; k <= WEG_PUNKTE; k++){
      const t = k === WEG_PUNKTE ? jetzt : Math.round(c.t0 + (jetzt - c.t0) * k / WEG_PUNKTE);
      let q = 0; try { q = Math.round(prestigeOf(c.id, t).punkte); } catch(e){ q = 0; }
      v.push(q);
    }
    const title = `${n} steigt in ${c.mk[1]} bis zum ${P.insignie.name} auf`;
    const desc = `Prestige gibt es für Auszeichnungen, Monatschroniken und Rekorde. `
      // Was bis zur nächsten Stufe fehlt, steht im Blatt darunter am
      // Zeichen, mit dem Stand von heute; im Satz stand der Rest vom Tag der
      // Ziehung, und beide Zahlen lagen auseinander.
      // Mit Jahr, wenn es nicht das laufende ist: über zwei Jahre stand
      // „beginnt am 22.05." und ließ offen, welcher Mai gemeint war.
      + `Die Kurve beginnt am ${datumFmt(new Date(c.t0), 'tmx')} mit der ersten Partie.`;
    const st = INSIGNIEN.slice(0, Math.min(INSIGNIEN.length, P.stufe + 2)).map(s => [s.key, s.min, s.name]);
    return { cat:'personal', ic:'leiterAuf', prio:5, title, desc, anlass:zuletzt(c.id), vv:tausender(String(v[v.length - 1])), vl:'Prestige',
      dataRef:{ ambientPid:c.id, prestige:true, bild:{f:'weg', p:c.id, v, st, ab:datumFmt(new Date(c.t0), 'tmx')} } };
  }});

  // Wer wie viele Einträge der laufenden Tafel hält, die drei vorn — für
  // die Tafel der Halbzeit.
  const _tafelTraeger = (aw) => {
    const n = {};
    (aw || []).forEach(a => { if(pm[a.pid]) n[a.pid] = (n[a.pid] || 0) + 1; });
    return Object.keys(n).sort((x, y) => n[y] - n[x] || (x < y ? -1 : 1)).slice(0, 3).map(pid => [pid, n[pid]]);
  };
  // ── §11.1c Rückblicke mit festem Termin ─────────────────────────────
  // Woche und Monat hat der Generator schon: der gestaffelte Montags-Block
  // [§11.1] und der season_recap beim Archivieren. Was fehlte, waren die
  // beiden langen Blicke — Monatshalbzeit und Jahreswechsel. Sie hängen
  // NICHT am Losverfahren: `pflicht` belegt den Slot direkt, damit ein
  // Rückblick nie ausfällt, weil an dem Tag zufällig etwas anderes zog.

  // ── Die Halbzeit: Sturm und Abwehr des Monats ─────────────────────
  // Die Karte zeigte das Raster der vergebenen Monatschroniken, und ihr
  // Blatt „Die letzten zehn Partien" — die des Tabellenführers, ohne dass
  // sein Name darüberstand. Zur Halbzeit fragt man, wer im Monat vorne
  // liegt und wo: das Bild zeigt je Position die drei mit der besten
  // Siegquote im Monat (ab `HALBZEIT_MIN_PARTIEN` auf der Position), das
  // Blatt darunter die Spitze der Tabelle und die Monatschroniken. Ein
  // Monat ist ein Zeitraum [§C40]: wer in ihm spielte, steht darin.
  T.push({ key:'rueckblick_halbzeit',
    pflicht: (tag, stunde) => stunde >= 15 && AMBIENT_TERMIN.rueckblick_halbzeit(tag),
    make: () => {
      if(typeof seasonTitles !== 'function') return null;
      // Der Monat des Slots, nicht der Kalender des Geräts: ein am Ersten
      // nachgetragener 15. gehört dem Monat davor.
      let T2 = null, sid = null;
      // Mit dem Zeitschnitt des Slots: ohne ihn nannte die Halbzeit am 15.
      // den Stand vom Monatsende, „Leon führt nach 180 Partien mit 578 Elo".
      try { sid = sidJetzt || currentSeason().id; T2 = seasonTitles(sid, jetzt); } catch(e){ return null; }
      if(!T2) return null;
      const offen = SEASON_TITLES.length - T2.awarded.length;
      // Der Führende und die Spitze aus der Tabelle am Slot (`tabelle`): ein
      // abgeschlossener Monat trägt in `seasonTitles` den Endstand.
      const tab0 = tabelle(sid, jetzt).filter(e => pm[e.id]);
      const fuehrend = tab0[0] ? {pid:tab0[0].id, elo:tab0[0].elo} : null;
      const je = {atk:{}, def:{}};
      (matchesInSeason(sid) || []).filter(m => mts(m) <= now.getTime()).forEach(m => {
        const a = m.winner === 'A';
        [[m.a1, m.a1_pos, a], [m.a2, m.a2_pos, a], [m.b1, m.b1_pos, !a], [m.b2, m.b2_pos, !a]].forEach(([pid, pos, w]) => {
          if(!pid || !pm[pid] || !sichtbar(pid)) return;
          const o = je[pos === 'def' ? 'def' : 'atk'], x = o[pid] || (o[pid] = {g:0, w:0});
          x.g++; if(w) x.w++;
        });
      });
      const drei = o => Object.keys(o).filter(pid => o[pid].g >= HALBZEIT_MIN_PARTIEN)
        .sort((x, y) => (o[y].w / o[y].g) - (o[x].w / o[x].g) || o[y].g - o[x].g || nameOf(x).localeCompare(nameOf(y), 'de'))
        .slice(0, 3).map(pid => [pid, o[pid].w, o[pid].g]);
      const sturm = drei(je.atk), abwehr = drei(je.def);
      let tab = [];
      tab = tab0.slice(0, 5).map(e => [e.id, e.elo, e.g]);
      return { cat:'season', ic:'stopwatch', prio:6,
        title:`Halbzeit im ${seasonLabel(sid)}`,
        // Die Karte zeigt die Positionen, das Blatt erklärt sie [§C33]. Im
        // Satz standen dieselben Quoten wie im Bild darunter.
        desc: (fuehrend ? `Zur Halbzeit führt ${nameOf(fuehrend.pid)} die Tabelle des Monats an. ` : '')
          + (sturm.length && abwehr.length
            ? `Je Position steht vorn, wer dort in diesem Monat die beste Siegquote hat, ab ${HALBZEIT_MIN_PARTIEN} Partien.`
            : `Die Monatschroniken bleiben bis zum Ende des Monats offen.`),
        vv:String(offen), vl:'noch offen',
        dataRef:{ ambientPid: fuehrend ? fuehrend.pid : null, seasonTable:sid,
          bild:sturm.length && abwehr.length
            ? {f:'halbzeit', sturm, abwehr, tab, tafel:{voll:T2.awarded.length, alle:SEASON_TITLES.length, traeger:_tafelTraeger(T2.awarded)}}
            : {f:'tafel', voll:T2.awarded.length, alle:SEASON_TITLES.length, traeger:_tafelTraeger(T2.awarded)} } };
    }});

  T.push({ key:'rueckblick_jahr',
    pflicht: (tag, stunde) => stunde >= 10 && AMBIENT_TERMIN.rueckblick_jahr(tag),
    make: () => {
      if(typeof prestigeTabelle !== 'function') return null;
      const jahr = now.getFullYear() - 1;
      const imJahr = matches.filter(m => new Date(m.created_at).getFullYear() === jahr);
      if(!imJahr.length) return null;
      const tage = new Set(imJahr.map(m => String(m.created_at).slice(0, 10))).size;
      const tore = imJahr.reduce((a, m) => a + (m.score_a || 0) + (m.score_b || 0), 0);
      let P = null; try { P = prestigeTabelle(); } catch(e){ P = null; }
      const spitze = P && P.rang.find(id => pm[id]);
      let meister = [];
      try {
        meister = (allPastSeasons() || []).filter(sid => sid.slice(0, 4) === String(jahr))
          .map(sid => seasonChampion(sid)).filter(pid => pid && pm[pid]);
      } catch(e){ /* dann eben ohne */ }
      const zaehler = {};
      meister.forEach(pid => { zaehler[pid] = (zaehler[pid] || 0) + 1; });
      const bester = Object.keys(zaehler).sort((a, b) => zaehler[b] - zaehler[a])[0];
      // Die Monate des Jahres als Säulen: ohne Bild stand die Zahl des
      // Titels ein zweites Mal links daneben [§C33].
      const jeMonat = Array.from({length:12}, (_, i) => imJahr.filter(m => new Date(m.created_at).getMonth() === i).length);
      const ab = jeMonat.findIndex(n => n > 0);
      const v = jeMonat.slice(Math.max(0, ab)), hoch = v.indexOf(Math.max(...v));
      return { cat:'history', ic:'calendar', prio:7,
        title:`${tausender(String(imJahr.length))} Partien spielte die Liga im Jahr ${jahr}`,
        desc: tausender(`An ${tage} Spieltagen fielen ${tore} Tore. `
          + (bester ? `${nameOf(bester)} holte ${zaehler[bester]} von ${meister.length} Meistertiteln.`
            : spitze ? `Im Prestige liegt ${nameOf(spitze)} vorn, mit ${Math.round(prestigeOf(spitze).punkte)} Punkten.` : '')).trim(),
        vv:String(imJahr.length), vl:'Partien',
        // Das Gesicht ist der, den der Text nennt. Vorher stand immer die
        // Prestige-Spitze auf der Karte, auch wenn der Satz den Spieler mit
        // den meisten Meistertiteln nannte: ein Gesicht ohne Bezug.
        dataRef: Object.assign(bester ? { ambientPid: bester } : { ambientPid: spitze || null, prestige: !!spitze },
          { bild:{f:'saeulen', v, hl:[hoch], l:'Partien je Monat'} }) };
    }});

  // ── Die Grundfragen: sie antworten ab dem ersten Spieltag [§C33] ───
  // Die Fragen oben messen eine Entwicklung und schweigen in einer jungen
  // Liga oft alle zugleich. Diese fünf (`grund`) kommen nur an die Reihe,
  // wenn keine davon etwas Frisches hat. Die ersten drei zeigen niemanden
  // und antworten, sobald die Liga gespielt hat: so bleibt kein fälliger
  // Tag leer, und nie steht dieselbe Person zweimal hintereinander. Die
  // Schwellen sind deshalb klein, und jeder Satz stimmt auch über drei
  // Partien: ein Gleichstand an der Spitze wird nicht zum Superlativ.
  const letzte30 = () => lage().bis.filter(m => mts(m) >= ab30);
  const ligaZuletzt = () => { const l = lage().bis; return l.length ? mts(l[l.length - 1]) : null; };
  const gross = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Das häufigste Ergebnis der dreißig Tage, oder die zwei, die gleich oft
  // vorn liegen; ab dreien, was die Verlierer im Schnitt schießen.
  T.push({key:'liga_ergebnis', grund:true, make: () => {
    const l = letzte30(), je = Array(10).fill(0);
    if(!l.length) return null;
    l.forEach(m => { je[Math.max(0, Math.min(9, Math.min(m.score_a || 0, m.score_b || 0)))]++; });
    const max = Math.max(...je), vorn = je.map((n, i) => n === max ? i : -1).filter(i => i >= 0), klar = max > 1 && vorn.length < 3;
    const i = Math.round(je.reduce((s, n, k) => s + n * k, 0) / l.length);
    return {cat:'history', ic:'chartBar', prio:3, anlass:ligaZuletzt(),
      title:!klar ? `Wer verliert, schießt gerade im Schnitt ${i ? wort(i) : 'kein'} ${i < 2 ? 'Tor' : 'Tore'}`
        : vorn.length === 1 ? `10:${vorn[0]} ist gerade das häufigste Ergebnis` : `10:${vorn[0]} und 10:${vorn[1]} sind gerade die häufigsten Ergebnisse`,
      desc:`Je höher die Kurve, desto öfter kam das Ergebnis vor. Es zählen alle Partien der letzten 30 Tage.`,
      vv:'10:' + (klar ? vorn[0] : i), vl:klar ? 'häufigstes Ergebnis' : 'im Schnitt',
      dataRef:{ambientPids:[], stand:`ergebnis#${klar ? vorn.join('+') : 'schnitt' + i}`,
        bild:{f:'huegel', e:je.map((n, k) => ['10:' + k, n]), hl:klar ? vorn : [i]}}};
  }});

  // Die Spieltage der letzten vier Wochen als Kalender. Ein Wochentag steht
  // im Titel nur, wenn er allein vorn liegt und mehr als einmal vorkam.
  T.push({key:'liga_kalender', grund:true, make: () => {
    const je = {}, ab28 = jetzt - 29 * TAG;
    lage().bis.forEach(m => { if(mts(m) >= ab28){ const k = tagKey(m.created_at); je[k] = (je[k] || 0) + 1; } });
    const tage = Array.from({length:28}, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 27 + i));
    const v = tage.map(d => je[tagKey(d)] || 0), n = v.filter(Boolean).length, w = (tage[0].getDay() + 6) % 7;
    if(!n) return null;
    const spalte = Array.from({length:7}, (_, i) => v.filter((x, k) => x && k % 7 === i).length), max = Math.max(...spalte);
    const hl = max > 1 && spalte.filter(x => x === max).length === 1 ? spalte.indexOf(max) : -1;
    return {cat:'history', ic:'calendar', prio:3, anlass:ligaZuletzt(),
      title:hl >= 0 ? `${gross(WOCHENTAGE[(w + hl) % 7])} spielt die Liga gerade am häufigsten`
        : `In den letzten vier Wochen gab es ${n === 1 ? 'einen Spieltag' : wort(n) + ' Spieltage'}`,
      desc:`Jeder Punkt ist ein Spieltag. Je größer er ist, desto mehr Partien gab es an diesem Tag.`,
      vv:String(n), vl:n === 1 ? 'Spieltag in vier Wochen' : 'Spieltage in vier Wochen',
      dataRef:{ambientPids:[], stand:`kalender#${hl >= 0 ? 'wt' + (w + hl) % 7 : n}`, bild:{f:'wochen', v, w, hl,
        von:datumFmt(tage[0], 'tm'), bis:datumFmt(tage[27], 'tm')}}};
  }});

  // Wer schon mit wem gespielt hat: je zwei Spieler ein Feld. Ab
  // PAARFELD_ZEIGT Spielern stehen die mit den meisten Partien darin, und
  // der Titel sagt es.
  const PAARFELD_ZEIGT = 12;
  T.push({key:'liga_duos', grund:true, make: () => {
    const {bis, je} = lage(), alle = Object.keys(je).filter(aktiv).sort((a, b) => je[b].g - je[a].g || (a < b ? -1 : 1)), p = alle.slice(0, PAARFELD_ZEIGT);
    if(p.length < 3) return null;
    const n = {};
    bis.forEach(m => { [[m.a1, m.a2], [m.b1, m.b2]].forEach(([a, b]) => { const k = paarKey(a, b); n[k] = (n[k] || 0) + 1; }); });
    const v = []; p.forEach((a, i) => { for(let k = 0; k < i; k++) v.push(n[paarKey(a, p[k])] || 0); });
    const fehlt = v.filter(x => !x).length, eng = alle.length > p.length, unter = `Unter den ${wort(p.length)} Aktivsten`;
    return {cat:'team', ic:'users', prio:3, anlass:ligaZuletzt(),
      title:!fehlt ? (eng ? `${unter} hat jeder schon mit jedem gespielt` : `Jeder hat schon mit jedem ein Duo gebildet`)
        : eng ? `${unter} ${fehlt === 1 ? 'hat ein Duo' : `haben ${wort(fehlt)} Duos`} noch nie zusammen gespielt`
        : fehlt === 1 ? `Nur ein Duo hat noch nie zusammen gespielt` : `${gross(wort(fehlt))} mögliche Duos haben noch nie zusammen gespielt`,
      desc:`Jedes Feld steht für zwei Spieler: der eine links in der Zeile, der andere über der Spalte. Je heller das Feld, desto öfter spielten sie zusammen.${eng ? ` Gezeigt sind die ${wort(p.length)} mit den meisten Partien.` : ''}`,
      vv:String(v.length - fehlt), vl:`von ${v.length} Duos`,
      dataRef:{ambientPids:[], stand:`duos#${v.length - fehlt}/${v.length}`, bild:{f:'paarfeld', p, v}}};
  }});

  // Wer an den letzten zehn Spieltagen am häufigsten dabei war, wenn es
  // genau einer ist.
  T.push({key:'spieler_dabei', grund:true, make: () => {
    const l = lage().bis, tage = [];
    for(let i = l.length - 1; i >= 0; i--){
      const k = tagKey(l[i].created_at);
      if(!tage.length || tage[0].k !== k){ if(tage.length === 10) break; tage.unshift({k, wer:new Set()}); }
      [l[i].a1, l[i].a2, l[i].b1, l[i].b2].forEach(id => tage[0].wer.add(id));
    }
    if(tage.length < 3) return null;
    const r = activePids.map(id => ({id, v:tage.map(t => t.wer.has(id) ? 1 : 0)})).map(x => Object.assign(x, {n:x.v.reduce((a, b) => a + b, 0)}))
      .filter(x => x.n).sort((a, b) => b.n - a.n || von(b.id).g - von(a.id).g || (a.id < b.id ? -1 : 1));
    if(r.length < VERGLEICH_ANDERE + 1 || r[0].n === r[1].n || !dabei(r[0].id)) return null;
    return {cat:'personal', ic:'calendar', prio:3, anlass:zuletzt(r[0].id),
      title:`${nameOf(r[0].id)} ist gerade am häufigsten dabei`,
      desc:`Jedes Feld ist ein Spieltag, ganz rechts der jüngste. Gefüllt heißt: an diesem Tag gespielt.`,
      vv:String(r[0].n), vl:`von ${tage.length} Spieltagen`,
      dataRef:{ambientPid:r[0].id, stand:`dabei#${r[0].id}`, bild:{f:'dabei', r:r.slice(0, 4).map(x => [x.id, x.v])}}};
  }});

  // Wer sich in den dreißig Tagen am häufigsten gegenüberstand.
  T.push({key:'duell_oft', grund:true, make: () => {
    const je = {};
    letzte30().forEach(m => { [m.a1, m.a2].forEach(a => [m.b1, m.b2].forEach(b => {
      if(!aktiv(a) || !aktiv(b)) return;
      const k = paarKey(a, b), x = je[k] || (je[k] = {k, n:0, w:{}}), s = m.winner === 'A' ? a : b;
      x.n++; x.w[s] = (x.w[s] || 0) + 1; })); });
    const r = Object.values(je).sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
    if(r.length < 2 || r[0].n < 3 || r[0].n === r[1].n) return null;
    const [a, b] = r[0].k.split('|').sort((x, y) => (r[0].w[y] || 0) - (r[0].w[x] || 0) || (x < y ? -1 : 1));
    if(!dabei(a) || !dabei(b)) return null;
    return {cat:'rivalry', ic:'crossedSwords', prio:3, anlass:zuletzt(a),
      title:`${nameOf(a)} und ${nameOf(b)} stehen sich gerade am häufigsten gegenüber`,
      desc:`Es zählen die Partien der letzten 30 Tage, in denen beide gegeneinander gespielt haben. Die Zahlen sind ihre Siege.`,
      vv:String(r[0].n), vl:'Duelle in 30 Tagen',
      dataRef:{ambientPids:[a, b], pairKind:'duell', stand:`oft#${r[0].k}`, bild:{f:'duell', a, b, wa:r[0].w[a] || 0, wb:r[0].w[b] || 0}}};
  }});

  return T;
}

