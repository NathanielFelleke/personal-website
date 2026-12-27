// Piano Hero in small: 96 by 16 lights over three octaves of keys, stepped and colored the way the program on the real one did it.
//   piano.fall(messages, steps)     what that program lights, step by step; no page needed
//   piano.read(bytes)               the notes in a MIDI file; piano.plan(notes) what the lights and keys do for them
//   piano.start(element, file)      wires up the copy on the page; nothing moves or sounds before you press Play
// It is seen on a piano in three dimensions (upright.js), or flat, for reading the notes. Both show the same step of the same run.
// The program is on the class site: https://fab.cba.mit.edu/classes/863.24/people/NathanielGFelleke/final.html
const piano = (() => {
  // The lights of every key: MIDI note -> first and last column, and 1 for a white key. 48 is C3, 84 is C6. The lights are 6 mm apart, a white
  // key is 23.5 mm wide and a black one 11, so every light goes to the key under its middle, seen at the back, where the black keys are. That
  // makes two or three for a white key and two for a black one, and no two keys share one. The panels are 193.04 mm apart and their middle is
  // between F4 and G4, as in tools/piano-rig.mjs. The few lights left over at each end belong to keys outside the three octaves.
  const COLUMNS = (() => {
    const white = n => Math.floor(n / 12) * 7 + [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6][n % 12], black = n => [1, 3, 6, 8, 10].includes(n % 12), left = n => (white(n + black(n)) - white(67)) * 23.5 + (black(n) ? -5.5 : black(n - 1) ? 5.5 : 0), out = {};
    for (let c = 0; c < 96; c++) { const x = (Math.floor(c / 32) - 1) * 193.04 + (c % 32 - 15.5) * 6; for (let n = 48; n <= 84; n++) if (x >= left(n) && x < left(n + 1)) (out[n] ??= [c, c, +!black(n)])[1] = c; }
    for (let n = 49; n <= 84; n++) if (out[n][0] === out[n][1]) { out[n][0]--; out[n - 1][1]--; } // C#5 comes out with one: C5, which has three, gives it another
    return out;
  })();
  const ROWS = 16, INTERVAL = 250, PATIENCE = 100; // ms: a step is due after 0.25 s, and he waits up to 0.1 s for a message

  // His main loop, run ahead of time. A message is [ms, note, hand, on]; the right hand is MIDI channel 0. Every step is
  // { at, right, left, low }: for each hand the notes in each row, and in low the ones that have no lights.
  // Two things come out of the loop and are on his video too. Waiting for a message holds a step up, so it takes about 0.3 s
  // and not 0.25. And the top row is the list of keys itself, not a copy, so a new note lights two rows at once.
  function fall(messages, steps = 1e4) {
    const held = { right: [], left: [], low: [] }, rows = Object.fromEntries(Object.keys(held).map(h => [h, Array.from({ length: ROWS }, () => [])])), out = [];
    let t = 0, last = 0, next = 0;
    while (out.length < steps && (next < messages.length || Object.values(rows).flat(2).length)) {
      if (t - last >= INTERVAL) {
        for (const h in held) { for (let i = ROWS - 1; i > 0; i--) rows[h][i] = [...rows[h][i - 1]]; rows[h][0] = held[h]; }
        out.push({ at: t, ...Object.fromEntries(Object.entries(rows).map(([h, r]) => [h, r.map(l => [...l])])) }); last = t;
      }
      const m = messages[next];
      if (!m || m[0] > t + PATIENCE) { t += PATIENCE; continue; }
      t = Math.max(t, m[0]); next++;
      const list = held[m[1] in COLUMNS ? m[2] : 'low'];
      if (m[3]) list.push(m[1]); else list.splice(list.indexOf(m[1]), 1);
    }
    return out;
  }
  // The color of every light at one step, y for yellow or c for cyan. His program gives the right hand's black keys the left hand's color.
  function lights(step) {
    const out = Array.from({ length: ROWS }, () => Array(96).fill(''));
    for (let j = 0; j < ROWS; j++) for (const h of ['left', 'right']) for (const n of step[h][j]) { const [a, b, white] = COLUMNS[n]; out[j].fill(h === 'right' && white ? 'y' : 'c', a, b + 1); }
    return out;
  }

  // The first eight bars of Für Elise as Beethoven wrote them (WoO 59), a word for every sixteenth: - holds a note, . is a rest.
  const TUNE = {
    right: 'E5 D#5  E5 D#5 E5 B4 D5 C5  A4 - . C4 E4 A4  B4 - . E4 G#4 B4  C5 - . E4 E5 D#5  E5 D#5 E5 B4 D5 C5  A4 - . C4 E4 A4  B4 - . E4 C5 B4  A4 - - -',
    left: '. .  . . . . . .  A2 E3 A3 . . .  E2 E3 G#3 . . .  A2 E3 A3 . . .  . . . . . .  A2 E3 A3 . . .  E2 E3 G#3 . . .  A2 E3 A3 -',
  };
  const midi = name => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[name[0]] + name.includes('#') + 12 * (+name.at(-1) + 1);
  function stream(sixteenth) { // the messages his computer would send, a sixteenth in ms
    const out = [];
    for (const [hand, words] of Object.entries(TUNE)) {
      const list = words.split(/\s+/); let on = null;
      [...list, '.'].forEach((w, i) => { if (w === '-') return; const at = 450 + i * sixteenth; if (on) out.push([at, on, hand, false]); on = w === '.' ? null : midi(w); if (on) out.push([at, on, hand, true]); });
    }
    return out.sort((a, b) => a[0] - b[0] || a[3] - b[3]);
  }
  // When each note is in the last row, right above its key: [note, hand, from, to] in ms.
  function keys(steps) {
    const out = [];
    for (const h of ['right', 'left', 'low']) { const down = new Map(); for (const s of steps) {
      const row = s[h][ROWS - 1]; for (const [n, k] of down) if (!row.includes(n)) { k[3] = s.at; down.delete(n); }
      for (const n of row) if (!down.has(n)) { const k = [n, h, s.at, s.at]; down.set(n, k); out.push(k); }
    } for (const k of down.values()) k[3] = steps.at(-1).at + INTERVAL; }
    return out;
  }

  // The keys that are down at one step, [note, color]: those whose lights are in the last row, in that row's color, and the ones that have no lights.
  const down = step => { if (step.keys) return step.keys; const row = lights(step)[ROWS - 1]; return [...[...step.left[ROWS - 1], ...step.right[ROWS - 1]].map(n => [n, row[COLUMNS[n][0]]]), ...step.low[ROWS - 1].map(n => [n, ''])]; };

  // --- a MIDI file of your own, read here and sent nowhere ---
  // Its notes, [note, hand, from, to, how loud], in ms from the first. Drums and what no piano has are left out, and so is what comes after
  // ten minutes or 10,000 notes. A file that stops short plays as far as it goes. As in his program one channel is the right hand; if
  // all is on one channel, the first track with notes is.
  const MOST = { bytes: 2e6, ms: 6e5, notes: 1e4 };
  function read(bytes) {
    const d = new DataView(bytes), name = at => at + 8 <= d.byteLength && String.fromCharCode(...new Uint8Array(bytes, at, 4)), found = [], tempo = [[0, 5e5]];
    if (name(0) !== 'MThd' || d.byteLength < 14) throw new Error('not MIDI');
    for (let at = 8 + d.getUint32(4), track = 0; name(at); track++) { const end = Math.min(d.byteLength, at + 8 + d.getUint32(at + 4)); if (name(at) === 'MTrk') events(at + 8, end, track); at = Math.max(end, at + 8); }
    function events(at, end, track) {
      let tick = 0, kind = 0; const held = new Map(), byte = () => { if (at >= end) throw new RangeError('the track stops short'); return d.getUint8(at++); }, long = () => { let v = 0, b; do { b = byte(); v = (v * 128 + (b & 127)) % 2 ** 28; } while (b & 128); return v; };
      const lift = id => { const n = held.get(id); if (n) { n.to = tick; held.delete(id); } };
      try { while (at < end) {
        tick += long(); let b = byte(); if (b < 128) { b = kind; at--; if (!b) throw new Error('no event'); }
        if (b === 255) { const what = byte(), size = long(); if (what === 81 && size === 3 && tempo.length < 1e4) tempo.push([tick, byte() * 65536 + byte() * 256 + byte() || 5e5]); else at += size; if (what === 47) break; continue; }
        if (b > 239) { const size = long(); at += size; continue; }
        kind = b; const note = byte() & 127, much = b >> 4 === 12 || b >> 4 === 13 ? 0 : byte() & 127, channel = b & 15, id = b >> 4 === 8 || b >> 4 === 9 ? channel * 128 + note : -1; if (id < 0) continue;
        lift(id); if (b >> 4 === 9 && much && channel !== 9 && note >= 21 && note <= 108) { const n = { note, track, channel, much, from: tick }; held.set(id, n); found.push(n); }
      } } catch {} // broken from here on
      for (const id of [...held.keys()]) lift(id);
    }
    // Ticks to ms, along the changes of tempo; or a fixed part of a second, in files made for film.
    const per = d.getUint16(12), film = per & 0x8000 ? 1000 / ((256 - (per >> 8)) * (per & 255) || 1) : 0, marks = []; if (!per) throw new Error('no time');
    for (const [tick, us] of tempo.sort((a, b) => a[0] - b[0])) { const was = marks.at(-1); marks.push([tick, was ? was[1] + (tick - was[0]) * was[2] : 0, us / 1000 / per]); }
    const ms = tick => { if (film) return tick * film; let i = 0, j = marks.length; while (j - i > 1) { const m = i + j >> 1; if (marks[m][0] <= tick) i = m; else j = m; } return marks[i][1] + (tick - marks[i][0]) * marks[i][2]; };
    found.sort((a, b) => a.from - b.from); const start = found.length ? ms(found[0].from) : 0, what = new Set(found.map(n => n.channel)).size > 1 ? 'channel' : 'track', right = found.reduce((m, n) => Math.min(m, n[what]), 99);
    return found.slice(0, MOST.notes).map(n => { const from = Math.round(ms(n.from) - start); return [n.note, n[what] === right ? 'right' : 'left', from, from + Math.max(60, Math.min(3e4, Math.round(ms(n.to) - ms(n.from)))), .25 + .7 * n.much / 127]; }).filter(n => n[2] < MOST.ms);
  }
  // The real one loses a note that is shorter than its step. Here each lights at least one square, and its key goes down on time.
  function plan(notes) {
    const cells = [], none = { right: [], left: [], low: [] }, wait = INTERVAL * (ROWS - 1) + 300, times = new Set(), change = new Map(), steps = [], sounding = new Map();
    for (const [n, hand, a, b] of notes) { for (let k = Math.floor(a / INTERVAL); k * INTERVAL < b; k++) (cells[k] ??= { right: [], left: [], low: [] })[n in COLUMNS ? hand : 'low'].push(n);
      for (const [at, by] of [[a + wait, 1], [b + wait, -1]]) { times.add(at); (change.get(at) ?? change.set(at, []).get(at)).push([n, hand, by]); } }
    for (let k = 0; k < cells.length + ROWS; k++) times.add(k * INTERVAL + 300); let k = -1, rows;
    for (const at of [...times].sort((a, b) => a - b)) {
      if (Math.floor((at - 300) / INTERVAL) !== k) { k = Math.floor((at - 300) / INTERVAL); rows = Object.fromEntries(Object.keys(none).map(h => [h, Array.from({ length: ROWS }, (_, j) => (cells[k - j] ?? none)[h])])); }
      for (const [n, hand, by] of change.get(at) ?? []) { const id = hand + n, was = sounding.get(id)?.[2] ?? 0; if (was + by > 0) sounding.set(id, [n, hand, was + by]); else sounding.delete(id); }
      steps.push({ at, ...rows, keys: [...sounding.values()].map(([n, hand]) => [n, n in COLUMNS ? hand === 'right' && COLUMNS[n][2] ? 'y' : 'c' : '']) });
    }
    return { steps, notes: notes.map(([n, hand, a, b, much]) => [n, hand, a + wait, b + wait, much]) };
  }
  const called = n => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);
  // What his window on the computer told him: how long it is, how far it goes, and what the lights will miss.
  function about(notes) {
    const all = notes.map(n => n[0]).sort((a, b) => a - b), miss = all.filter(n => !(n in COLUMNS)).length, s = Math.round(notes.reduce((m, n) => Math.max(m, n[3]), 0) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}, from ${called(all[0])} to ${called(all.at(-1))}. ${miss ? `${miss} of ${all.length} ${all.length === 1 ? 'note is' : 'notes are'} outside the three octaves: you hear them but see no light.` : 'All of it fits the three octaves.'}`;
  }

  // The lit squares as SVG, one unit a light. tools/piano.mjs draws the picture around them with the same function.
  const draw = colors => colors.flatMap((row, y) => row.map((c, x) => c && `<rect class="${c}" x="${x + .07}" y="${y + .07}" width=".86" height=".86" rx=".16"/>`)).join('');

  // --- the sound, all of it made here, no recordings ---
  // One key struck, as a piece of sound: up to 30 overtones a little sharper than whole multiples, as in a stiff string, missing the
  // eighth, where the hammer hits; each fades fast at first and then slowly, on two strings a hair apart; and the knock of the hammer.
  // The browser works it out in the background, once for each note.
  const RATE = 32000, voices = new Map(), voice = note => voices.get(note) ?? voices.set(note, strike(note)).get(note);
  function strike(note) {
    const f = 440 * 2 ** ((note - 69) / 12), stiff = 3.2e-4 * 2 ** ((note - 69) / 9) + 6e-5, dull = 1200 + 1500 * Math.max(0, Math.min(1, (69 - note) / 12)), long = Math.max(1.6, Math.min(6, 4.6 * 2 ** ((60 - note) / 26))), audio = new OfflineAudioContext(1, RATE * long, RATE), out = audio.createGain();
    out.gain.setValueAtTime(1, long - .4); out.gain.linearRampToValueAtTime(0, long); out.connect(audio.destination);
    const parts = []; for (let n = 1; n <= 30; n++) {
      const at = f * n * Math.sqrt(1 + stiff * n * n); if (at > 9000) break; // how strong: the hammer's place, its soft felt, and a soundboard too small for the lowest tones
      parts.push([n, at, (Math.abs(Math.sin(Math.PI * n / 8)) + .03) / n ** .75 * Math.exp(-((at / dull) ** 1.3)) * at * at / (at * at + 95 * 95)]);
    }
    const all = Math.hypot(...parts.map(p => p[2]));
    for (const [n, at, much] of parts) for (const [share, last, off] of [[.79, .28, 0], [.21, 1.3, .00035 + .0002 * (n % 3)]]) {
      const o = audio.createOscillator(), g = audio.createGain(), ring = last * 2.1 * 2 ** ((60 - note) / 20) / (1 + at / 1500); o.frequency.value = at * (1 + off);
      g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.5 * share * much / all, .0015 + .5 / (at + 300)); g.gain.setTargetAtTime(0, .004, ring); o.connect(g).connect(out); o.start(); o.stop(long);
    }
    const felt = audio.createBuffer(1, RATE * .09, RATE), hiss = felt.getChannelData(0); let r = note; for (let i = 0; i < hiss.length; i++) { r = r * 16807 % 2147483647; hiss[i] = (r / 1073741823.5 - 1) * Math.exp(-i / RATE / .012); }
    for (const [type, at, q, much] of [['bandpass', Math.min(2600, 500 + f * 1.6), .8, .11], ['lowpass', 170, 1, .32]]) { const s = audio.createBufferSource(), b = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = felt; b.type = type; b.frequency.value = at; b.Q.value = q; g.gain.value = much; s.connect(b).connect(g).connect(out); s.start(); }
    return audio.startRendering();
  }
  // How much of its strength each note gets, so that many at once don't add up past what a loudspeaker can do. One or two keep all of
  // it; from then on a note gives way to the ones sounding with it, soft and loud alike, so a piece keeps its soft passages. A key
  // counts for less the longer it has rung, and a chord counts whole, though a hand never strikes it all in the same moment.
  const FADE = 600, HAND = 50; // ms
  function share(notes) {
    const turns = notes.flatMap(([, , a, b]) => [[a, 1], [b, -Math.exp((a - b) / FADE)]]).sort((p, q) => p[0] - q[0]), out = new Map(); let i = 0, many = 0, at = 0;
    for (const a of [...new Set(notes.map(n => n[2]))].sort((p, q) => p - q)) {
      for (; i < turns.length && turns[i][0] <= a + HAND; i++) { many = many * Math.exp((at - turns[i][0]) / FADE) + turns[i][1]; at = turns[i][0]; }
      out.set(a, Math.min(1, (2 / Math.max(1, many * Math.exp((at - a - HAND) / FADE))) ** .6));
    }
    return notes.map(([n, hand, a, b, much]) => [n, hand, a, b, much, out.get(a)]);
  }
  // Where the notes go: a little room around them, a brake for thick chords, and last a net: what would still pass the limit is turned
  // down just before it comes. A browser makes a compressor louder by itself; level takes that back, and half a decibel more. Returns
  // the way in; its meter, the last thing before the speaker, tells whether anything comes out. tools/loud-check.mjs measures how much.
  function room(audio) {
    const into = audio.createGain(), brake = audio.createDynamicsCompressor(), wet = audio.createGain(), echo = audio.createConvolver(), long = audio.sampleRate * 1.1, walls = audio.createBuffer(2, long, audio.sampleRate);
    for (const c of [0, 1]) { const d = walls.getChannelData(c); let r = 7 + c, soft = 0; for (let i = 0; i < long; i++) { r = r * 16807 % 2147483647; soft += (r / 1073741823.5 - 1 - soft) * .35; d[i] = soft * Math.exp(-i / audio.sampleRate / .19); } }
    echo.buffer = walls; wet.gain.value = .16; brake.threshold.value = -14; brake.ratio.value = 4; into.gain.value = 1.1; into.connect(brake); into.connect(echo).connect(wet).connect(brake);
    const net = audio.createDynamicsCompressor(), level = audio.createGain(); net.threshold.value = -1; net.knee.value = 0; net.ratio.value = 20; net.attack.value = .001; net.release.value = .15; level.gain.value = 10 ** (-(.6 * .95 + .5) / 20); const meter = into.meter = audio.createAnalyser(); meter.fftSize = 1024; brake.connect(net).connect(level).connect(meter).connect(audio.destination); return into;
  }
  // On an iPhone the ring switch silences what a page makes by itself. Safari lets a page ask otherwise (navigator.audioSession), but in a
  // frame inside another page it ignores that without a word, unless the frame may use the microphone (WebKit, DOMAudioSession.cpp). What
  // counts there too is a playing <audio> element, even one with nothing in it (MediaSessionManagerCocoa.mm). So this is half a second of
  // nothing, round and round, in the file itself; if a page's rules don't let it load that way, then as a blob; if neither, it stays out.
  const APPLE = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function nothing(rate) {
    const n = Math.round(rate / 2) * 2, d = new DataView(new ArrayBuffer(44 + n)), word = (at, s) => [...s].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
    word(0, 'RIFF'); d.setUint32(4, 36 + n, true); word(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); word(36, 'data'); d.setUint32(40, n, true); return new Uint8Array(d.buffer);
  }
  function hold(rate) { // go() starts it, in a tap; pause() rests it, and go() then needs no tap; free() lets go of it for good
    const wav = nothing(rate), it = document.createElement('audio'); let blob = null; it.loop = true; it.preload = 'auto'; it.disableRemotePlayback = true; it.setAttribute('x-webkit-airplay', 'deny');
    let text = ''; for (let i = 0; i < wav.length; i += 8192) text += String.fromCharCode(...wav.subarray(i, i + 8192));
    it.onerror = () => { if (!blob) { blob = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })); it.src = blob; it.play()?.catch(() => {}); } };
    it.src = 'data:audio/wav;base64,' + btoa(text); return { go() { if (it.paused) it.play()?.catch(() => {}); }, pause: () => it.pause(), free() { it.onerror = null; it.pause(); it.removeAttribute('src'); it.load(); if (blob) URL.revokeObjectURL(blob); } };
  }
  // Plays a voice at a time, for as long as the key is down; then the damper falls on it. loud is from 0 to 1, and soft is also duller.
  function sound(audio, into, buffer, note, at, held, loud, part = 1) {
    const s = audio.createBufferSource(), felt = audio.createBiquadFilter(), g = audio.createGain(), side = audio.createStereoPanner?.() ?? audio.createGain(); s.buffer = buffer;
    felt.type = 'lowpass'; felt.Q.value = .4; felt.frequency.value = 900 + 9000 * loud * loud; g.gain.setValueAtTime(loud ** 1.5 * part, at); if (side.pan) side.pan.value = Math.max(-.6, Math.min(.6, (note - 64) / 50));
    const up = at + held; g.gain.setTargetAtTime(0, up, note > 88 ? .5 : .05 + .07 * 2 ** ((48 - note) / 24)); s.connect(felt).connect(g).connect(side).connect(into); s.start(at); s.stop(up + 1); return s;
  }

  // What there is to play: the steps of the lights and the notes, [note, hand, from, to, how loud, its share], from the first to the last.
  function piece(sixteenth, own) {
    if (own) { const { steps, notes } = plan(own.map(([n, hand, a, b, much]) => [n, hand, a * sixteenth / 300, b * sixteenth / 300, much])); return { steps, notes: share(notes) }; }
    const steps = fall(stream(sixteenth)); return { steps, notes: share(keys(steps).map(([n, hand, a, b]) => [n, hand, a, b, hand === 'right' ? .75 : .55]).sort((a, b) => a[2] - b[2])) };
  }

  let told = false; try { told = !!sessionStorage.ring; } catch {} // whether this visitor has read about the ring switch
  const REST = 26; // the step you see before anything plays, 0.3 s each
  function start(el, file = path => path) {
    const lit = el.querySelector('.piano-lights'), wait = el.querySelector('.piano-wait'), play = el.querySelector('.piano-play'), pace = [...el.querySelectorAll('[data-sixteenth]')], looks = [...el.querySelectorAll('[data-look]')], canvas = el.querySelector('canvas'), quiet = el.querySelector('.piano-sound'), mute = el.querySelector('.piano-mute');
    const key = new Map([...el.querySelectorAll('[data-note]')].map(k => [+k.dataset.note, k])), made = {}; let rest = fall(stream(300), REST + 1)[REST], own = null; const elise = rest, dark = Array(ROWS).fill([]);
    let run = null, step = rest, solid = null, look = 'piano', loud = true;
    function show(now = step) { // now is null while the lights are still dark
      step = now; const colors = now ? lights(now) : dark, keys = now ? down(now) : [];
      if (look !== 'flat' && canvas.isConnected) { solid?.light(colors, keys); return; }
      lit.innerHTML = draw(colors); for (const [n, k] of key) k.setAttribute('class', keys.find(d => d[0] === n)?.[1] ?? '');
    }
    function see(name) { // one of the three ways to look at it
      look = name; looks.forEach(b => b.setAttribute('aria-pressed', b.dataset.look === name)); el.classList.toggle('solid', name !== 'flat');
      show(); if (name !== 'flat') solid?.look(name);
    }
    const flat = () => { see('flat'); looks[0].parentElement.remove(); canvas.remove(); }; // no WebGL, or no file: the flat picture is there anyway
    el.classList.add('solid'); looks.forEach(b => b.addEventListener('click', () => { // the flat picture is lower, but the button stays under your finger
      const at = b.getBoundingClientRect().top; see(b.dataset.look); scrollBy({ top: b.getBoundingClientRect().top - at, behavior: 'instant' });
    }));
    canvas.addEventListener('webglcontextlost', () => { if (canvas.isConnected) flat(); });
    (async () => upright(canvas, file(el.dataset.rig)))().then(it => { solid = it; show(); if (look !== 'flat') it.look(look); }).catch(flat); // also when upright.js never came
    // Sound. A tap on Play or on the switch opens it, which is what a phone wants to see before it lets a page be heard. An iPhone is asked
    // in both ways it knows to play with the ring switch off, as a music app does.
    const Audio = window.AudioContext ?? window.webkitAudioContext; if (!Audio || !window.OfflineAudioContext) { loud = false; quiet.disabled = true; quiet.setAttribute('aria-checked', false); quiet.lastChild.textContent = 'This browser can’t make the sound'; }
    function open() {
      try { navigator.audioSession.type = 'playback'; } catch {}
      try { const audio = run.audio = new Audio(); run.into = room(audio); run.held = APPLE ? hold(audio.sampleRate) : null; run.held?.go(); audio.resume()?.catch?.(() => {}); } catch { run.audio = null; } // no sound card: the lights still fall
    }
    function hush(run) { const { audio, into, held } = run; if (!audio) return; run.audio = run.held = null; into.gain.setTargetAtTime(0, audio.currentTime, .02); setTimeout(() => { audio.close(); held?.free(); }, 120); try { navigator.audioSession.type = 'auto'; } catch {} }
    quiet.addEventListener('click', () => { loud = !loud; quiet.setAttribute('aria-checked', loud); quiet.lastChild.textContent = loud ? 'Sound on' : 'Sound off'; if (run) loud ? open() : hush(run); });
    // Is it heard? The page can tell that nothing comes out, a second after a note should have sounded; then it says so. A ring switch it can't
    // see, so on an iPhone it says it once anyway, the first time something plays, for ten seconds or until a tap. A tap on the line starts
    // the sound anew, at the same place in the piece. With no way to the speaker at all it says so at once.
    function listen(me, t, due) {
      if (!me.audio) { mute.hidden = !loud; return; } const wave = listen.wave ??= new Float32Array(1024);
      if (me.audio !== me.known) { me.known = me.audio; me.heard = false; me.since = Math.max(t, due ?? Infinity); }
      if (!me.heard && me.audio.state === 'running') { me.into.meter.getFloatTimeDomainData(wave); me.heard = wave.some(v => Math.abs(v) > 1e-4); }
      const late = t - me.since; if (late > 1000 && me.heard && APPLE && !told) { told = me.telling = true; try { sessionStorage.ring = 1; } catch {} } // no storage in a sandbox
      if (late > 11000) me.telling = false; mute.hidden = !(late > 1000 && (!me.heard || me.telling));
    }
    mute.textContent = APPLE ? 'No sound? Check the ring switch, then tap here.' : 'No sound yet. Tap here to try again.';
    mute.addEventListener('click', () => { mute.hidden = true; if (!run) return; run.telling = false; const { held, audio } = run; held?.free(); audio?.close(); open(); });
    function stop() {
      if (!run) return; cancelAnimationFrame(run.frame); hush(run); run = null;
      show(rest); wait.textContent = ''; mute.hidden = true; play.textContent = play.dataset.play; removeEventListener('visibilitychange', stop, true);
    }
    function begin() {
      const me = run = { audio: null, frame: 0 }; if (loud) open();
      play.textContent = play.dataset.stop; show(null); addEventListener('visibilitychange', stop, true);
      const sixteenth = +pace.find(b => b.getAttribute('aria-pressed') === 'true').dataset.sixteenth, { steps, notes } = made[sixteenth] ??= piece(sixteenth, own), first = notes[0][2];
      wait.textContent = wait.dataset.wait; // true to the real one: a note is seen long before it is played
      const from = performance.now() + 60, pitches = [...new Set(notes.map(k => k[0]))]; let i = -1, next = 0; const end = steps.at(-1).at + 900;
      warm(pitches, () => run === me && loud); // while the first notes fall, in the order they are needed
      const ring = ([n, , a, b, much, part]) => voice(n).then(buffer => { const t = Math.max(a, performance.now() - from); if (run === me && me.audio && t < b) sound(me.audio, me.into, buffer, n, me.audio.currentTime + Math.max(0, a - performance.now() + from) / 1000, (b - t) / 1000, much, part); }).catch(() => {}); // a slow phone may have it late: then it sounds for what is left of it
      (function tick() {
        if (run !== me) return; if (!el.isConnected) { stop(); return; }
        const t = performance.now() - from; let j = i; while (j + 1 < steps.length && steps[j + 1].at <= t) j++;
        if (t >= first - 900 && wait.textContent) wait.textContent = ''; // before the left hand's lights come down behind it
        if (j !== i) { i = j; show(steps[i]); }
        while (next < notes.length && notes[next][2] < t + 300) { if (me.audio) ring(notes[next]); next++; }
        listen(me, t, notes[next]?.[2]);
        if (t > end) stop(); else me.frame = requestAnimationFrame(tick);
      })();
    }
    // Your own file: chosen, or dropped anywhere on the piano. Anything wrong with it is said in the same line, and the piece stays.
    const mine = el.querySelector('.piano-own'), pick = el.querySelector('.piano-own input'), back = el.querySelector('.piano-own button'), says = el.querySelector('.piano-own span'), promise = says.textContent, title = el.querySelector('.piano-piece b'), facts = el.querySelector('.piano-piece span'), first = [title.textContent, facts.textContent, play.dataset.play]; let last = 0;
    function put(notes, [name, more, button]) { stop(); own = notes; for (const k in made) delete made[k]; if (own) made[300] = piece(300, own); rest = own ? made[300].steps.find(s => s.keys.length) : elise; title.textContent = name; facts.textContent = more; play.textContent = play.dataset.play = button; back.hidden = !own; says.textContent = promise; show(rest); }
    async function take(file) {
      if (!file) return; const turn = ++last;
      try {
        if (file.size > MOST.bytes) throw 'That file is over 2 MB, too big for this page.';
        const notes = read(await file.arrayBuffer()); if (turn !== last) return; if (!notes.length) throw 'There are no piano notes in that file.';
        put(notes, [file.name.replace(/\.midi?$/i, ''), about(notes), 'Play your file']);
      } catch (e) { if (turn === last) says.textContent = typeof e === 'string' ? e : 'That is not a MIDI file.'; }
    }
    pick.addEventListener('change', () => { take(pick.files[0]); pick.value = ''; }); back.addEventListener('click', () => { last++; put(null, first); play.focus({ preventScroll: true }); });
    const over = on => e => { if (![...e.dataTransfer?.types ?? []].includes('Files')) return; e.preventDefault(); mine.classList.toggle('over', on); if (e.type === 'drop') take(e.dataTransfer.files[0]); };
    el.addEventListener('dragover', over(true)); el.addEventListener('dragleave', over(false)); el.addEventListener('drop', over(false));

    // The voices of the first few notes are made as soon as the piano comes into view, so that a slow phone has them when you press Play.
    async function warm(pitches, still = () => true) { try { for (const n of pitches) { if (!still()) return; await voice(n); } } catch {} }
    if (window.OfflineAudioContext && window.IntersectionObserver) new IntersectionObserver((es, me) => { if (es.at(-1).isIntersecting) { me.disconnect(); warm(new Set((made[300] ??= piece(300, own)).notes.map(k => k[0])), () => el.isConnected); } }).observe(el);
    play.addEventListener('click', () => run ? stop() : begin());
    pace.forEach(b => b.addEventListener('click', () => { const on = !!run; stop(); pace.forEach(o => o.setAttribute('aria-pressed', o === b)); if (on) begin(); }));
  }

  return { APPLE, hold, COLUMNS, ROWS, INTERVAL, PATIENCE, REST, fall, lights, down, read, plan, about, stream, keys, draw, piece, voice, room, sound, start };
})();
