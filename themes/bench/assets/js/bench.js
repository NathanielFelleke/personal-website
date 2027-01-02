// The parts of the site that work: the turntable, the spinning displays, the number generator, the LED panel and the photo viewer.
// site.start(root) wires up everything inside root; it is called once for the page.
const site = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const file = path => window.FILES?.[path] ?? path; // the one-file preview keeps its pictures in FILES

  const center = b => { const row = b.closest('.spin-pick'); row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); }; // a pressed button, to the middle of its row

  // Whether you come to this page with thing in view, more than half of it. Reload and Back put you where you were, and the browser has
  // done that when everything is loaded. A page that it made ready before you tapped the link waits here until you see it. (A page that it
  // kept, Back finds as you left it: nothing of this runs again.)
  async function arrive(thing) {
    if (document.prerendering) await new Promise(r => document.addEventListener('prerenderingchange', r, { once: true }));
    if (!/reload|back/.test(performance.getEntriesByType('navigation')[0]?.type)) return true;
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', () => setTimeout(r), { once: true }));
    const r = thing.getBoundingClientRect(); return r.top + r.height / 2 > 0;
  }

  // --- turntable ---
  // The clip of the display, cut into 37 slices of one turn. A slice is lit when the panel passes it and
  // then fades, as it does in your eye: slow shows single slices, fast shows the whole ship.
  function turntable(el, root) {
    const canvas = el.querySelector('canvas'), grip = el.querySelector('.turn-grip'), hold = root.querySelector('#hold');
    const ctx = canvas.getContext('2d'), N = +el.dataset.count, cols = +el.dataset.cols, rows = +el.dataset.rows;
    const TURN = 760, FULL = N / TURN;       // ms for a full-speed turn; slices per ms
    const sheet = new Image(), lit = new Float64Array(N).fill(-1e9);
    let at = 4, speed = 0, target = 0, clock = 0, last = 0, held = null, seen = true, frame = 0;

    const draw = (i, alpha) => {
      const w = sheet.naturalWidth / cols, h = sheet.naturalHeight / rows;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sheet, (i % cols) * w + 1, Math.floor(i / cols) * h + 1, w - 2, h - 2, 0, 0, canvas.width, canvas.height); // 1 px in, so the next slice doesn't show at the edge
    };
    function paint() {
      const here = ((Math.floor(at) % N) + N) % N, keep = hold ? +hold.value : 0;
      const fade = 320 + 880 * Math.min(1, Math.abs(speed) / FULL); // ms; longer at speed, so the ship holds steady
      ctx.globalCompositeOperation = 'source-over'; draw(N, 1);
      ctx.globalCompositeOperation = 'lighten';
      for (let i = 0; i < N; i++) {
        const behind = (here - i + N) % N;
        const a = i === here ? 1 : hold ? Math.max(0, Math.min(1, (keep - behind) / Math.max(1, keep * .4))) : Math.exp((lit[i] - clock) / fade);
        if (keep === N) draw(i, 1); else if (a > .03) draw(i, a);
      }
      const deg = Math.round(here / N * 360);
      grip.setAttribute('aria-valuenow', deg); grip.setAttribute('aria-valuetext', deg + ' degrees');
    }
    function turn(by) { // light every slice the panel passes on the way
      const from = Math.floor(at); at += by; const to = Math.floor(at), dir = Math.sign(by) || 1;
      for (let i = from; i !== to + dir && Math.abs(i - from) <= N; i += dir) lit[((i % N) + N) % N] = clock;
    }
    function tick(now) {
      if (!el.isConnected) return;
      frame = 0;
      const dt = Math.min(60, now - last || 16); last = now; clock += dt;
      if (!held) { speed += (target - speed) * Math.min(1, dt / 900); turn(speed * dt); }
      paint();
      if (seen && (held || speed || !hold)) next();
    }
    const next = () => { if (!frame && seen) frame = requestAnimationFrame(tick); };

    sheet.onload = () => {
      if (calm.matches) { lit.fill(0); if (hold) hold.value = N; paint(); return; }
      if (hold) { speed = target = N / 5200; next(); return; }
      speed = target = N / 4200;                        // slow enough at first to see the slices
      setTimeout(() => { if (!el.classList.contains('touched')) target = FULL; }, 2200);
      next();
    };
    sheet.onerror = () => [grip, el.querySelector('.turn-hint'), hold?.closest('.hold')].forEach(e => e?.remove()); // the photo stays, and nothing that would only seem to work
    sheet.src = file(el.dataset.frames);

    let lastX = 0, lastT = 0, throwing = 0, idle;
    grip.addEventListener('pointerdown', e => {
      grip.setPointerCapture(e.pointerId); held = e.pointerId; lastX = e.clientX; lastT = e.timeStamp; throwing = 0; speed = 0;
      el.classList.add('touched'); clearTimeout(idle); last = performance.now(); next();
    });
    grip.addEventListener('pointermove', e => {
      if (held !== e.pointerId || !sheet.complete) return;
      const by = (e.clientX - lastX) / el.clientWidth * N * .8, dt = Math.max(1, e.timeStamp - lastT);
      if (calm.matches) clock += dt;
      turn(by); throwing = throwing * .6 + by / dt * .4; lastX = e.clientX; lastT = e.timeStamp;
      if (calm.matches) paint();
    });
    const drop = e => {
      if (held !== e.pointerId) return;
      held = null; if (calm.matches) return;
      speed = target = throwing; idle = setTimeout(() => { target = hold ? N / 5200 : FULL; next(); }, 900); next();
    };
    grip.addEventListener('pointerup', drop); grip.addEventListener('pointercancel', drop);
    grip.addEventListener('keydown', e => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6 }[e.key];
      if (!by || !sheet.complete) return;
      e.preventDefault(); el.classList.add('touched'); clearTimeout(idle); speed = target = 0; clock += 120; turn(by); paint();
      if (!calm.matches) idle = setTimeout(() => { target = hold ? N / 5200 : FULL; next(); }, 2500);
    });
    hold?.addEventListener('input', () => { hold.setAttribute('aria-valuetext', hold.value + ' of ' + N + ' slices'); if (sheet.naturalWidth) paint(); });
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); if (sheet.complete && sheet.naturalWidth && !calm.matches) next(); }).observe(el);
  }

  // --- the display again, from the files that ran on it ---
  // 1,024 columns of light a turn, each at its own angle and distance from the shaft. The panel has two halves, so
  // half a turn draws everything. A column lights when a half passes it and then fades, as it does in your eye.
  // PLACE puts a point on the screen: view is the scale across and up, the lift and how far away you stand; eye is where
  // you have walked to, how high you look from and the brightness. The LEDs are on one side of the panel, so with the
  // machine in view (glass 0) a column lights only when that side passes it facing you, once a turn.
  const PLACE = `attribute vec3 a; uniform vec4 view; uniform vec3 eye;
    vec4 place(vec3 p) {
      float c = cos(eye.x), s = sin(eye.x), x = p.x * c - p.y * s, y = p.x * s + p.y * c, w = 1. + (y * cos(eye.y) - p.z * sin(eye.y)) / view.w;
      return vec4(x * view.x, (p.z * cos(eye.y) + y * sin(eye.y)) * view.y + view.z * w, 1.143 * w - .4286, w);
    }`;
  // Lit are the columns the panel passed since step wipe.x, in wipe.y steps; half_ is how many seconds half a turn takes. through is
  // the opening of the front page: both sides light, and longer, so that the light only rises while the motor runs up.
  const POINT = PLACE + `uniform vec2 wipe; uniform float at, half_, steady, size, old, glass, through; varying float b;
    void main() {
      float t = a.x * 6.2831853 / 1024.; gl_Position = place(vec3(a.y * cos(t), a.y * sin(t), a.z - 31.5)); float near = 1. / gl_Position.w;
      gl_PointSize = size * near;
      float swept = step(mod(a.x - wipe.x, 512.), wipe.y), ago = mod(at - a.x - 512. * step(cos(t + eye.x), 0.), 1024.) / 512. * half_, either = mod(ago, half_);
      b = mix(mix(mix(2.6 * exp(-ago / .16), max(exp(-either / .13), .035), glass), 1.35 * max(exp(-either / .25), .035), through), 1., steady) * mix(swept, 1. - swept, old) * eye.z * near;
    }`;
  const DOT = `precision mediump float; varying float b; uniform vec3 tint;
    void main() { float d = 1. - min(1., length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(mix(tint, vec3(1.), d * d) * smoothstep(0., .75, d) * b, 1); }`;
  const FLAT = 'precision mediump float; uniform vec4 color; void main() { gl_FragColor = color; }';

  // Columns a second. FAST is the motor: in the clip the panel goes 69 degrees from one frame to the next, at 30 frames a
  // second, which is 347 turns a minute.
  const FAST = 1024 * 347 / 60, SLOW = 512 / 1.5, CRAWL = 512 / 9;
  // The opening of the front page, in seconds: how long the whole machine stands there blank, how long the motor takes until the shape
  // stands in it, and how long that holds before you walk in.
  const BLANK = .5, RUNUP = 2, HOLD = 3;
  // The slider's speed at n, from 0 to 100, and the opening t seconds after it began: n is what the slider would say, and power how bright
  // the dots are. Before the panel turns its back to you it is only a blur, and its light shows from both sides (through).
  const motor = n => n > 0 ? CRAWL * (FAST / CRAWL) ** (n / 100) : 0, eased = x => { const s = Math.max(0, Math.min(1, x)); return s * s * (3 - 2 * s); };
  const opening = t => { const s = t - BLANK; return { n: s > 0 ? 100 * (1 - Math.exp(-s / .6)) : 0, power: eased((s + .08) / .16), through: eased((s - .2) / .45), over: s > RUNUP + HOLD }; };
  // How far the slices have run together at v columns a second, to a shape that stands (1). By then the panel itself has gone from
  // view: at 20 pictures a second it would soon make more than a quarter turn from one to the next, and seem to run backwards.
  const blend = v => Math.max(0, Math.min(1, (.4 - 512 / v) / .3)) ** 2;
  // The motor switched off at speed v, with the panel on column at: how many columns further it is after t seconds. It slows down
  // from v to a stop in STOP seconds, and the stretch it takes is a little longer than that needs, so that it ends on column to.
  const STOP = 2, wrap = n => (n % 1024 + 1024) % 1024;
  const rundown = (at, v, to) => {
    const short = Math.max(1, v) * STOP / 3, by = short + wrap(to - at - short);
    return t => { const s = Math.max(0, Math.min(1, t / STOP)); return 3 * short * s * (1 - s) ** 2 + by * s * s * (3 - 2 * s); };
  };

  // One canvas. show(scene) has the panel sweep a scene in and the last one out. A scene is { parts, turn, sway, hold }: parts
  // are lists of dots made with part(), [column, distance, height, ...]; turn(n, s), if there, hears how many turns and seconds
  // went by; with sway it swings either side of its front instead of going round; hold, if there, is where the camera stays.
  // wide, high and lift frame the canvas, in dots. speed(s) says how many columns a second the motor makes, s seconds after it was
  // last asked. At 0 the panel runs down and stands with its LEDs towards you, and the slice it stands on stays lit.
  // With rig, the file from which rig.js draws the machine, it begins in front of the whole machine, and see(false) and see(true) walk in and
  // back again. run(dt), if there is one, is the opening: what it says goes on until it says nothing, and there() hears when you have walked in.
  // All of that is so from the start, before any file is there. A file that comes late only adds what it holds: where you stand, how
  // fast it turns and what is in view belong to whoever looks, and nothing here changes them because something has loaded.
  // watch(step, columns a second) hears where the panel is.
  function display(canvas, { speed = () => FAST, wide = 80, high = 90, lift = 6.5, up: tilt = .3, rig: path, run, watch, there } = {}) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('no WebGL');
    const program = rig.program(gl), dots = program(POINT, DOT), lines = program(POINT, FLAT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enableVertexAttribArray(0);
    const part = (list, gain = 1, tint = [.34, .46, 1]) => {
      const p = { gain, tint, buffer: gl.createBuffer(), set(l) { gl.bindBuffer(gl.ARRAY_BUFFER, p.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.DYNAMIC_DRAW); p.count = l.length / 3; } };
      p.set(list); return p;
    };
    const ring = part(Array.from({ length: 65 }, (_, i) => [i * 16, 33, -2]).flat()), panel = part([]);

    const facing = az => wrap((.6 - az) * 512 / Math.PI); // where the LEDs look at you
    const FRONT = rig.FRONT + .16; // a little off the front, with the picture clear of the uprights
    let az = path ? FRONT : 4.7, up = tilt, held = null, hands = 0, drift = path ? 0 : .35, away = 170, rise = lift; // from there you see the bunny's side; hands: how often you have turned it
    let now = null, before = null, at = facing(az), v = SLOW, stop = null, from = 0, wiped = 0, last = 0, frame = 0, seen = true;
    let it = null, aim = path ? 1 : 0, back = aim, walk = null, sway = 0; // back: 0 the light alone, 1 the whole machine. aim: what you want to see. walk: where you came from, or true while the machine you want has yet to come
    let course = run, into = !!run, power = 1, through = 0; // the opening, while it runs; into: until you have walked in, too; power: how bright the dots are; through: 1 when its light shows through the back of the panel. The real one would hide it, and the slices would stand still for half a turn

    function paint() {
      if (calm.matches) v = speed(); // no movement, but the slider still shows single slices or the whole shape
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const k = into ? back ** 3 * (10 - 15 * back + 6 * back * back) : eased(back), px = Math.min(w / wide, h / high) ** (1 - k) * Math.min(w / 150, h / 270) ** k, view = [2 * px / w, 2 * px / h, 2 * (rise + (16 - rise) * k) * px / h, away + (500 - away) * k];
      const glass = into ? 1 - eased((back - .55) / .45) : 1 - k; // in the opening the panel turns to glass before the frame goes, or you would look at its dark back; else it fades with the frame, and the pane behind it can't be seen
      const pace = Math.max(2 * CRAWL, v), half = 512 / pace, steady = blend(pace); // never less than a slice stays lit, even when the panel stands
      gl.viewport(0, 0, w, h); gl.clearColor(.063, .063, .078, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const set = (p, gain, old) => {
        p.use; gl.uniform4f(p.view, ...view); gl.uniform3f(p.eye, az, up, gain); gl.uniform1f(p.glass, glass); gl.uniform1f(p.through, through); gl.uniform2f(p.wipe, from, wiped);
        gl.uniform1f(p.at, at); gl.uniform1f(p.half_, half); gl.uniform1f(p.steady, steady); gl.uniform1f(p.size, Math.max(2.5, px * 1.55)); gl.uniform1f(p.old, old);
      };
      const draw = (p, mode) => { gl.bindBuffer(gl.ARRAY_BUFFER, p.buffer); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(mode, 0, p.count); };
      const pane = gain => {
        const o = gain * (1 - k), a = gain * (1 - steady) * glass; set(lines, 1, 0); gl.uniform4f(lines.color, .2 * o, .21 * o, .26 * o, 1); if (o && !now?.hold) draw(ring, gl.LINE_STRIP);
        if (a) { // the panel itself, until it is a blur
          panel.set([at, 32, -.5, at, 32, 63.5, at + 512, 32, 63.5, at + 512, 32, -.5]);
          gl.uniform4f(lines.color, .05 * a, .055 * a, .075 * a, 1); draw(panel, gl.TRIANGLE_FAN);
          gl.uniform4f(lines.color, .4 * a, .42 * a, .5 * a, 1); draw(panel, gl.LINE_LOOP);
        }
      };
      const light = gain => {
        if (into) pane(gain);
        for (const [scene, old] of [[before, 1], [now, 0]]) if (scene && (!old || wiped < 512)) {
          const all = gain * power * Math.min(1, Math.max(.3, Math.sqrt(1500 / scene.parts.reduce((n, p) => n + p.count, 0))));
          for (const p of scene.parts) { set(dots, all * p.gain, old); gl.uniform3fv(dots.tint, p.tint); draw(p, gl.POINTS); }
        }
      };
      if (!into) pane(1); // before the machine, which covers it
      if (it && k) it.draw({ view, eye: [az, up], at, sweep: v / FAST, fade: k, clear: into ? glass * (1 - steady) : 0, gone: through, lit: steady * power, still: calm.matches, px, width: w }, light); else light(1);
      if (it && k) watch?.(it.since(at), v);
    }
    function settle(k) { // the camera goes to where the scene holds it, or back to its own distance
      const to = now?.hold; away += ((to?.away ?? 170) - away) * k; rise += ((to?.lift ?? lift) - rise) * k; if (!to) return;
      const by = (to.az - az) % (2 * Math.PI); az += (Math.abs(by) > Math.PI ? by - Math.sign(by) * 2 * Math.PI : by) * k; up += (to.up - up) * k; drift = 0;
    }
    function tick(time) {
      frame = 0;
      if (!canvas.isConnected) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
      const dt = Math.min(course ? .2 : .05, (time - last) / 1000 || .016); last = time; // the opening goes by the clock, so a slow phone doesn't take longer
      const lead = course?.(dt), to = it ? aim : 0; if (!lead) course = null; through = lead ? lead.through : through * Math.exp(-dt / .4); power = lead ? lead.power : Math.min(1, power + dt / .3);
      const drawn = wiped === 512, goal = lead ? motor(lead.n) : drawn ? speed() : Math.max(SLOW, speed());
      if (walk === true && it) { stop = null; drift = sway = 0; const by = (FRONT - az) % (2 * Math.PI); walk = [az, Math.abs(by) > Math.PI ? by - Math.sign(by) * 2 * Math.PI : by, back]; } // the short way round
      back = Math.max(0, Math.min(1, back + Math.sign(to - back) * Math.min(Math.abs(to - back), dt / 1.2)));
      if (into && !course && back === to) { into = false; there?.(); }
      if (walk?.length) { const q = 1 - (1 - back) / (1 - walk[2] || 1); az = walk[0] + walk[1] * q * q * (3 - 2 * q); if (back === 1) walk = null; }
      let by;
      if (goal) { stop = null; v = Math.max(CRAWL, v); v *= Math.exp(Math.log(goal / v) * Math.min(1, dt / (lead && drawn ? .05 : .45))); by = v * dt; }
      else if (lead) by = v = 0;
      else { stop ??= { t: 0, gone: rundown(at, v, facing(walk?.length ? FRONT : az + drift * 1.2)) }; by = stop.gone(stop.t + dt) - stop.gone(stop.t); stop.t += dt; v = by / dt; }
      at = wrap(at + by); wiped = Math.min(512, wiped + by); if (wiped >= 512) now?.turn?.(by / 1024, dt);
      settle(calm.matches ? 1 : 1 - Math.exp(-dt * 4));
      if (held === null && !walk?.length && !now?.hold) {
        const off = az - Math.PI / 2, front = Math.cos(off), side = Math.sin(off), K = .5; // a pendulum that settles at .7 either way, and hurries round from the back
        if (lead?.still) drift = 0; // one thing at a time: you stand still until you walk in
        else if (to || stop) { sway += dt; drift += (.05 * Math.cos(sway * .35) - drift) * Math.min(1, dt / 1.2); } // the machine stays in front of you, and so does a panel that stands
        else drift += now?.sway ? (drift * (K * (Math.max(0, front) - Math.cos(.7)) - drift * drift / 2) - K * (front < 0 ? Math.sign(side) || 1 : side)) * dt : (.35 - drift) * Math.min(1, dt / 1.2);
        az += drift * dt;
      }
      paint(); next();
    }
    const still = () => { // one picture, with everything that moved at its end
      frame = 0; if (!canvas.isConnected) return; if (walk && it) { az = FRONT; walk = null; at = facing(az); } // it may stand with its back to where you go
      if (course) at = facing(az); course = null; into = false; back = it ? aim : 0; wiped = 512; power = 1; through = 0; settle(1); paint(); if (!calm.matches || now?.hold) next();
    };
    const next = () => { if (frame || path && !now) return; if (calm.matches && !now?.hold) frame = requestAnimationFrame(still); else if (seen) frame = requestAnimationFrame(tick); }; // a game moves even with reduced motion: it was asked for

    let x = 0, y = 0, t = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); if (now?.hold) return; held = e.pointerId; x = e.clientX; y = e.clientY; t = e.timeStamp; drift = 0; walk = null; });
    canvas.addEventListener('pointermove', e => {
      if (held !== e.pointerId) return; hands++;
      const by = (e.clientX - x) / canvas.clientWidth * 4.5; az += by; drift = drift * .6 + by / Math.max(.004, (e.timeStamp - t) / 1000) * .4;
      if (e.pointerType === 'mouse') up = Math.max(-.1, Math.min(1.3, up + (e.clientY - y) / canvas.clientHeight * 2.5));
      x = e.clientX; y = e.clientY; t = e.timeStamp; next();
    });
    const drop = e => { if (held === e.pointerId) { held = null; drift = Math.max(-6, Math.min(6, drift)); } };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (!k || now?.hold) return;
      e.preventDefault(); hands++; walk = null; az += k[0]; up = Math.max(-.1, Math.min(1.3, up + k[1])); next();
    });
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); if (seen) next(); }).observe(canvas);
    new ResizeObserver(next).observe(canvas);

    const spot = e => { // where on the near side of the grid a pointer is, [x, z]
      const r = canvas.getBoundingClientRect(), px = Math.min(r.width / wide, r.height / high) / (1 - 22 / away);
      return [32 + (e.clientX - r.x - r.width / 2) / px, 32 - (e.clientY - r.y - r.height / 2) / px - rise * (1 - 22 / away) + 22 * Math.sin(up)];
    };
    // The first scene is all there at once when it stands in the machine, and turns as the slider says; without the machine it is the light
    // alone. since is how often you had turned the display when you picked the scene: who has turned it after that keeps the view.
    const show = (scene, since = hands) => {
      const whole = path && !now && it && aim; if (path && !now) { drift = 0; if (whole) { back = 1; walk = null; at = facing(az); last = performance.now(); } else { back = 0; course = null; } }
      if (scene.sway && !whole && (calm.matches ? since === hands : !now && !hands)) { az = Math.PI / 2 - (calm.matches ? .3 : .7); drift = 0; if (calm.matches) at = facing(az); }
      from = at % 512; wiped = calm.matches || whole ? 512 : 0; v = whole ? speed() : Math.min(now ? v : SLOW, SLOW); if (scene.hold) held = null; before = now; now = scene; next();
    };
    const load = () => rig(gl, program, PLACE, file(path)).then(r => { it = r; if (aim) next(); });
    function see(all) {
      aim = all ? 1 : 0; walk = all && (calm.matches || !now || back < 1) || null; // waits for the machine; whoever turns the display before that keeps the view
      next();
    }
    return { part, show, next, spot, load, see, hands: () => hands };
  }

  // Where the chip puts a point of the 64×64×64 grid, from its two tables (hdl/cartesian_to_cylindrical.sv): column() is the
  // step of the turn whose spot is nearest, distance() how far out. radii are the spots' own distances, one for each step.
  const chip = radii => {
    const spots = Array.from({ length: 1024 }, (_, i) => { const t = 2 * Math.PI * (1 - i / 1023) - Math.PI / 2; return [32 + radii[i] * Math.sin(t), 32 + radii[i] * Math.cos(t)]; }), near = [];
    const nearest = (x, y) => { let best = 0, d = 1e9; spots.forEach(([u, v], i) => { const e = (u - x) ** 2 + (v - y) ** 2; if (e < d) { d = e; best = i; } }); return best; };
    const column = (x, y) => near[y * 64 + x] ??= nearest(x, y), half = p => p < 32 ? 31 - p : p - 32, distance = (x, y) => Math.floor(Math.hypot(half(x), half(y)));
    return { column, distance, place(points) { // the dots that light up. A column has one distance, the last one written; past 31 nothing is.
      const columns = new Map(), out = [];
      for (const [x, y, z] of points) if (distance(x, y) < 32) { const c = column(x, y), it = columns.get(c) ?? { lit: new Set() }; it.far = distance(x, y); it.lit.add(z); columns.set(c, it); }
      for (const [c, { far, lit }] of columns) for (const z of lit) out.push(c, far, z);
      return out;
    } };
  };

  // A file of shapes, as tools/shapes.mjs packs them.
  const packs = {}, pack = path => packs[path] ??= (async () => {
    const url = file(path), inline = url.startsWith('data:'), got = inline || await rig.get(url); if (!inline && !got.ok) throw new Error(path + ': ' + got.status);
    const bytes = inline ? Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)) : new Uint8Array(await got.arrayBuffer());
    return {
      shape(n) { // the dots of shape n
        const out = [];
        for (let i = 0; i < 1024; i++) for (let z = 0; z < 64; z++) if (bytes[1024 + n * 8192 + i * 8 + (z >> 3)] >> (z & 7) & 1) out.push(i, bytes[i], z);
        return out;
      },
      place: chip(bytes).place,
    };
  })();

  // --- 3D Pong, only the rules ---
  // x runs across, y away from you and z up, in steps of the grid. The ball is the team's: one step each way every turn, back
  // at 14 and 50. But the near end is yours to guard and the far end the display's, and every hit makes it a bit quicker.
  const pong = {
    REACH: 10, TOP: 3,      // how far off the middle of a paddle the ball still hits it; the most steps the ball makes a turn
    SPEED: .9, MISS: 11,    // the display's paddle: steps a turn, and how far off the ball it may aim. Past REACH it misses.
    start: (seed = 1) => pong.serve({ score: [0, 0], you: [32, 32], it: [32, 32], seed }, 0),
    serve(g, to) { // from the middle, toward player `to`: 0 is you, 1 the display
      const r = pong.dice(g, 4);
      return { ...g, seed: r[4], ball: [24 + 16 * r[0], 32, 24 + 16 * r[1]], go: [r[2] < .5 ? -1 : 1, to ? 1 : -1, r[3] < .5 ? -1 : 1], miss: [0, 0], pace: 1, hits: 0, wait: 10 };
    },
    dice(g, n) { const out = []; let s = g.seed; for (let i = 0; i < n; i++) { s = s * 16807 % 2147483647; out.push(s / 2147483647); } return [...out, s]; }, // n numbers from 0 to 1, then the next seed
    winner: g => g.score.indexOf(5), // 0 you, 1 the display, -1 nobody yet
    step(g, turns, hand) { // the game `turns` later, with your paddle where your hand is
      for (g = { ...g, you: hand.map(p => Math.max(17, Math.min(47, p))) }; turns > 1e-9 && pong.winner(g) < 0; turns -= .25) g = pong.tick(g, Math.min(.25, turns));
      return g;
    },
    tick(g, t) {
      // its paddle goes after the ball when it comes, a little beside it, and never faster than this
      const aim = g.go[1] > 0 ? [g.ball[0] + g.miss[0], g.ball[2] + g.miss[1]] : [32, 32], it = g.it.map((p, i) => Math.max(17, Math.min(47, p + Math.max(-pong.SPEED * t, Math.min(pong.SPEED * t, aim[i] - p)))));
      if (g.wait > 0) return { ...g, it, wait: g.wait - t };
      const go = [...g.go], ball = g.ball.map((p, i) => p + go[i] * g.pace * t); g = { ...g, it, ball, go };
      for (const i of [0, 2]) if (ball[i] < 14 && go[i] < 0 || ball[i] > 50 && go[i] > 0) go[i] *= -1;
      const end = ball[1] < 14 && go[1] < 0 ? 0 : ball[1] > 50 && go[1] > 0 ? 1 : -1; if (end < 0) return g;
      const off = [ball[0] - [g.you, it][end][0], ball[2] - [g.you, it][end][1]];
      if (Math.abs(ball[1] - 32) < 20 && off.every(o => Math.abs(o) < pong.REACH)) { // a hit: the farther off the middle, the sharper it leaves
        const r = pong.dice(g, 2); go[1] *= -1; [0, 2].forEach((i, k) => { go[i] = Math.max(-1.4, Math.min(1.4, go[i] * .5 + off[k] / pong.REACH)); });
        return { ...g, seed: r[2], miss: [pong.MISS * (2 * r[0] - 1), pong.MISS * (2 * r[1] - 1)], pace: Math.min(pong.TOP, g.pace * 1.15), hits: g.hits + 1 };
      }
      if (Math.abs(ball[1] - 32) < 30) return g; // missed, and still flying out
      return pong.serve({ ...g, score: g.score.map((s, i) => s + (i !== end)) }, end);
    },
  };

  async function spin(el) {
    const canvas = el.querySelector('canvas'), still = el.querySelector('.spin-still'), slider = el.querySelector('#speed'), picks = [...el.querySelectorAll('[data-shape]')], score = el.querySelector('.spin-score'), again = score.querySelector('button');
    const modes = [...el.querySelectorAll('[data-see]')], flip = all => modes.forEach(o => o.setAttribute('aria-pressed', (o.dataset.see === 'machine') === all));
    const count = el.querySelector('.spin-count'); // the front page has none
    const whole = () => modes[1].getAttribute('aria-pressed') === 'true', tell = () => { el.classList.toggle('whole', live && whole()); describe(); }; // the step count and the picture's description follow the switch
    const look = all => { flip(all); tell(); screen.see(all); };
    const describe = () => canvas.setAttribute('aria-label', `${el.classList.contains('whole') ? 'The whole machine: a motor turns an LED panel inside an aluminum frame' : 'The spinning display'}, drawing ${on?.textContent ?? 'a shape'} in dots of light. Drag, or use the arrow keys, to ${on?.dataset.kind === 'pong' ? 'move your paddle' : 'walk around it'}.`);
    // On the project's own page it starts with the whole machine at full speed, every time, and Light is one tap away.
    // On the front page the motor starts by itself every time the page is loaded and you are at its top (opens): the whole machine stands
    // there blank, runs up, holds, and you walk in. Then the slider comes, and the word that you can turn it (bring). Turning the view,
    // which hint() below says, or pressing Light or Machine before that (take) gives you both at once; the motor still runs up to full
    // speed (runs), where the slider is. Only the slider sets another speed. A tap elsewhere or a scroll changes nothing.
    // A shape you pick before the machine is there shows at once, alone (light), whatever you have tapped before it. You have begun then, and
    // the machine only comes with its button; if you have pressed that already (asked), you walk to the machine when it is there.
    const front = 'open' in el.dataset; let opens = front, runs = front, ran = 0, there = false, live = false, asked = false; slider.value = 100; // there: the machine has loaded, or never will; live: the display shows something
    const bring = () => el.classList.remove('opening'), take = () => { opens = false; bring(); }, set = n => { slider.value = n; slider.dispatchEvent(new Event('input')); }; if (!front) bring();
    const light = () => { take(); runs = false; look(false); };
    const course = dt => {
      if (el.classList.contains('touched')) take(); if (!runs) return;
      const now = { ...opening(ran += dt), still: opens }; if (now.over) { runs = false; if (opens) look(false); opens = false; } return now;
    };
    const screen = display(canvas, { speed: () => motor(slider.value), rig: el.dataset.rig, run: front && !calm.matches ? course : null, watch: count && counter(count), there: bring });
    const shapes = pack(el.dataset.shapes);

    // The team's ball: 389 points that move one step each way every turn and head back past 14 and 50 (hdl/ball_simulation.sv and draw_ball.sv).
    const ROUND = []; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) if (x * x + y * y + z * z < 20.25) ROUND.push([x, y, z]);
    const ball = (place, at) => place(ROUND.map(p => p.map((q, i) => q + at[i])));
    function box({ shape, place }) {
      let at = [28, 24, 20], turns = 0; const go = [1, 1, 1], dots = screen.part(ball(place, at));
      return { parts: [screen.part(shape(5)), dots], turn(n) {
        if ((turns += n) < 1) return;
        turns %= 1; at = at.map((p, i) => { const q = p + go[i]; if (p < 14) go[i] = 1; else if (p > 50) go[i] = -1; return q; }); dots.set(ball(place, at));
      } };
    }
    // 3D Pong, which the real one had no wires left for. The same box and the same ball, looked at from behind your own paddle.
    // The square of dots around the walls and the patch on the floor show how far away the ball is.
    function table({ shape, place }) {
      const at = (x, y, z) => [64 - Math.round(y), Math.round(x), Math.round(z)], green = [.42, .72, .2];
      const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), side = span(10, 54);
      const square = y => side.flatMap(k => [at(k, y, 10), at(k, y, 54), at(10, y, k), at(54, y, k)]);
      const patch = (x, y) => ROUND.filter(p => !p[2]).map(p => at(x + p[0], y + p[1], 10));
      const EDGE = span(-7, 7).flatMap(k => [[k, -7], [k, 7], [-7, k], [7, k]]), MARK = [[0, -1], [0, 0], [0, 1]], FULL = span(-7, 7).flatMap(i => span(-7, 7).filter(k => k % 2).map(k => [i, k]));
      const paddle = (form, [x, z], y) => place(form.map(([i, k]) => at(Math.round(x) + i, y, Math.round(z) + k))), PLAIN = [.34, .46, 1];
      const dots = { box: screen.part(shape(5), .8), ball: screen.part([]), you: screen.part([], 1, green), it: screen.part([]), depth: screen.part([], .5), floor: screen.part([], .6) };
      const flash = (part, gain, tint = part.tint) => { part.gain = gain; part.tint = tint; };
      let g, hand, going; const keys = new Set();
      const draw = () => {
        const [x, y, z] = g.ball; dots.ball.set(ball(place, at(x, y, z))); dots.you.set(paddle([...EDGE, ...MARK], g.you, 10)); dots.it.set(paddle(FULL, g.it, 54));
        const inside = y > 11 && y < 53; dots.depth.set(inside ? place(square(y)) : []); dots.floor.set(inside ? place(patch(x, y)) : []);
      };
      const say = text => { if (score.dataset.text !== text) { score.dataset.text = text; score.firstElementChild.innerHTML = text; } };
      function begin(serve) { // without serve the ball waits until you move
        g = pong.start(1 + Math.floor(Math.random() * 2147483645)); hand = [32, 32]; going = serve; again.hidden = true; canvas.classList.add('playing');
        flash(dots.box, .8, PLAIN); draw(); say('Move the green paddle. First to 5 wins.');
      }
      const tally = () => `<b>You ${g.score[0]}</b> <b>Display ${g.score[1]}</b>`;
      function turn(n, s) { // the motor's 347 turns a minute make a slow game, so it gets 2.2 steps for each
        for (const [k, i, d] of [['ArrowLeft', 0, -1], ['ArrowRight', 0, 1], ['ArrowUp', 1, 1], ['ArrowDown', 1, -1]]) if (keys.has(k)) hand[i] += d * 48 * s;
        hand = hand.map(p => Math.max(17, Math.min(47, p)));
        const before = g; g = going ? pong.step(g, n * 2.2, hand) : { ...g, you: hand }; draw();
        for (const k of ['you', 'it']) dots[k].gain = Math.max(1, dots[k].gain - 5 * s);
        dots.box.gain = Math.max(.8, dots.box.gain - 2 * s); if (dots.box.gain === .8 && going) dots.box.tint = PLAIN;
        if (g.hits > before.hits) { flash(dots[g.go[1] > 0 ? 'you' : 'it'], 2.4); say(tally()); }
        if (g.score !== before.score) { say(tally()); if (g.score[0] > before.score[0]) flash(dots.box, 2, green); } // your point turns the box green
        const won = pong.winner(g); if (won < 0 || !going) return;
        going = false; canvas.classList.remove('playing'); again.hidden = false; if (keys.used) again.focus({ preventScroll: true });
        say(won ? `<b>You lost, ${g.score[0]} to 5.</b>` : `<b>You won, 5 to ${g.score[1]}.</b>`);
      }
      const on = () => canvas.classList.contains('playing'), move = to => { hand = to; going = true; };
      let thumb = null;
      canvas.addEventListener('pointerdown', e => { if (on() && e.pointerType !== 'mouse') thumb = screen.spot(e); });
      canvas.addEventListener('pointermove', e => {
        if (!on()) return; const to = screen.spot(e);
        if (e.pointerType === 'mouse') move(to); else if (thumb) { move(hand.map((p, i) => p + (to[i] - thumb[i]) * 1.3)); thumb = to; } // a thumb can rest anywhere and drag
      });
      canvas.addEventListener('keydown', e => { if (on() && e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); keys.used = true; move(hand); } });
      canvas.addEventListener('keyup', e => keys.delete(e.key)); canvas.addEventListener('blur', () => keys.clear());
      again.addEventListener('click', () => { begin(true); canvas.focus({ preventScroll: true }); });
      return { parts: Object.values(dots), hold: { az: Math.PI / 2, up: .2, away: 64, lift: -3 }, turn, begin };
    }
    function numbers({ shape }) { // 0 to 7 and round again, each for 14 turns
      let n = 0, turns = 0; const dots = screen.part(shape(0));
      return { parts: [dots], sway: true, turn(t) { if ((turns += t) > 14) { turns = 0; n = (n + 1) % 8; dots.set(shape(n)); } } };
    }
    // A button names its shape, the file it is in if not this display's own, and one of these if it does more than turn.
    const kinds = { box, numbers, pong: table }, made = new Map();
    const make = async ({ dataset: d }) => { const it = await pack(d.shapes ?? el.dataset.shapes); return kinds[d.kind]?.(it) ?? { parts: [screen.part(it.shape(+d.shape))], sway: 'sway' in d }; };

    let on = null, tap = 0, left = false, wake = () => {}; // tap: how many shapes have been picked, and only the last pick is drawn; left: 3D Pong took you away from the machine, so the next shape brings you back, on the front page only if you had asked for the machine and Pong has not been shown; wake: a shape that waits for the machine looks again
    async function pick(b) {
      if (b === on) return;
      const was = on, mine = ++tap; on = b; picks.forEach(o => o.setAttribute('aria-pressed', o === b));
      const game = b.dataset.kind === 'pong', hands = screen.hands(), focus = document.activeElement; score.hidden = !game; canvas.classList.remove('playing');
      describe(); modes.forEach(m => { m.disabled = game && m.dataset.see === 'machine'; });
      // All that a tap sets it sets now, and not when a file is there: by then you may have moved the slider, or scrolled on.
      if (game) { left ||= whole() && (asked || !front); set(100); look(false); } // a game is played up close, at full speed
      else if (left && !live) { left = false; look(true); }
      center(b); if (game) canvas.scrollIntoView({ block: 'nearest' });
      if (!made.has(b)) made.set(b, make(b));
      let scene; try { scene = await made.get(b); } catch { // its file is missing: back to the one before, or to the first
        b.hidden = true; const back = was && !was.hidden ? was : picks[0]; if (mine === tap && !back.hidden) { on = null; pick(back); }
      }
      if (!scene || mine !== tap) return;
      if (!live) {
        if (front && !there && !asked) light();
        while (!front && whole() && !there) await Promise.race([machine, new Promise(r => { wake = r; })]); // on its own page the first picture is the machine, whatever is picked by then, unless you press Light
        if (mine !== tap) return;
        live = true; tell();
      }
      if (game) { if (front) left = false; scene.begin(false); if (document.activeElement === focus) canvas.focus({ preventScroll: true }); }
      screen.show(scene, hands); requestAnimationFrame(() => requestAnimationFrame(() => still.classList.add('gone'))); // once the display has painted, which takes a slow phone a moment
      if (left && !game) { left = false; look(true); }
    }
    picks.forEach(b => { b.addEventListener('click', () => pick(b)); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) center(b); }); }); // the frame of a focused one would fade out at the edge
    slider.addEventListener('input', () => { runs = false; if (front) take(); if (button) button.hidden = true; screen.next(); });
    modes.forEach(b => b.addEventListener('click', () => {
      const all = b.dataset.see === 'machine'; take(); left = false; asked = all; if (!live) runs = false; // you have not seen the motor start, so it runs already
      look(all); wake(); if (!all && !on) pick(picks[0]); // the light needs no machine
    }));

    // Less motion asked for: on the front page the panel stands, with one slice lit, until you press the button or move the slider. Whoever
    // asks in the middle of the opening gets that at once, and after it everything stays as it was picked, and stands.
    const button = el.querySelector('.spin-motor'); button?.addEventListener('click', () => { set(100); canvas.focus({ preventScroll: true }); });
    const rest = () => { runs = false; bring(); if (front && opens) { slider.value = 0; button.hidden = false; } }; if (calm.matches) rest();
    // Not calm itself hears of it: the display reads that one in every frame, and Chrome then sends it no event.
    matchMedia(calm.media).addEventListener?.('change', () => { if (calm.matches) { bring(); if (runs) rest(); } screen.next(); });

    const machine = screen.load().then(async () => { if (opens && !calm.matches && !await arrive(canvas) && opens) light(); }, // further down the page: the display runs, as after the opening
      () => { modes[0].parentElement.remove(); left = asked = false; light(); }).then(() => { there = true; }); // without its file there is the light alone
    await shapes; // without them there is nothing to show: the photo
    await machine;
    await (on ? made.get(on).catch(() => {}) : pick(picks[0]));
  }

  // The display in el, or a photo of it without WebGL or without its files. A phone may take the drawing away while you are elsewhere: then
  // a fresh copy starts in its place. One that is lost twice stays a photo.
  function live(el, lost = false) {
    const fresh = el.cloneNode(true), photo = () => { const p = new Image(); p.src = file('/media/ship.webp'); p.alt = 'The display running: a TIE Fighter in dots of light above the metal frame.'; el.replaceChildren(p); };
    el.querySelector('canvas').addEventListener('webglcontextlost', () => { if (!el.isConnected) return; if (lost) photo(); else { el.replaceWith(fresh); live(fresh, true); } });
    hint(el); spin(el).catch(photo).finally(() => dispatchEvent(new Event('display'))); // the photos further down the front page wait for this
  }

  // --- the page's own object, turning in the corner by its title ---
  async function corner(el, root) {
    const canvas = el.querySelector('canvas'), screen = display(canvas, { wide: 72, high: 84, lift: 8, up: .45 }); canvas.addEventListener('webglcontextlost', () => { if (canvas.isConnected) el.remove(); });
    let now = +el.dataset.shape, show = () => {}; root.querySelector('.press')?.addEventListener('number', e => { now = e.detail; show(); }); // on that page it is the number itself, also one that was pressed while the shapes still loaded
    const { shape } = await pack(el.dataset.shapes), scenes = {};
    show = () => screen.show(scenes[now] ??= { parts: [screen.part(shape(now))], sway: 'sway' in el.dataset }); show();
  }

  // What the chip knows (hdl/detect_to_theta.sv): the time of the last turn, a 1,024th of it for each step, and the step.
  function counter(el) {
    const [step, turn, each] = el.querySelectorAll('b');
    const time = s => s > 60 ? '–' : s >= 1 ? s.toFixed(1) + ' s' : s >= .001 ? (s * 1000).toFixed(s < .01 ? 1 : 0) + ' ms' : Math.round(s * 1e6) + ' µs';
    return (at, v) => { step.textContent = Math.floor(at).toLocaleString('en-US'); turn.textContent = time(1024 / v); each.textContent = 1024 / v > 60 ? '–' : time(1 / v); el.classList.toggle('hit', at < 24 || at > 1000 || v > 1800); }; // past that it would only flicker
  }

  // "Drag to turn it" goes once you have turned the thing; a finger that only scrolls past leaves it there.
  function hint(el) {
    const canvas = el.querySelector('canvas'), done = () => el.classList.add('touched'); let from = 0;
    canvas.addEventListener('pointerdown', e => { from = e.clientX; }); canvas.addEventListener('pointermove', e => { if (e.buttons && Math.abs(e.clientX - from) > 12) done(); }); canvas.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) done(); });
  }

  // --- number generator ---
  function press(el) {
    const numbers = el.dataset.numbers, digit = el.querySelector('.press-digit'), bits = [...el.querySelectorAll('i')], count = el.querySelector('b');
    let n = 0, timers = [], last = -Infinity, show; const SHOW = 470; // ms from a press to its number
    el.querySelector('button').addEventListener('click', e => {
      const quick = e.timeStamp - last < SHOW, due = show; last = e.timeStamp; // pressed again before the number came: from now on each is there at once
      timers.forEach(clearTimeout); due?.(); n = (n + 1) % numbers.length;
      const value = +numbers[n], step = due ? 28 : calm.matches || quick ? 0 : SHOW / 3.6, light = (b, i) => b.classList.toggle('on', value >> (2 - i) & 1);
      if (!due) { el.classList.add('busy'); bits.forEach(b => b.classList.remove('on')); }
      // the first timer to run out catches the highest bit
      timers = bits.map((b, i) => setTimeout(light, step * (i + 1), b, i));
      show = () => { show = null; bits.forEach(light); digit.textContent = value; count.textContent = (n + 1).toLocaleString('en-US'); el.classList.remove('busy'); el.dispatchEvent(new CustomEvent('number', { detail: value })); };
      timers.push(setTimeout(show, step * 3.6));
    });
  }

  // --- the LED panel ---
  // The picture code of hub75_spotify_display, step for step: ImageHandler::downsample, Color::update_luv,
  // Palette::get_closest_color_luv and ImageHandler::apply_floyd_steinberg. tools/panel.mjs runs the C++ and compares every LED.
  const COVER = 640, LEDS = 128, f32 = Math.fround;
  // OpenCV's Lanczos resize, for a cover five times as wide as the panel: it lands on the middle pixel of every 5 x 5 block.
  function shrink(rgba) {
    const out = new Uint8Array(LEDS * LEDS * 3), step = COVER / LEDS;
    for (let y = 0; y < LEDS; y++) for (let x = 0; x < LEDS; x++) for (let c = 0; c < 3; c++) out[(y * LEDS + x) * 3 + c] = rgba[((y * step + 2) * COVER + x * step + 2) * 4 + c];
    return out;
  }
  // OpenCV's 8-bit RGB to Luv: a table of 33 x 33 x 33 colors, with whole-number steps in between.
  let table;
  function luvTable() {
    const t = new Int16Array(33 ** 3 * 3), light = Float64Array.from({ length: 33 }, (_, i) => i / 32 <= .04045 ? i / 32 / 12.92 : ((i / 32 + .055) / 1.055) ** 2.4);
    const white = .950456 + 15 + 3 * 1.088754, un = 52 * .950456 / white, vn = 117 / white;
    for (let r = 0, i = 0; r < 33; r++) for (let g = 0; g < 33; g++) for (let b = 0; b < 33; b++, i += 3) {
      const R = light[r], G = light[g], B = light[b];
      const X = .412453 * R + .35758 * G + .180423 * B, Y = .212671 * R + .71516 * G + .072169 * B, Z = .019334 * R + .119193 * G + .950227 * B;
      const L = Y < 216 / 24389 ? Y * 24389 / 27 : 116 * Math.cbrt(Y) - 16, d = 52 / Math.max(X + 15 * Y + 3 * Z, 2 ** -23);
      t[i] = Math.round(L / 100 * 16384); t[i + 1] = Math.round((L * (X * d - un) + 134) / 354 * 16384); t[i + 2] = Math.round((L * (2.25 * Y * d - vn) + 140) / 262 * 16384);
    }
    return t;
  }
  function luv(r, g, b) {
    table ??= luvTable();
    const at = ((r >> 3) * 33 + (g >> 3)) * 33 + (b >> 3), out = [0, 0, 0];
    for (let k = 0; k < 8; k++) {
      const p = k >> 2, q = k >> 1 & 1, s = k & 1, x = 2 * (r & 7), y = 2 * (g & 7), z = 2 * (b & 7);
      const w = (p ? x : 16 - x) * (q ? y : 16 - y) * (s ? z : 16 - z), i = (at + (p * 33 + q) * 33 + s) * 3;
      for (let c = 0; c < 3; c++) out[c] += w * table[i + c];
    }
    const [L, u, v] = out.map(n => Math.min(255, n + 2048 >> 12 >> 6));
    return [f32(L * 100 / 255), f32(u * 354 / 255 - 134), f32(v * 262 / 255 - 140)];
  }
  // px is RGB, row by row, and is changed in place. The first LED takes the nearest color of the palette and hands what it got
  // wrong to the four neighbors that are still to come; spread = false leaves that out (apply_palette_no_dither).
  const SPREAD = [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]];
  function dither(px, wide, palette, spread = true) {
    const near = palette.map(c => luv(...c)), high = px.length / 3 / wide, square = n => f32(n * n);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const i = (y * wide + x) * 3, [l, u, v] = luv(px[i], px[i + 1], px[i + 2]);
      let best = 0, least = Infinity;
      near.forEach((n, k) => { const d = f32(f32(square(f32(l - n[0])) + square(f32(u - n[1]))) + square(f32(v - n[2]))); if (d < least) { least = d; best = k; } });
      for (let c = 0; c < 3; c++) {
        const wrong = px[i + c] - palette[best][c]; px[i + c] = palette[best][c];
        if (spread) for (const [dx, dy, share] of SPREAD) if (x + dx >= 0 && x + dx < wide && y + dy < high) {
          const j = i + (dy * wide + dx) * 3 + c; px[j] = Math.max(0, Math.min(255, px[j] + Math.trunc(wrong * share / 16)));
        }
      }
    }
    return px;
  }
  // Round LEDs on near-black, each pitch pixels apart; from [x, y], as many as fit in size pixels.
  function lightUp(px, size, pitch, [left, top] = [0, 0]) {
    const out = new Uint8ClampedArray(size * size * 4), lit = Float32Array.from({ length: pitch * pitch }, (_, i) => {
      const d = Math.hypot(i % pitch - (pitch - 1) / 2, Math.floor(i / pitch) - (pitch - 1) / 2);
      return Math.max(0, Math.min(1, pitch * .44 + .5 - d));
    });
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const from = ((top + Math.floor(y / pitch)) * LEDS + left + Math.floor(x / pitch)) * 3, a = lit[y % pitch * pitch + x % pitch], o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) { const dark = [16, 16, 20][c]; out[o + c] = dark + (Math.max(dark + 8, px[from + c]) - dark) * a; }
      out[o + 3] = 255;
    }
    return out;
  }

  // A new picture comes in row by row, the order in which the program works it out, and the photos take turns as often as it asks Spotify.
  const SWEEP = 1100, TURN = 10000; // ms
  function panel(el) {
    const look = el.querySelector('.panel-look'), canvas = look.querySelector('canvas'), says = el.querySelector('.panel-says'), spread = el.querySelector('.panel-spread');
    const pics = [...el.querySelectorAll('.panel-pics button')], names = [...el.querySelectorAll('[data-colors]')], own = el.querySelector('label'), input = el.querySelector('input');
    const press = (group, one) => group.forEach(b => b.setAttribute('aria-pressed', b === one)), pressed = b => b.getAttribute('aria-pressed') === 'true';
    const colors = b => b.dataset.colors.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
    let cover, title = '', px, corner = null, wide = 0, turn = 0; // the picture at 640x640, its name, what the LEDs show, where the close-up starts
    let alone = !calm.matches, seen = false, clock = 0, frame = 0; // alone: nobody has pressed anything yet
    const say = text => { if (says.textContent !== text) says.textContent = text; };
    const next = () => { clearTimeout(clock); if (alone && seen) clock = setTimeout(() => pick(pics[(pics.findIndex(pressed) + 1) % pics.length]), TURN); };

    function paint(sweep) {
      if (!px) return;
      cancelAnimationFrame(frame); wide = el.clientWidth;
      const dpr = devicePixelRatio || 1, pitch = Math.max(1, Math.floor(Math.min(wide, innerHeight * .8) * dpr / LEDS)), size = pitch * LEDS, one = corner ? pitch * 4 : pitch, ctx = canvas.getContext('2d');
      if (canvas.width !== size) { canvas.width = canvas.height = size; canvas.style.width = size / dpr + 'px'; }
      const all = new ImageData(lightUp(px, size, one, corner || undefined), size, size), from = performance.now(); let y = 0;
      const rows = to => { ctx.putImageData(all, 0, 0, 0, y, size, to - y); y = to; };
      const tick = now => { rows(Math.min(size, Math.ceil(Math.max(0, now - from) / SWEEP * size / one) * one)); if (y < size && el.isConnected) frame = requestAnimationFrame(tick); };
      if (sweep && !calm.matches) frame = requestAnimationFrame(tick); else rows(size);
    }
    function show(sweep) {
      if (!cover) return;
      const b = names.find(pressed), palette = colors(b);
      px = dither(shrink(cover), LEDS, palette, pressed(spread)); paint(sweep);
      say(`${palette.length} colors. Press the panel to ${corner ? 'step back' : 'look closer'}.`);
      look.setAttribute('aria-label', `${title}, on the LED panel. ${corner ? 'Step back' : 'Look closer'}`);
    }
    async function load(img, name, mark) { // an album cover is square, so the middle square of the picture stands in for one
      const mine = ++turn; await img.decode().catch(e => { if (mine === turn) throw e; }); if (mine !== turn) return; // a slow photo doesn't replace a later pick, nor does one that fails
      const side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'), ctx = c.getContext('2d'); c.width = c.height = COVER;
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, COVER, COVER);
      cover = ctx.getImageData(0, 0, COVER, COVER).data; title = name; mark(); show(true); next();
    }
    async function take(picture) {
      if (!picture) return;
      alone = false; clearTimeout(clock); const mine = ++turn;
      const img = new Image(); img.src = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r('data:,'); f.readAsDataURL(picture); }); // not a blob: address, which a page inside another may not show
      if (mine !== turn) return; // something else was picked while the file was read
      const mark = () => { press(pics); own.querySelector('img')?.remove(); own.append(img); own.classList.add('on'); img.alt = ''; };
      try { await load(img, 'Your picture', mark); } catch { say('This browser can’t read that file. A JPG or PNG will work.'); }
    }
    const pick = b => { const img = b.querySelector('img'); load(img, img.alt, () => { press(pics, b); own.classList.remove('on'); }).catch(() => say('That photo didn’t load.')); };
    pics.forEach(b => b.addEventListener('click', () => pick(b)));
    names.forEach(b => {
      const c = b.dataset.colors.split(' '); b.style.setProperty('--strip', `linear-gradient(90deg, ${c.map((h, i) => `#${h} ${i / c.length * 100}% ${(i + 1) / c.length * 100}%`)})`);
      b.addEventListener('click', () => { press(names, b); center(b); show(true); });
    });
    spread.addEventListener('click', () => { spread.setAttribute('aria-pressed', !pressed(spread)); show(true); });
    look.addEventListener('click', e => { // a quarter of the panel, around the LED that was pressed
      const r = canvas.getBoundingClientRect(), at = (p, from) => Math.max(0, Math.min(LEDS * .75, Math.round((e.detail ? (p - from) / r.width : .5) * LEDS - LEDS / 8)));
      corner = corner ? null : [at(e.clientX, r.left), at(e.clientY, r.top)]; show();
    });
    input.addEventListener('change', () => { take(input.files[0]); input.value = ''; });
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); take(e.dataTransfer.files[0]); });
    el.addEventListener('click', () => { alone = false; clearTimeout(clock); }, true); // from now on it shows what you pick
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; next(); }).observe(canvas);
    new ResizeObserver(() => { if (el.clientWidth !== wide) paint(); }).observe(el);
    pick(pics[0]);
  }

  // --- photos in two sizes ---
  // Without the big one the copy comes, or stays. On a turned phone Chrome would drop it.
  let wide; const sizes = () => { const turned = wide && wide !== innerWidth; wide = innerWidth; document.querySelectorAll('img[srcset*="webp"]').forEach(img => {
    const both = img.dataset.both ??= img.srcset, next = new Image();
    if (img.naturalWidth && turned) { img.srcset = img.currentSrc; next.onload = () => { img.srcset = next.currentSrc; }; next.sizes = img.sizes; next.srcset = both; }
    if (!img.naturalWidth && img.complete && img.srcset === both) img.srcset = both.split(' ')[0];
  }); };

  // --- photo viewer ---
  // Where a finger went from a to b: 1 for the next photo, -1 for the one before, 0 if it moved more up or down, or hardly.
  const swipe = (a, b) => { const x = b.clientX - a.clientX; return Math.abs(x) > Math.max(60, Math.abs(b.clientY - a.clientY)) ? -Math.sign(x) : 0; };
  function viewer(box, root) {
    if (!box.showModal) { box.remove(); return; } // an iPhone from before 2022: the photos stay photos
    let big = box.querySelector('img'), late; const text = box.querySelector('p');
    const shots = [...root.querySelectorAll('.wall figure')].map(f => ({ img: f.querySelector('img'), text: f.querySelector('figcaption')?.textContent || '' }));
    let at = 0, turn = 0, down = null;
    const put = (photo, name) => { clearTimeout(late); box.classList.remove('waits'); big.replaceWith(photo); big = photo; text.textContent = name || photo.alt; text.classList.toggle('heard', !name); };
    // A photo and its name change together. First the one that the page already has, then the big one; until either is there the photo
    // before it is dim, and the line says that the next one is loading.
    const show = i => {
      const mine = ++turn, { img, text: name } = shots[at = (i + shots.length) % shots.length], full = img.src; let best; // what an earlier turn asked for comes too late, also for the same photo
      clearTimeout(late); late = setTimeout(() => { box.classList.add('waits'); text.classList.remove('heard'); text.textContent = 'Loading…'; }, 150);
      const get = (src, copy) => {
        const photo = new Image(); photo.alt = img.alt; photo.decoding = 'sync';
        photo.onload = () => { if (mine === turn && best !== full) put(photo, name, best = src); };
        photo.onerror = () => { if (mine === turn && !best) copy ? get(copy) : put(photo, name); }; photo.src = src;
      }; if (img.naturalWidth) get(img.currentSrc); get(full, img.srcset.split(' ')[0]);
    };
    // In a photo you zoomed into, a finger moves around. The browser does that itself, if it may.
    const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01, fit = () => { box.style.touchAction = zoomed() ? 'auto' : ''; };
    shots.forEach(({ img }, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'open';
      img.replaceWith(b); b.append(img);
      b.addEventListener('click', () => { put(new Image(), ''); show(i); fit(); window.visualViewport?.addEventListener('resize', fit); box.showModal(); });
    });
    box.addEventListener('click', e => { const go = e.target.closest('button')?.dataset.go; if (go === '0') box.close(); else if (go) show(at + +go); });
    box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
    box.addEventListener('pointerdown', e => { down = e.isPrimary && e.pointerType !== 'mouse' && !zoomed() ? e : null; }); // a second finger ends it
    box.addEventListener('pointercancel', () => { down = null; });
    box.addEventListener('pointerup', e => { const by = down && !zoomed() ? swipe(down, e) : 0; down = null; if (by) show(at + by); });
    box.addEventListener('close', () => { if (box.open) return; window.visualViewport?.removeEventListener('resize', fit); shots[at].img.closest('button').focus(); });
  }

  // --- the next page ---
  // A browser keeps a page for ten minutes once it was asked for, so the pages are asked for whose links you see: ten KB each. With
  // the rules in head.html Chrome and Edge do more, once the pointer rests on a link or a finger comes down on it.
  function ahead() {
    if (window.FILES) return;
    const asked = new Set([location.pathname]), watch = new IntersectionObserver(es => es.forEach(({ isIntersecting, target }) => {
      const { pathname } = target; if (!isIntersecting || navigator.connection?.saveData) return; watch.unobserve(target); if (asked.has(pathname)) return; asked.add(pathname); fetch(pathname).catch(() => {});
    }));
    document.querySelectorAll('a[href^="/"]:not([href^="/pdfs/"])').forEach(a => watch.observe(a));
  }

  return {
    ahead, sizes, chip, pong, swipe, motor, opening, blend, rundown,
    leds: { COVER, LEDS, shrink, luv, dither, lightUp }, // for tools/panel.mjs
    start(root) {
      root.querySelectorAll('.turn').forEach(el => turntable(el, root));
      root.querySelectorAll('.piano').forEach(hint);
      root.querySelectorAll('.spin').forEach(el => live(el));
      root.querySelectorAll('.corner').forEach(el => corner(el, root).catch(() => el.remove()));
      root.querySelectorAll('.press').forEach(press);
      root.querySelectorAll('.piano').forEach(el => piano.start(el, file)); // these three are in files of their own, which only the page that has one loads
      root.querySelectorAll('.chair').forEach(el => chair.start(el));
      root.querySelectorAll('.panel').forEach(panel);
      root.querySelectorAll('.viewer').forEach(el => viewer(el, root));
    },
  };
})();
document.addEventListener('DOMContentLoaded', () => { site.start(document); site.sizes(); ['resize', 'error'].forEach(e => addEventListener(e, site.sizes, true)); addEventListener('load', () => setTimeout(site.ahead, 1500)); }); // ahead: when the page itself has what it needs
