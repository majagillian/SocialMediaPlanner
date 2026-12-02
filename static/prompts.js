'use strict';
/* =========================================================================
   Violet Planner – PromptKit
   Bausteine, Formulierungen, Platzhalter, Prompt-Check, Verlauf,
   Satzbaustein-Editor und Prompt-Studio für die KI-Prompts im Whiteboard.
   Das Whiteboard (board.js) liefert die Inhalte, PromptKit formuliert sie.
   ========================================================================= */
window.PromptKit = (() => {
  // ---------- Standard-Formulierungen je Prompt-Art ------------------------
  const COMMON = {
    intro: '', rolle: 'erfahrener Software-Entwickler',
    roleLine: 'Du bist in dieser Runde {rolle}. Konzentriere dich besonders auf dein Fachgebiet.',
    notesTitle: '', reqTitle: 'Anforderungen:', reqLine: '- {name}: {werte}',
    haveYes: '- Bereits vorhanden: {werte}', haveNo: '- Noch nicht vorhanden: {werte}',
    featTitle: '{titel} (nach Priorität):', featLine: '- [{PRIO}] {text}',
    refs: 'Referenzbilder: Ich lade dir zusätzlich {n} hoch ({liste}). Orientiere dich bei Stil, Figuren und Setting daran.',
    galTitle: 'Bilder mit Erklärung (ich lade dir die {n} Bilder zusätzlich hoch, in dieser Reihenfolge):',
    galTitleOne: 'Bilder mit Erklärung (das Bild lade ich dir zusätzlich hoch):',
    galTitleNone: 'Beschreibungen zu Figuren & Welt:',
    blocksTitle: '', workTitle: 'Arbeitsweise:', workLine: '- {text}',
    tasksTitle: 'Zusätzliche Aufgaben für dich:', tasksLine: '{nr}. {text}',
    aiDecide: 'Bei diesen Punkten entscheidest du selbst, was für diese App sinnvoll ist – halte es einfach und nenne mir kurz deine Entscheidung: {liste}.',
    emptyHint: '(Fülle die Listen und Notizen in diesem Frame aus – sie erscheinen hier automatisch.)', outro: '',
  };
  const MODES = {
    main: {
      label: 'Haupt-Prompt (App-Konzept)',
      intro: 'Du bist ein {rolle}. Entwickle mit mir Schritt für Schritt die folgende App.',
      outro: 'Beginne mit einem lauffähigen Prototyp (MVP) mit den wichtigsten Funktionen. Erkläre kurz die Dateistruktur, halte den Code einfach und frage nach, wenn etwas unklar ist.',
      emptyHint: '(Wähle in den Auswahllisten Optionen aus – sie erscheinen hier automatisch.)',
    },
    brainstorm: {
      label: 'Brainstorming',
      intro: 'Ich habe eine erste, noch grobe Idee für eine App und möchte sie mit dir ausarbeiten. Hier sind meine Stichworte:',
      outro: 'Antworte strukturiert mit Überschriften. Wo dir Angaben fehlen, triff eine plausible Annahme und kennzeichne sie als „Annahme“. Schreib noch keinen Code – es geht erst um das Konzept.',
      reqTitle: 'Grober Rahmen:', tasksTitle: 'Das brauche ich von dir:',
      emptyHint: '(Schreib in die Mindmap, auf die Ideen-Wand oder in andere Grafiken – alles erscheint hier automatisch.)',
    },
    iteration: {
      label: 'Weiterentwicklung',
      intro: 'Wir entwickeln meine App{name} weiter. Ich habe die aktuelle Version getestet ({round}) und möchte die folgenden Punkte umsetzen.',
      outro: 'Gehe so vor: Analysiere zuerst die Ursachen der Fehler, ändere dann gezielt nur die betroffenen Stellen (bestehende Funktionen bitte nicht kaputt machen) und gib mir am Ende eine Liste aller Änderungen (Changelog) sowie konkrete Schritte, wie ich die neue Version testen kann.',
      reqTitle: 'Rahmen dieser Runde:', refs: 'Screenshots: Ich lade dir zusätzlich {n} hoch ({liste}), die die Probleme zeigen.',
    },
    testing: {
      label: 'User Testing',
      intro: 'Ich möchte meine App{name} mit echten Nutzern testen (User Testing).',
      outro: 'Erstelle mir einen konkreten Testplan mit Testaufgaben, einen kurzen Fragebogen für die Tester (inkl. Bewertungsskala) und eine Vorlage, mit der ich das Feedback auswerten und als priorisierte To-do-Liste für die nächste Weiterentwicklung nutzen kann.',
      reqTitle: 'Rahmen für den Test:',
    },
    golive: {
      label: 'Go-Live',
      intro: 'Ich möchte meine App{name} jetzt veröffentlichen.',
      outro: 'Bitte erstelle mir eine Schritt-für-Schritt-Anleitung für die Veröffentlichung: Was ist zu tun, welche Voraussetzungen muss ich erfüllen (Konten, Kosten und Gebühren, rechtliche Anforderungen wie Datenschutzerklärung und Impressum, technische Anforderungen, Store-Richtlinien und Prüfprozess), welche Unterlagen brauche ich (Icon, Screenshots, Texte) und in welcher Reihenfolge gehe ich vor? Weise mich auf typische Stolperfallen hin.',
      reqTitle: 'Meine Angaben zur Veröffentlichung:',
    },
    custom: {
      label: 'Eigener Prompt',
      emptyHint: '(Lege Frames als Abschnitte an und fülle sie mit Notizen, Auswahllisten oder Satzbausteinen – alles erscheint hier automatisch.)',
    },
  };
  const PHASE_ORDER = ['intro', 'context', 'notes', 'req', 'features', 'refs', 'gallery', 'blocks', 'work', 'tasks', 'emptyHint', 'outro'];
  const ORDER = {
    main: ['intro', 'notes', 'req', 'features', 'refs', 'gallery', 'blocks', 'work', 'tasks', 'aiDecide', 'emptyHint', 'outro'],
    brainstorm: ['intro', 'bsgraphics', 'notes', 'req', 'features', 'refs', 'gallery', 'blocks', 'work', 'tasks', 'emptyHint', 'outro'],
    iteration: PHASE_ORDER, testing: PHASE_ORDER, golive: PHASE_ORDER,
    custom: ['intro', 'blocks', 'emptyHint', 'outro'],
  };
  /** Bausteine des Prompts – Name im Studio und welche Formulierungen dazugehören */
  const SECTIONS = {
    intro: { label: 'Einleitung', icon: '👋', fields: ['intro', 'rolle', 'roleLine'] },
    context: { label: 'Kurzbeschreibung der App', icon: '📱', info: 'Wird automatisch aus Idee, App-Typ, Plattform, Technik und Zielgruppe erzeugt.' },
    bsgraphics: { label: 'Brainstorming-Grafiken', icon: '🧠', info: 'Alles, was in den Brainstorming-Frames steht – ein Abschnitt je Grafik.' },
    notes: { label: 'Notizen mit „✦ Prompt“', icon: '🗒️', fields: ['notesTitle'] },
    req: { label: 'Auswahllisten', icon: '☑️', fields: ['reqTitle', 'reqLine', 'haveYes', 'haveNo'] },
    features: { label: 'Funktionslisten', icon: '🧩', fields: ['featTitle', 'featLine'] },
    refs: { label: 'Referenzbilder', icon: '📎', fields: ['refs'] },
    gallery: { label: 'Bilder mit Erklärung', icon: '🖼️', fields: ['galTitle', 'galTitleOne', 'galTitleNone'] },
    blocks: { label: 'Satzbausteine', icon: '✦', fields: ['blocksTitle'], info: 'Satzbausteine (Werkzeug ✦), die nicht in einem Abschnitts-Frame liegen.' },
    work: { label: 'Arbeitsweise', icon: '🛠️', fields: ['workTitle', 'workLine'] },
    tasks: { label: 'Zusätzliche Aufgaben', icon: '✅', fields: ['tasksTitle', 'tasksLine'] },
    aiDecide: { label: '„KI entscheidet“-Hinweis', icon: '🤖', fields: ['aiDecide'] },
    emptyHint: { label: 'Hinweis, solange noch nichts ausgefüllt ist', icon: '💬', fields: ['emptyHint'] },
    outro: { label: 'Abschluss / Arbeitsauftrag', icon: '🏁', fields: ['outro'] },
  };
  const FIELDS = {
    intro: { label: 'Einleitung', rows: 3, vars: ['rolle', 'name', 'round'] },
    rolle: { label: 'Rolle, wenn in „Rolle der KI“ nichts gewählt ist', modes: ['main'] },
    roleLine: { label: 'Satz für die Rolle dieser Runde', rows: 2, vars: ['rolle'], modes: ['iteration', 'testing', 'golive'] },
    notesTitle: { label: 'Überschrift (leer = ohne)' },
    reqTitle: { label: 'Überschrift' }, reqLine: { label: 'Zeile je Liste', vars: ['name', 'werte'] },
    haveYes: { label: '„Bereits vorhanden“-Zeile', vars: ['werte'] }, haveNo: { label: '„Noch nicht vorhanden“-Zeile', vars: ['werte'] },
    featTitle: { label: 'Überschrift je Liste', vars: ['titel'] }, featLine: { label: 'Zeile je Funktion', vars: ['PRIO', 'prio', 'text'] },
    refs: { label: 'Satz zu den Referenzbildern', rows: 2, vars: ['n', 'liste'] },
    galTitle: { label: 'Überschrift (mehrere Bilder)', vars: ['n'] }, galTitleOne: { label: 'Überschrift (ein Bild)' }, galTitleNone: { label: 'Überschrift (nur Beschreibungen)' },
    blocksTitle: { label: 'Überschrift (leer = ohne)' },
    workTitle: { label: 'Überschrift' }, workLine: { label: 'Zeile je Punkt', vars: ['text'] },
    tasksTitle: { label: 'Überschrift' }, tasksLine: { label: 'Zeile je Aufgabe', vars: ['nr', 'text'] },
    aiDecide: { label: 'Satz', rows: 3, vars: ['liste'] },
    emptyHint: { label: 'Hinweistext (erscheint nur, solange noch nichts ausgefüllt ist)', rows: 2 },
    outro: { label: 'Abschluss', rows: 4, vars: ['name'] },
  };
  const STYLES = [['plain', 'Klartext'], ['md', 'Markdown (## Überschriften)'], ['xml', 'XML-Tags (<abschnitt>)']];
  const FMTS = [['text', 'Fließtext'], ['list', 'Aufzählung (–)'], ['numbered', 'Nummerierte Liste'], ['example', 'Beispiel (abgegrenzt)']];

  const userDefaults = () => { try { return getSetting('promptTpl', {}) || {}; } catch { return {}; } };
  /** Standard-Formulierungen einer Prompt-Art (inkl. eigener Standards) */
  function defaults(mode, factory = false) {
    const m = MODES[mode] ? mode : 'main';
    return { ...COMMON, ...MODES[m], ...(factory ? {} : (userDefaults()[m] || {})) };
  }
  const order = mode => [...(ORDER[mode] || ORDER.main)];
  const modeLabel = mode => (MODES[mode] || MODES.main).label;

  // ---------- Text-Hilfen -----------------------------------------------------
  /** {schlüssel} in Formulierungen ersetzen (nur bekannte Schlüssel) */
  function fill(str, obj) {
    return String(str ?? '').replace(/\{([\wÄÖÜäöüß]+)\}/g, (m, k) => (k in obj ? String(obj[k] ?? '') : k === 'list' && 'liste' in obj ? String(obj.liste) : m));
  }
  const norm = k => String(k || '').toLowerCase().replace(/[:\s]+$/, '').replace(/\s+/g, ' ').trim();
  const looksLikeVar = k => /^[\p{L}\d][\p{L}\d \-_/&.()+]{0,48}$/u.test(k.trim()) && !/^\d+$/.test(k.trim());
  /** Board-Platzhalter wie {Zielgruppe} auflösen; Rückgabe: Text + fehlende Namen */
  function resolveVars(text, vars) {
    const missing = new Set();
    const pass = t => t.replace(/\{([^{}\n]{1,50})\}/g, (m, k) => {
      const v = vars.get(norm(k));
      if (v != null && String(v).trim() !== '') return String(v);
      if (looksLikeVar(k)) missing.add(k.trim());
      return m;
    });
    let out = pass(String(text || ''));
    if (/\{[^{}\n]{1,50}\}/.test(out)) { missing.clear(); out = pass(out); } // Platzhalter in Platzhaltern
    return { text: out, missing: [...missing] };
  }
  function slug(s) {
    const t = String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    return !t ? 'abschnitt' : /^\d/.test(t) ? 'abschnitt_' + t : t;
  }
  const stripColon = s => String(s || '').replace(/\s*:\s*$/, '');
  function headLine(head, style, level = 2) {
    if (style === 'md') return `${'#'.repeat(level)} ${stripColon(head)}`;
    return /[:?!.]$/.test(head.trim()) ? head : head + ':';
  }
  function renderBlock(b, style) {
    const lines = (b.lines || []).filter(l => l != null);
    while (lines.length && lines[0] === '') lines.shift();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    if (!b.head) return lines.join('\n');
    if (style === 'xml') { const tag = slug(stripColon(b.head)); return [`<${tag}>`, ...lines, `</${tag}>`].join('\n'); }
    return [headLine(b.head, style), ...lines].join('\n');
  }
  /** Abschnitte → fertiger Prompt-Text */
  function assemble(sections, style = 'plain') {
    return sections.map(s => (s.blocks || []).map(b => renderBlock(b, style)).filter(x => x.trim() !== '').join('\n\n'))
      .filter(x => x.trim() !== '').join('\n\n');
  }
  /** Satzbaustein (Werkzeug ✦) → Zeilen */
  function blockLines(it, style = 'plain', withHead = false) {
    const raw = String(it.text || '').split('\n').map(l => l.replace(/\s+$/, ''));
    while (raw.length && !raw[0].trim()) raw.shift();
    while (raw.length && !raw[raw.length - 1].trim()) raw.pop();
    let lines;
    const fmt = it.fmt || 'text';
    if (fmt === 'list') lines = raw.filter(l => l.trim()).map(l => '- ' + l.trim().replace(/^[-•*–]\s*/, ''));
    else if (fmt === 'numbered') lines = raw.filter(l => l.trim()).map((l, k) => `${k + 1}. ` + l.trim().replace(/^(?:[-•*–]|\d+[.)])\s*/, ''));
    else if (fmt === 'example') lines = style === 'xml' ? ['<beispiel>', ...raw, '</beispiel>'] : style === 'md' ? ['```', ...raw, '```'] : ['"""', ...raw, '"""'];
    else lines = raw;
    if (withHead && it.title && lines.length) lines = [style === 'md' ? headLine(it.title, 'md', 3) : headLine(it.title, 'plain'), ...lines];
    return lines;
  }
  function stats(text) {
    const t = String(text || '');
    return { chars: t.length, words: t.split(/\s+/).filter(Boolean).length, tokens: Math.round(t.length / 3.6), lines: t ? t.split('\n').length : 0 };
  }
  const fmtN = n => Number(n || 0).toLocaleString('de-DE');

  // ---------- Prompt-Check --------------------------------------------------
  const CONFLICTS = [
    [/kurz und knapp/i, /einsteigerfreundlich|in einfachen worten|jeden schritt/i, '„Kurz & knapp antworten“ und „Einsteigerfreundlich erklären“ widersprechen sich.'],
    [/keine daten nötig/i, /benutzerkonten|datenbank|login/i, '„Keine Daten nötig“ passt nicht zu Login, Datenbank oder Benutzerkonten.'],
    [/schreib noch keinen code/i, /vollständige, lauffähige dateien/i, '„Noch keinen Code“ und „Vollständige Dateien ausgeben“ widersprechen sich.'],
    [/nur lokal \/ demo/i, /apple app store|google play store/i, '„Nur lokal / Demo“ und eine Veröffentlichung im Store schließen sich aus.'],
    [/nur demo fürs video/i, /abo|in-app-käufe|werbung/i, '„Nur Demo fürs Video“ und ein Bezahlmodell passen nicht zusammen.'],
  ];
  function lint(text, model = {}) {
    const t = String(text || ''); const st = stats(t); const out = [];
    const add = (ok, label, tip, kind = 'check') => out.push({ ok: !!ok, label, tip, kind });
    add(/\bdu bist\b|\bdeine rolle\b|\bals (erfahrene|experte|expertin)/i.test(t), 'Rolle der KI ist festgelegt', 'Beginne mit „Du bist …“. Eine klare Rolle verbessert Fachtiefe und Ton der Antwort.');
    add(/\b(entwickle|erstelle|schreibe|baue|programmiere|hilf|analysiere|prüfe|überarbeite|plane|gib mir|erkläre|optimiere|fasse|setze|bewerte|schlage|finde|behebe|teste)\b/i.test(t), 'Klare Aufgabe formuliert', 'Sag in einem Satz, was die KI tun soll, z. B. „Entwickle …“, „Erstelle …“, „Prüfe …“.');
    add(st.words >= 60, `Genug Kontext (${fmtN(st.words)} Wörter)`, 'Mehr Hintergrund hilft: Wer nutzt das Ergebnis, wozu, was gibt es schon, was ist wichtig?');
    add(/\b(antworte|format|strukturiert|überschrift|liste|tabelle|json|markdown|datei(en)?|changelog|schritt-für-schritt|schritt für schritt|plan)\b/i.test(t), 'Form der Antwort ist beschrieben', 'Beschreibe die gewünschte Antwort: Überschriften, Liste, vollständige Dateien, Länge, Reihenfolge …');
    add(/rückfrage|frag(e)? (mich |vorher |zuerst )?nach|nachfragen|wenn etwas unklar|bei unklarheiten/i.test(t), 'KI darf Rückfragen stellen', 'Ergänze z. B.: „Wenn etwas unklar ist, stell mir zuerst Rückfragen.“ (Satzbaustein „Rückfragen“)', 'tip');
    const miss = model.missing || [];
    add(!miss.length, miss.length ? `Platzhalter ohne Wert: ${miss.map(m => `{${m}}`).join(', ')}` : 'Alle Platzhalter haben einen Wert', 'Fülle die passende Auswahlliste oder Notiz aus oder korrigiere den Namen im Platzhalter.');
    const gaps = (t.match(/\[…\]|\[\.\.\.\]/g) || []).length;
    add(!gaps, gaps ? `${gaps} Lücke${gaps === 1 ? '' : 'n'} „[…]“ noch nicht ausgefüllt` : 'Keine offenen Lücken „[…]“', 'Ersetze „[…]“ in den Satzbausteinen durch deinen Text.');
    const hint = /\((Wähle in den Auswahllisten|Fülle die Listen|Schreib in die Mindmap|Lege Frames als Abschnitte)/.test(t);
    add(!hint, hint ? 'Noch der Hinweis „… erscheint hier automatisch“ im Prompt' : 'Prompt ist ausgefüllt', 'Wähle Optionen aus oder schreib in die Notizen, damit der Hinweis verschwindet.');
    add(st.chars >= 150 && st.chars <= 20000, st.chars < 150 ? 'Sehr kurzer Prompt' : st.chars > 20000 ? 'Sehr langer Prompt (über 20.000 Zeichen)' : `Länge passt (${fmtN(st.chars)} Zeichen)`, st.chars < 150 ? 'Kurze Prompts führen oft zu allgemeinen Antworten.' : 'Teile sehr lange Prompts in mehrere Schritte auf oder streiche Wiederholungen.');
    const conf = CONFLICTS.filter(([a, b]) => a.test(t) && b.test(t)).map(c => c[2]);
    add(!conf.length, conf.length ? conf.join(' ') : 'Keine offensichtlichen Widersprüche', 'Entscheide dich für eine der beiden Angaben.');
    const seen = new Set(); const dup = new Set();
    t.split('\n').map(l => l.trim()).filter(l => l.length > 25).forEach(l => { if (seen.has(l)) dup.add(l); seen.add(l); });
    add(!dup.size, dup.size ? `${dup.size} doppelte Zeile${dup.size === 1 ? '' : 'n'}` : 'Keine doppelten Zeilen', 'Doppelte Anweisungen verwirren eher. Entferne die Wiederholung.');
    if (/lade (ich )?dir .*hoch|zusätzlich hoch|hochladen/i.test(t)) out.push({ ok: true, kind: 'info', label: 'Der Prompt kündigt Bilder an. Lade sie im KI-Tool zusätzlich hoch, der Prompt enthält nur Text.' });
    const scored = out.filter(c => c.kind === 'check');
    return { items: out, score: scored.length ? Math.round(scored.filter(c => c.ok).length / scored.length * 100) : 100, passed: scored.filter(c => c.ok).length, total: scored.length };
  }

  // ---------- Zeilen-Vergleich ---------------------------------------------
  function diffLines(a, b) {
    const A = String(a || '').split('\n'), B = String(b || '').split('\n');
    if (A.length * B.length > 2.5e6) return [{ t: '=', l: '(Zu lang für einen Vergleich)' }];
    const n = A.length, m = B.length; const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: '=', l: A[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: '-', l: A[i++] }); else out.push({ t: '+', l: B[j++] }); }
    while (i < n) out.push({ t: '-', l: A[i++] }); while (j < m) out.push({ t: '+', l: B[j++] });
    return out;
  }
  const diffHTML = (a, b) => `<div class="pk-diff">${diffLines(a, b).map(d => `<div class="d${d.t === '+' ? 'a' : d.t === '-' ? 'r' : 'e'}"><i>${d.t === '=' ? ' ' : d.t}</i>${esc(d.l) || '&nbsp;'}</div>`).join('')}</div>`;

  // ---------- Satzbaustein-Bibliothek --------------------------------------
  const SNIPPETS = [
    { cat: 'Grundgerüst', title: 'Rolle', text: 'Du bist […]. Du arbeitest sorgfältig und erklärst verständlich.' },
    { cat: 'Grundgerüst', title: 'Ziel & Aufgabe', text: 'Deine Aufgabe: […]\nDas Ergebnis soll mir helfen, […].' },
    { cat: 'Grundgerüst', title: 'Kontext', text: 'Hintergrund: […]\nFür wen: […]\nWas es schon gibt: […]' },
    { cat: 'Grundgerüst', title: 'Anforderungen', fmt: 'list', text: '[…]\n[…]\n[…]' },
    { cat: 'Grundgerüst', title: 'Einschränkungen', fmt: 'list', text: 'Verwende keine […]\nHalte dich an […]' },
    { cat: 'Grundgerüst', title: 'Beispiel', fmt: 'example', text: '[…]' },
    { cat: 'Grundgerüst', title: 'Ausgabeformat', text: 'Antworte in diesem Format:\n1. Kurze Zusammenfassung (2–3 Sätze)\n2. […]\n3. Nächste Schritte' },
    { cat: 'Arbeitsweise', title: 'Rückfragen', text: 'Wenn dir Informationen fehlen, stelle mir zuerst bis zu 5 gezielte Rückfragen, bevor du loslegst.' },
    { cat: 'Arbeitsweise', title: 'Erst Plan, dann Umsetzung', text: 'Erstelle zuerst einen kurzen Plan (Dateien, Komponenten, Datenfluss) und warte auf mein OK, bevor du Code schreibst.' },
    { cat: 'Arbeitsweise', title: 'Schritt für Schritt', text: 'Gehe Schritt für Schritt vor und erkläre kurz, warum du dich jeweils so entscheidest.' },
    { cat: 'Arbeitsweise', title: 'Einsteigerfreundlich', text: 'Erkläre so, dass es auch Einsteiger ohne Programmierkenntnisse verstehen.' },
    { cat: 'Arbeitsweise', title: 'Selbstkontrolle', text: 'Prüfe dein Ergebnis vor der Ausgabe: Funktioniert es ohne Fehler, erfüllt es alle Anforderungen oben und ist es einfach verständlich?' },
    { cat: 'Vibe Coding', title: 'Vollständige Dateien', text: 'Gib immer vollständige, lauffähige Dateien aus – keine Ausschnitte und keine Platzhalter wie „// Rest bleibt gleich“.' },
    { cat: 'Vibe Coding', title: 'Nichts kaputt machen', text: 'Ändere nur, was für diese Aufgabe nötig ist. Bestehende Funktionen, Texte und das Design bleiben unverändert.' },
    { cat: 'Vibe Coding', title: 'Fehler beheben', text: 'Hier ist die Fehlermeldung:\n[…]\nFinde die Ursache, erkläre sie in einem Satz und behebe sie gezielt.' },
    { cat: 'Vibe Coding', title: 'Changelog & Testschritte', text: 'Liste am Ende alle Änderungen als kurzen Changelog auf und sag mir in 3–5 Schritten, wie ich sie teste.' },
    { cat: 'Vibe Coding', title: 'Einfacher Tech-Stack', text: 'Halte die Technik so einfach wie möglich: eine HTML-Datei mit CSS und JavaScript, ohne Build-Schritt, wenn das ausreicht.' },
    { cat: 'Vibe Coding', title: 'Mobile first', text: 'Gestalte zuerst für das Smartphone (Hochformat, große Touch-Flächen) und passe das Layout dann für größere Bildschirme an.' },
  ];
  const ownSnippets = () => { try { return getSetting('promptSnippets', []) || []; } catch { return []; } };
  const allSnippets = () => [...ownSnippets().map(s => ({ ...s, cat: 'Eigene', own: true })), ...SNIPPETS];
  async function saveSnippet(s) {
    const list = ownSnippets().filter(x => x.title !== s.title);
    await setSetting('promptSnippets', [{ id: Math.random().toString(36).slice(2, 9), title: s.title || 'Baustein', text: s.text || '', fmt: s.fmt || 'text' }, ...list].slice(0, 80));
  }
  async function deleteSnippet(title) { await setSetting('promptSnippets', ownSnippets().filter(x => x.title !== title)); }
  /** Bibliothek als Auswahl-Dialog */
  function pickSnippet(title = 'Satzbaustein wählen', withEmpty = true) {
    const list = allSnippets();
    return new Promise(resolve => {
      const cats = [...new Set(list.map(s => s.cat))];
      const el = h(`<div class="modal-backdrop"><div class="modal pk-lib">
        <h3>${esc(title)}</h3>
        <input class="input pk-lib-q" placeholder="Suchen …">
        <div class="pk-lib-list">
          ${withEmpty ? '<button class="pk-lib-item pk-empty" data-k="-1"><b>＋ Leerer Satzbaustein</b><small>Eigenen Text schreiben</small></button>' : ''}
          ${cats.map(c => `<h4>${esc(c)}</h4>${list.map((s, k) => s.cat !== c ? '' : `<button class="pk-lib-item" data-k="${k}" data-q="${esc((s.title + ' ' + s.text).toLowerCase())}"><b>${esc(s.title)}</b><small>${esc(s.text.slice(0, 120))}${s.text.length > 120 ? ' …' : ''}</small>${s.own ? `<i class="pk-lib-del" data-del="${esc(s.title)}" title="Aus der Bibliothek löschen">×</i>` : ''}</button>`).join('')}`).join('')}
        </div>
        <div class="modal-actions"><span class="muted small">Eigene Bausteine speicherst du im Editor eines Satzbausteins mit „In Bibliothek speichern“.</span><span class="grow"></span><button class="btn ghost" data-x>Abbrechen</button></div></div></div>`);
      const close = v => { el.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = e => { if (e.key === 'Escape' && $('#modal-root').lastElementChild === el) close(null); };
      document.addEventListener('keydown', onKey);
      el.addEventListener('mousedown', e => { if (e.target === el) close(null); });
      $('[data-x]', el).onclick = () => close(null);
      $('.pk-lib-q', el).oninput = e => { const q = e.target.value.toLowerCase().trim(); $$('.pk-lib-item[data-q]', el).forEach(b => { b.hidden = q && !b.dataset.q.includes(q); }); };
      el.addEventListener('click', async e => {
        const d = e.target.closest('[data-del]');
        if (d) { e.stopPropagation(); await deleteSnippet(d.dataset.del); d.closest('.pk-lib-item').remove(); return toast('Baustein gelöscht'); }
        const b = e.target.closest('[data-k]'); if (!b) return;
        close(b.dataset.k === '-1' ? { title: '', text: '', fmt: 'text' } : { ...list[+b.dataset.k] });
      });
      $('#modal-root').appendChild(el); $('.pk-lib-q', el).focus();
    });
  }

  // ---------- Vorschläge für Abschnitte eines neuen Prompts -----------------
  const SECTION_PRESETS = [
    { key: 'role', title: 'Rolle', on: true, text: 'Du bist […].' },
    { key: 'goal', title: 'Ziel & Aufgabe', on: true, text: 'Deine Aufgabe: […]' },
    { key: 'context', title: 'Kontext', on: true, text: 'Hintergrund: […]' },
    { key: 'req', title: 'Anforderungen', on: true, fmt: 'list', text: '[…]\n[…]' },
    { key: 'limits', title: 'Einschränkungen', on: false, fmt: 'list', text: '[…]' },
    { key: 'examples', title: 'Beispiele', on: false, fmt: 'example', text: '[…]' },
    { key: 'format', title: 'Ausgabeformat', on: true, text: 'Antworte so: […]' },
    { key: 'ask', title: 'Rückfragen', on: true, text: 'Wenn etwas unklar ist, stelle mir zuerst gezielte Rückfragen, bevor du loslegst.' },
  ];
  /** Dialog „Prompt erstellen“ → { name, style, sections[], layout } */
  function newPromptDialog(hasSelection) {
    return new Promise(resolve => {
      const el = h(`<div class="modal-backdrop"><form class="modal pk-new">
        <h3>✦ Prompt erstellen</h3>
        <p class="muted small" style="margin:-6px 0 12px">Jeder Abschnitt ist ein Frame. <b>Alles, was in einem Frame liegt</b> (Notizen, Text, Auswahllisten, Funktionslisten, Satzbausteine …), wird zu diesem Abschnitt im Prompt – in Lesereihenfolge von oben nach unten.</p>
        <div class="fields">
          <label class="field half"><span>Name des Prompts</span><input name="name" value="Mein Prompt" required></label>
          <label class="field half"><span>Format</span><select name="style">${STYLES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
          ${hasSelection ? `<label class="field"><span>Quelle</span><select name="src"><option value="sel">Ausgewählte Frames als Abschnitte verwenden</option><option value="new">Neue Abschnitts-Frames anlegen</option></select></label>` : ''}
        </div>
        <div class="pk-new-secs"><span class="muted small">Abschnitte (Reihenfolge später per ▲▼ im Prompt-Studio änderbar):</span>
          ${SECTION_PRESETS.map((s, k) => `<label class="pk-chk"><input type="checkbox" name="s${k}" ${s.on ? 'checked' : ''}> ${esc(s.title)}</label>`).join('')}
          <label class="pk-chk"><input type="checkbox" name="lib"> Abschnitte mit Satzbausteinen vorbefüllen</label>
        </div>
        <div class="fields"><label class="field half"><span>Anordnung</span><select name="layout"><option value="col">Untereinander</option><option value="row">Nebeneinander</option><option value="grid">Raster (2 Spalten)</option></select></label></div>
        <div class="modal-actions"><span class="grow"></span><button type="button" class="btn ghost" data-x>Abbrechen</button><button class="btn primary">Erstellen</button></div>
      </form></div>`);
      $('[name=lib]', el).checked = true;
      const srcSel = $('[name=src]', el);
      const sync = () => { const sel = srcSel && srcSel.value === 'sel'; $('.pk-new-secs', el).style.opacity = sel ? .4 : 1; $$('.pk-new-secs input', el).forEach(i => { i.disabled = sel; }); };
      if (srcSel) { srcSel.onchange = sync; sync(); }
      const close = v => { el.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = e => { if (e.key === 'Escape' && $('#modal-root').lastElementChild === el) close(null); };
      document.addEventListener('keydown', onKey);
      el.addEventListener('mousedown', e => { if (e.target === el) close(null); });
      $('[data-x]', el).onclick = () => close(null);
      $('form', el).onsubmit = e => {
        e.preventDefault(); const f = e.target;
        close({ name: f.name.value.trim() || 'Mein Prompt', style: f.style.value, src: srcSel ? srcSel.value : 'new', layout: f.layout.value,
          sections: SECTION_PRESETS.filter((s, k) => f['s' + k].checked).map(s => ({ ...s, text: f.lib.checked ? s.text : '' })) });
      };
      $('#modal-root').appendChild(el); $('[name=name]', el).select();
    });
  }

  // ---------- Platzhalter-Leiste (zum Einfügen an der Cursorposition) ------
  function varChips(vars, limit = 60) {
    return vars.slice(0, limit).map(v => `<button type="button" class="pk-var ${v.value ? 'ok' : ''}" data-ins="{${esc(v.key)}}" title="${esc(v.value ? 'Aktuell: ' + v.value.slice(0, 140) : 'Noch leer')}">{${esc(v.key)}}</button>`).join('');
  }
  function insertAtCursor(field, txt) {
    if (!field) return;
    const s = field.selectionStart ?? field.value.length, e = field.selectionEnd ?? field.value.length;
    field.value = field.value.slice(0, s) + txt + field.value.slice(e);
    field.selectionStart = field.selectionEnd = s + txt.length; field.focus();
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- Editor für einen Satzbaustein --------------------------------
  /** ctx: { prompts: [{id,title}], vars: [{key,value}], preview(values) → string } */
  function editBlock(it, ctx) {
    return new Promise(resolve => {
      const el = h(`<div class="modal-backdrop"><form class="modal pk-block">
        <h3>✦ Satzbaustein</h3>
        <div class="fields">
          <label class="field half"><span>Überschrift (optional)</span><input name="title" value="${esc(it.title || '')}" placeholder="z. B. Kontext"></label>
          <label class="field half"><span>Format</span><select name="fmt">${FMTS.map(([v, l]) => `<option value="${v}" ${(it.fmt || 'text') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <label class="field"><span>Text – Platzhalter wie {Zielgruppe} werden mit Inhalten vom Board gefüllt</span><textarea name="text" rows="8">${esc(it.text || '')}</textarea></label>
        </div>
        <div class="pk-vars"><span class="muted small">Platzhalter einfügen:</span>${varChips(ctx.vars || []) || '<span class="muted small">Noch keine – fülle Auswahllisten oder Notizen aus.</span>'}</div>
        <div class="fields">
          <label class="field half"><span>Gehört zu</span><select name="promptId"><option value="">Automatisch (nach Position auf dem Board)</option>${(ctx.prompts || []).map(p => `<option value="${esc(p.id)}" ${it.promptId === p.id ? 'selected' : ''}>✦ ${esc(p.title)}</option>`).join('')}</select></label>
          <label class="field half"><span>Als Platzhalter verfügbar machen (optional)</span><input name="var" value="${esc(it.var || '')}" placeholder="z. B. Stil → {Stil}"></label>
          <label class="field check"><span>Aktiv (fließt in den Prompt ein)</span><input type="checkbox" name="on" ${it.off ? '' : 'checked'}></label>
          <label class="field check"><span>Nur als Platzhalter verwenden (nicht direkt im Prompt)</span><input type="checkbox" name="onlyVar" ${it.onlyVar ? 'checked' : ''}></label>
        </div>
        <div class="pk-prev-wrap"><span class="muted small">Vorschau im Prompt</span><pre class="pk-prev"></pre></div>
        <div class="modal-actions">
          <button type="button" class="btn ghost" data-lib>📚 Aus Bibliothek</button>
          <button type="button" class="btn ghost" data-save>＋ In Bibliothek speichern</button>
          <span class="grow"></span>
          <button type="button" class="btn ghost" data-x>Abbrechen</button><button class="btn primary">Übernehmen</button>
        </div></form></div>`);
      const f = $('form', el); const ta = f.text; let lastField = ta;
      const vals = () => ({ title: f.title.value.trim(), text: f.text.value, fmt: f.fmt.value, promptId: f.promptId.value || null, var: f.var.value.trim().replace(/^\{|\}$/g, ''), off: !f.on.checked, onlyVar: f.onlyVar.checked });
      const upd = () => { $('.pk-prev', el).textContent = ctx.preview ? ctx.preview(vals()) : blockLines(vals(), 'plain', true).join('\n'); };
      f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
      f.addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]),textarea')) lastField = e.target; });
      el.addEventListener('click', e => { const b = e.target.closest('[data-ins]'); if (b) { e.preventDefault(); insertAtCursor(lastField === f.title || lastField === ta ? lastField : ta, b.dataset.ins); } });
      $('[data-lib]', el).onclick = async () => { const s = await pickSnippet('Aus Bibliothek einfügen', false); if (!s) return; if (!f.title.value) f.title.value = s.title; f.fmt.value = s.fmt || 'text'; insertAtCursor(ta, (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + s.text); };
      $('[data-save]', el).onclick = async () => { const v = vals(); if (!v.text.trim()) return toast('Erst Text eingeben'); await saveSnippet({ title: v.title || v.text.slice(0, 30), text: v.text, fmt: v.fmt }); toast('In der Bibliothek gespeichert'); };
      const close = v => { el.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = e => { if (e.key === 'Escape' && $('#modal-root').lastElementChild === el) close(null); };
      document.addEventListener('keydown', onKey);
      el.addEventListener('mousedown', e => { if (e.target === el) close(null); });
      $('[data-x]', el).onclick = () => close(null);
      f.onsubmit = e => { e.preventDefault(); close(vals()); };
      $('#modal-root').appendChild(el); ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length;
    });
  }

  // ---------- Prompt-Studio --------------------------------------------------
  /**
   * ctx (vom Whiteboard):
   *  sum, model() → { text, generated, sections[], missing[], vars[], stale, order[], off{} }
   *  fields(key) → [{ key, label, rows, value, def, vars }]
   *  sources() → [{ id, type, icon, title, label, include, canLabel, options:[{i,t,p,on}] }]
   *  change(fn, live) – Änderung am Prompt-Element (mit Rückgängig) · frames() · addFrame(id) · newSectionFrame()
   *  flyTo(id) · editBlock(id) · copy(text) · download(text) · openClaude(text) · aiImprove(text)
   */
  function openStudio(ctx) {
    const s0 = ctx.sum; let tab = ctx.tab || 'build'; let open = new Set(); let manual = false; let aiResult = null;
    const el = h(`<div class="modal-backdrop pk-backdrop"><div class="modal pk-studio">
      <div class="pk-top"><h3>✦ Prompt-Studio</h3><input class="input pk-title" value="${esc(s0.title || 'KI-Prompt')}" title="Name des Prompts"><span class="pk-mode">${esc(modeLabel(s0.mode || 'main'))}</span><span class="grow"></span><button class="btn ghost" data-close>Fertig</button></div>
      <div class="pk-cols">
        <div class="pk-left">
          <div class="seg pk-tabs">${[['build', 'Aufbau'], ['src', 'Quellen'], ['check', 'Check'], ['hist', 'Verlauf']].map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</div>
          <div class="pk-pane"></div>
        </div>
        <div class="pk-right">
          <div class="pk-rhead"><span class="pk-stats"></span><span class="grow"></span>
            <button class="pbtn" data-manual title="Endgültigen Text frei bearbeiten">✎ Manuell bearbeiten</button></div>
          <div class="pk-banner"></div>
          <textarea class="pk-out" readonly spellcheck="false"></textarea>
          <div class="pk-actions">
            <button class="btn primary" data-copy>${ic('copy', '#FFFFFF', 'ic xs')} Kopieren</button>
            <button class="btn" data-claude title="Kopiert den Prompt und öffnet Claude in einem neuen Tab">${ic('external-link', '#7C3AED', 'ic xs')} In Claude öffnen</button>
            <button class="btn ghost" data-dl title="Als Markdown-Datei speichern">${ic('download', '#6B6780', 'ic xs')} .md</button>
          </div>
        </div>
      </div></div></div>`);
    const pane = $('.pk-pane', el), out = $('.pk-out', el);
    let lastField = null;
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey); ctx.onClose && ctx.onClose(); };
    const onKey = e => { if (e.key === 'Escape' && $('#modal-root').lastElementChild === el) close(); };
    document.addEventListener('keydown', onKey);
    el.addEventListener('mousedown', e => { if (e.target === el) close(); });

    function renderOut() {
      const m = ctx.model(); const st = stats(m.text); const L = lint(m.text, m);
      $('.pk-stats', el).innerHTML = `<b>${fmtN(st.words)}</b> Wörter · ${fmtN(st.chars)} Zeichen · ~${fmtN(st.tokens)} Tokens · <span class="pk-score s${L.score >= 80 ? 'g' : L.score >= 55 ? 'm' : 'b'}" data-tab="check" title="Prompt-Check">Check ${L.passed}/${L.total}</span>`;
      const ov = !!ctx.sum.override;
      $('.pk-banner', el).innerHTML = ov ? `<div class="pk-ov ${m.stale ? 'stale' : ''}">✎ <b>Manuelle Fassung aktiv.</b> ${m.stale ? 'Das Board hat sich seitdem geändert – diese Änderungen fehlen im Text.' : 'Änderungen am Board fließen nicht mehr automatisch ein.'}
        <button class="pbtn" data-ovdiff>Unterschiede</button><button class="pbtn" data-ovreset>Wieder automatisch</button></div>` : '';
      if (document.activeElement !== out) out.value = m.text;
      out.readOnly = !manual; out.classList.toggle('editing', manual);
      $('[data-manual]', el).classList.toggle('on', manual);
      $('[data-manual]', el).textContent = manual ? '✓ Bearbeiten beenden' : '✎ Manuell bearbeiten';
    }
    const fieldHTML = f => `<label class="pk-field"><span>${esc(f.label)}${f.value !== f.def ? ` <button type="button" class="pk-reset" data-reset="${f.key}" title="Standard wiederherstellen">↺</button>` : ''}</span>
      ${f.rows ? `<textarea data-tpl="${f.key}" rows="${f.rows}">${esc(f.value)}</textarea>` : `<input data-tpl="${f.key}" value="${esc(f.value)}">`}
      ${f.vars?.length ? `<small class="pk-hint">Bausteine: ${f.vars.map(v => `<button type="button" class="pk-var mini" data-ins="{${v}}">{${v}}</button>`).join(' ')}</small>` : ''}</label>`;
    function renderBuild() {
      const m = ctx.model(); const sum = ctx.sum;
      const rows = m.order.map((key, k) => {
        const sec = m.sections.find(s => s.key === key);
        const meta = SECTIONS[key] || {};
        const isF = key.startsWith('f:'), isX = key.startsWith('x:');
        const title = sec?.title || meta.label || key;
        const n = sec ? sec.blocks.reduce((a, b) => a + (b.lines || []).filter(l => String(l).trim()).length + (b.head ? 1 : 0), 0) : 0;
        const off = !!(sum.off || {})[key];
        const fields = !isF && !isX ? ctx.fields(key) : [];
        const expandable = fields.length || isF || isX || meta.info;
        const isOpen = open.has(key);
        return `<div class="pk-sec ${off ? 'off' : ''} ${n ? '' : 'empty'} ${isOpen ? 'open' : ''}" data-key="${esc(key)}">
          <div class="pk-sec-h">
            <span class="pk-mv"><button data-up="${k}" ${k ? '' : 'disabled'} title="Nach oben">▲</button><button data-down="${k}" ${k < m.order.length - 1 ? '' : 'disabled'} title="Nach unten">▼</button></span>
            <input type="checkbox" data-on="${esc(key)}" ${off ? '' : 'checked'} title="Im Prompt verwenden">
            <span class="pk-ic">${isF ? '🖼' : isX ? '✍️' : meta.icon || '•'}</span>
            <b ${expandable ? `data-open="${esc(key)}"` : ''}>${esc(title)}</b>
            <em>${n ? `${n} Zeile${n === 1 ? '' : 'n'}` : 'leer'}</em>
            ${expandable ? `<button class="pk-exp" data-open="${esc(key)}" title="Formulierungen bearbeiten">${isOpen ? '▾' : '✎'}</button>` : ''}
          </div>
          ${isOpen ? `<div class="pk-sec-b">${meta.info ? `<p class="muted small">${esc(meta.info)}</p>` : ''}
            ${fields.map(fieldHTML).join('')}
            ${isF ? `<label class="pk-field"><span>Überschrift im Prompt</span><input data-fhead="${esc(key.slice(2))}" value="${esc(sec?.title || '')}"></label>
              <label class="pk-chk"><input type="checkbox" data-fnohead="${esc(key.slice(2))}" ${sec?.noHead ? 'checked' : ''}> Ohne Überschrift einfügen</label>
              <div class="p-row"><button class="pbtn" data-fly="${esc(key.slice(2))}">Frame zeigen</button><button class="pbtn" data-fblock="${esc(key.slice(2))}">＋ Satzbaustein hinein</button><button class="pbtn danger" data-fremove="${esc(key.slice(2))}">Aus Prompt entfernen</button></div>` : ''}
            ${isX ? `<label class="pk-field"><span>Überschrift (optional)</span><input data-xtitle="${esc(key.slice(2))}" value="${esc(sec?.title || '')}"></label>
              <label class="pk-field"><span>Text</span><textarea data-xtext="${esc(key.slice(2))}" rows="5">${esc((sum.extra || []).find(x => x.id === key.slice(2))?.text || '')}</textarea></label>
              <div class="p-row"><button class="pbtn danger" data-xdel="${esc(key.slice(2))}">Abschnitt löschen</button></div>` : ''}
          </div>` : ''}
        </div>`;
      }).join('');
      const vars = m.vars || [];
      pane.innerHTML = `<div class="pk-row"><span>Format</span><div class="seg sm-seg">${STYLES.map(([v, l]) => `<button data-style="${v}" class="${(sum.style || 'plain') === v ? 'on' : ''}" title="${esc(l)}">${esc(l.split(' ')[0])}</button>`).join('')}</div></div>
        <div class="pk-secs">${rows}</div>
        <div class="p-row pk-add">
          <button class="pbtn" data-xadd>＋ Eigener Textabschnitt</button>
          <button class="pbtn" data-fadd>＋ Frame als Abschnitt …</button>
          <button class="pbtn" data-fnew>＋ Neuer Abschnitts-Frame</button>
        </div>
        <details class="pk-varbox"><summary>Platzhalter vom Board (${vars.length}) – in jedes Textfeld einfügbar</summary><div class="pk-vars">${varChips(vars, 200) || '<span class="muted small">Noch keine.</span>'}</div></details>
        <div class="p-row pk-defs">
          <button class="pbtn" data-savedef title="Diese Formulierungen für alle neuen Prompts dieser Art verwenden">★ Als Standard speichern</button>
          <button class="pbtn" data-resetall title="Alle Formulierungen dieses Prompts zurücksetzen">↺ Alles zurücksetzen</button>
        </div>`;
    }
    function renderSrc() {
      const list = ctx.sources();
      pane.innerHTML = list.length ? `<p class="muted small" style="margin:0 0 8px">Diese Elemente auf dem Board fließen in den Prompt ein. Hier änderst du, <b>wie</b> sie im Prompt heißen und formuliert sind.</p>
        ${list.map(s => `<div class="pk-src ${s.include ? '' : 'off'}" data-sid="${esc(s.id)}">
          <div class="pk-src-h"><input type="checkbox" data-inc="${esc(s.id)}" ${s.include ? 'checked' : ''} title="Im Prompt verwenden"><span class="pk-ic">${s.icon}</span><b>${esc(s.title)}</b><span class="grow"></span>
            ${s.type === 'pblock' ? `<button class="pbtn" data-eblock="${esc(s.id)}">Bearbeiten</button>` : ''}<button class="pbtn" data-fly="${esc(s.id)}" title="Auf dem Board zeigen">Zeigen</button></div>
          ${s.canLabel ? `<label class="pk-field"><span>Bezeichnung im Prompt</span><input data-lbl="${esc(s.id)}" value="${esc(s.label || '')}" placeholder="${esc(s.title)}"></label>` : ''}
          ${s.preview ? `<pre class="pk-src-prev">${esc(s.preview)}</pre>` : ''}
          ${(s.options || []).map(o => `<label class="pk-field opt"><span>„${esc(o.t)}“ wird im Prompt zu:</span><textarea rows="2" data-optp="${esc(s.id)}:${o.i}" placeholder="${esc(o.def)}">${esc(o.p || '')}</textarea></label>`).join('')}
        </div>`).join('')}` : '<p class="muted">Noch keine Inhalte. Fülle Notizen, Auswahllisten oder Satzbausteine aus.</p>';
    }
    function renderCheck() {
      const m = ctx.model(); const L = lint(m.text, m);
      pane.innerHTML = `<div class="pk-score-big s${L.score >= 80 ? 'g' : L.score >= 55 ? 'm' : 'b'}"><b>${L.score}%</b><span>${L.passed} von ${L.total} Punkten erfüllt</span></div>
        <div class="pk-checks">${L.items.map(c => `<div class="pk-check ${c.kind} ${c.ok ? 'ok' : 'no'}"><i>${c.kind === 'info' ? 'ℹ' : c.ok ? '✓' : c.kind === 'tip' ? '💡' : '!'}</i><div><b>${esc(c.label)}</b>${!c.ok && c.tip ? `<small>${esc(c.tip)}</small>` : ''}</div></div>`).join('')}</div>
        <div class="pk-ai"><button class="btn" data-ai>✨ Mit KI verbessern</button><span class="muted small">Claude überarbeitet den Prompt nach Best Practices (eigener API-Schlüssel nötig). Das Original bleibt erhalten.</span></div>
        ${aiResult ? `<div class="pk-ai-res"><div class="p-row"><b>Vorschlag der KI</b><span class="grow"></span><button class="pbtn" data-aiuse>Als manuelle Fassung übernehmen</button><button class="pbtn" data-aicopy>Kopieren</button></div>${diffHTML(m.text, aiResult)}</div>` : ''}`;
    }
    function renderHist() {
      const hs = [...(ctx.sum.history || [])].reverse(); const cur = ctx.model().text;
      pane.innerHTML = hs.length ? `<p class="muted small" style="margin:0 0 8px">Jedes Kopieren speichert den Stand (bis zu 25). So siehst du, was du der KI wann geschickt hast.</p>
        ${hs.map((x, k) => `<div class="pk-hist"><div class="pk-src-h"><b>${esc(new Date(x.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }))}</b><em>${fmtN(stats(x.text).words)} Wörter${x.text === cur ? ' · = aktuell' : ''}</em><span class="grow"></span>
          <button class="pbtn" data-hdiff="${k}">Vergleichen</button><button class="pbtn" data-hcopy="${k}">Kopieren</button><button class="pbtn" data-huse="${k}">Wiederherstellen</button></div>
          <div class="pk-hd" data-hbox="${k}"></div></div>`).join('')}` : '<p class="muted">Noch kein Verlauf. Er entsteht, sobald du den Prompt kopierst.</p>';
    }
    function render() {
      $$('.pk-tabs [data-tab]', el).forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      const st = pane.scrollTop;
      ({ build: renderBuild, src: renderSrc, check: renderCheck, hist: renderHist })[tab]();
      pane.scrollTop = st; renderOut();
    }
    let t1 = null; const soon = (fn = render) => { clearTimeout(t1); t1 = setTimeout(fn, 160); };

    el.addEventListener('focusin', e => { if (e.target.matches('.pk-pane input:not([type=checkbox]), .pk-pane textarea')) lastField = e.target; });
    el.addEventListener('input', e => {
      const t = e.target; const d = t.dataset;
      if (t === out && manual) { ctx.change(s => { s.override = { text: out.value, base: s.override?.base ?? ctx.model().generated, at: new Date().toISOString() }; }, true); return soon(renderOut); }
      if (t.classList.contains('pk-title')) { ctx.change(s => { s.title = t.value; }, true); return; }
      if (d.tpl) { ctx.change(s => { s.tpl = { ...(s.tpl || {}), [d.tpl]: t.value }; if (d.tpl === 'intro') delete s.intro; if (d.tpl === 'outro') delete s.outro; }, true); return soon(renderOut); }
      if (d.fhead) { ctx.setFrame(d.fhead, { promptHead: t.value }); return soon(renderOut); }
      if (d.xtitle || d.xtext) { const id = d.xtitle || d.xtext; ctx.change(s => { const x = (s.extra || []).find(y => y.id === id); if (x) x[d.xtitle ? 'title' : 'text'] = t.value; }, true); return soon(renderOut); }
      if (d.lbl) { ctx.setSource(d.lbl, { label: t.value }); return soon(renderOut); }
      if (d.optp) { const [id, i] = d.optp.split(':'); ctx.setSource(id, { optP: [+i, t.value] }); return soon(renderOut); }
    });
    el.addEventListener('change', e => {
      const t = e.target; const d = t.dataset;
      if (d.on) { ctx.change(s => { s.off = { ...(s.off || {}) }; if (t.checked) delete s.off[d.on]; else s.off[d.on] = true; }); return render(); }
      if (d.fnohead) { ctx.setFrame(d.fnohead, { promptNoHead: t.checked }); return render(); }
      if (d.inc) { ctx.setSource(d.inc, { include: t.checked }); return render(); }
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('button, [data-tab], b[data-open]'); if (!b) return;
      const d = b.dataset;
      if (d.close !== undefined) return close();
      if (d.tab) { tab = d.tab; return render(); }
      if (d.ins) { e.preventDefault(); if (lastField && el.contains(lastField)) insertAtCursor(lastField, d.ins); else { try { await navigator.clipboard.writeText(d.ins); toast(`${d.ins} kopiert – in ein Textfeld einfügen`); } catch { /* egal */ } } return; }
      if (d.open) { open.has(d.open) ? open.delete(d.open) : open.add(d.open); return render(); }
      if (d.up || d.down) { const k = +(d.up ?? d.down); const ord = ctx.model().order; const j = d.up ? k - 1 : k + 1; [ord[k], ord[j]] = [ord[j], ord[k]]; ctx.change(s => { s.order = ord; }); return render(); }
      if (d.style) { ctx.change(s => { s.style = d.style; }); return render(); }
      if (d.reset) { ctx.change(s => { const tp = { ...(s.tpl || {}) }; delete tp[d.reset]; s.tpl = tp; if (d.reset === 'intro') delete s.intro; if (d.reset === 'outro') delete s.outro; }); return render(); }
      if (d.savedef !== undefined) { await ctx.saveDefaults(); return toast('Gespeichert – neue Prompts dieser Art übernehmen diese Formulierungen'); }
      if (d.resetall !== undefined) { if (!confirm('Alle Formulierungen, Reihenfolge und Format dieses Prompts zurücksetzen?')) return; ctx.change(s => { delete s.tpl; delete s.order; delete s.off; delete s.intro; delete s.outro; delete s.style; }); return render(); }
      if (d.xadd !== undefined) { const id = Math.random().toString(36).slice(2, 9); ctx.change(s => { s.extra = [...(s.extra || []), { id, title: 'Eigener Abschnitt', text: '' }]; }); open.add('x:' + id); return render(); }
      if (d.xdel) { ctx.change(s => { s.extra = (s.extra || []).filter(x => x.id !== d.xdel); s.order = (s.order || []).filter(k => k !== 'x:' + d.xdel); }); return render(); }
      if (d.fadd !== undefined) { const ok = await ctx.addFrame(); if (ok) render(); return; }
      if (d.fnew !== undefined) { const id = await ctx.newSectionFrame(); if (id) { open.add('f:' + id); render(); } return; }
      if (d.fremove) { ctx.setFrame(d.fremove, { promptId: null }); return render(); }
      if (d.fblock) { await ctx.blockInto(d.fblock); return render(); }
      if (d.fly) { close(); return ctx.flyTo(d.fly); }
      if (d.eblock) { await ctx.editBlock(d.eblock); return render(); }
      if (d.manual !== undefined) { manual = !manual; if (manual) { out.focus(); toast('Jetzt frei bearbeiten – die Fassung wird beim Prompt gespeichert'); } return renderOut(); }
      if (d.ovreset !== undefined) { manual = false; ctx.change(s => { delete s.override; }); return render(); }
      if (d.ovdiff !== undefined) { const m = ctx.model(); const box = h(`<div class="modal-backdrop"><div class="modal pk-diffm"><h3>Automatisch erzeugt ↔ deine Fassung</h3><p class="muted small">Rot = nur im automatischen Text, grün = nur in deiner Fassung.</p>${diffHTML(m.generated, m.text)}<div class="modal-actions"><span class="grow"></span><button class="btn primary" data-x>Schließen</button></div></div></div>`); $('[data-x]', box).onclick = () => box.remove(); box.addEventListener('mousedown', ev => { if (ev.target === box) box.remove(); }); $('#modal-root').appendChild(box); return; }
      const txt = ctx.model().text;
      if (d.copy !== undefined) { await ctx.copy(txt); return tab === 'hist' && render(); }
      if (d.claude !== undefined) return ctx.openClaude(txt);
      if (d.dl !== undefined) return ctx.download(txt);
      if (d.ai !== undefined) { b.disabled = true; b.textContent = '✨ KI arbeitet …'; const r = await ctx.aiImprove(txt); aiResult = r || aiResult; return render(); }
      if (d.aiuse !== undefined && aiResult) { const gen = ctx.model().generated; ctx.change(s => { s.override = { text: aiResult, base: gen, at: new Date().toISOString(), ai: true }; }); aiResult = null; return render(); }
      if (d.aicopy !== undefined && aiResult) return ctx.copy(aiResult, false);
      const hs = [...(ctx.sum.history || [])].reverse();
      if (d.hcopy) return ctx.copy(hs[+d.hcopy].text, false);
      if (d.hdiff) { const box = $(`[data-hbox="${d.hdiff}"]`, el); box.innerHTML = box.innerHTML ? '' : `<p class="muted small">Rot = damals, grün = jetzt.</p>${diffHTML(hs[+d.hdiff].text, txt)}`; return; }
      if (d.huse) { const gen = ctx.model().generated; const old = hs[+d.huse].text; ctx.change(s => { s.override = { text: old, base: gen, at: new Date().toISOString() }; }); toast('Als manuelle Fassung wiederhergestellt'); return render(); }
    });
    $('#modal-root').appendChild(el); render();
    return { refresh: render };
  }

  return { MODES, SECTIONS, FIELDS, STYLES, FMTS, defaults, order, modeLabel, fill, resolveVars, norm, assemble, blockLines, headLine, stats, lint, diffLines, diffHTML,
    SNIPPETS, allSnippets, saveSnippet, pickSnippet, newPromptDialog, editBlock, openStudio, fmtN };
})();
