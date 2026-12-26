// Piano Hero on a piano, in three dimensions. tools/piano-rig.mjs packs both from his CAD; rig.js reads and paints the parts, the
// way it does for the spinning display. This stands you in front of it, moves the keys and lights the 96 by 16 lights.
//   const it = await upright(canvas, url)
//   it.light(rows, down)    16 rows of 96 lights, '', y or c, and the keys that are down, as [MIDI note, y, c or '']
//   it.look('piano')        from the player's seat; look('machine') takes the piano away and the contraption apart
// Lengths are in millimeters here and in 2 mm on the graphics card, as rig.js has them.
const upright = (() => {
  const { cos, sin, PI, min, max, round, exp, abs } = Math, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PLACE = `attribute vec4 a; uniform vec4 view; uniform vec3 eye, aim, apart;
    vec4 place(vec3 q) {
      vec3 p = q - aim; float c = cos(eye.x), s = sin(eye.x), x = p.x * c - p.y * s, y = p.x * s + p.y * c, w = 1. + (y * cos(eye.y) - p.z * sin(eye.y)) / view.w;
      return vec4(x * view.x, (p.z * cos(eye.y) + y * sin(eye.y)) * view.y + view.z * w, 1.078 * w - .312, w);
    }`;
  // a.w says how a corner moves: 0 to 87 with that key, which turns on a rail 220 mm behind its front; from 1000 on, so many mm toward you.
  const MOVE = `uniform vec4 keys[22]; varying vec3 tint; void move(inout vec3 q, inout vec3 r) {
      tint = vec3(0.); if (a.w > 999.) { q += (a.w - 1000.) * apart; return; } if (a.w > 87.5) return;
      vec4 four = keys[int(a.w / 4. + .01)]; float i = mod(a.w + .01, 4.), v = i < .5 ? four.x : i < 1.5 ? four.y : i < 2.5 ? four.z : four.w, d = fract(v);
      q.z -= d * (110. - q.y) * .046; tint = d * (v < 1. ? vec3(0.) : v < 2. ? vec3(1., 1., .27) : vec3(.27, 1., 1.));
    }`;
  // A key that is down has the color of its note, and the lights shine on the keys and the wood below them.
  const GLOW = `varying vec3 tint; uniform sampler2D soft; uniform vec3 lamp; vec3 glow(vec3 rgb, float tone, float back) {
      rgb = mix(rgb, tint / max(tint.y, .001) * (.4 + .62 * rgb.y), tint.y * .94);
      vec2 l = (lamp.yz - p.yz) / 64.; float d = dot(l, l) + .04, f = max(0., l.x) * max(0., dot(normalize(m).yz * back, l)) / (d * d);
      return rgb + texture2D(soft, vec2(p.x / 289.56 + .5, .97)).rgb * min(f, 1.) * (tone * 1.5 + .06) * look.z;
    }`;
  // The paper in front of the grid, where every light is a soft square, and (at.z 1) the bare panel behind it, where it is a round dot.
  const FACE = PLACE + 'attribute vec4 b; varying vec3 at; void main() { at = b.xyz; gl_Position = place(a.xyz + (a.w - 1000.) * apart); }';
  const LIGHT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 at; uniform sampler2D lamps, soft; uniform float fine, fade;
    void main() {
      vec2 f = fract(at.xy) - .5; vec3 on = texture2D(lamps, at.xy / vec2(96., 16.)).rgb, near = texture2D(soft, at.xy / vec2(96., 17.)).rgb, rgb; float r = dot(f, f) * 4., e = max(abs(f.x), abs(f.y));
      if (at.z < .5) {
        float wall = smoothstep(.36, .5, e) * fine; rgb = vec3(.25, .255, .285) * (1. - .28 * wall) + near * .16;
        rgb = mix(rgb, on * (.88 + .12 * exp(-r * 2.)) + .5 * exp(-r * 3.5) * fine, step(.1, on.g) * (1. - .72 * wall));
      } else rgb = mix(vec3(.05), mix(vec3(.3), on + .5 * exp(-r * 6.), step(.1, on.g)), mix(.35, 1. - smoothstep(.2, .3, r), fine)) + near * .12;
      gl_FragColor = vec4(mix(vec3(.063, .063, .078), rgb, fade), 1.);
    }`;
  const RGB = { y: [1, .93, .2], c: [.16, .88, 1] };

  return async function upright(canvas, url) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false }); if (!gl) throw new Error('no WebGL');
    const program = rig.program(gl), { it, skin, store, ready, show } = await rig.solid(gl, program, PLACE, MOVE, GLOW, url), face = program(FACE, LIGHT);
    const C = cos(it.lean), S = sin(it.lean), corners = it.lights.flatMap(([depth, toward], kind) => [0, 1, 2].flatMap(n => [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].map(([i, j]) => {
      const z = 48 - 96 * j; return [(it.stand[0] + (n - 1) * it.pitch - 96 + 192 * i) / 2, (it.stand[1] + depth * C - z * S) / 2, (it.stand[2] + depth * S + z * C) / 2, 1000 + toward, (n + i) * 32, j * 16, kind, 0]; }))).flat();
    const quads = store(gl.ARRAY_BUFFER, new Float32Array(corners));
    const sheet = (unit, width, height, how) => { const data = new Uint8Array(width * height * 4), t = gl.createTexture(); return { data, set() {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, how);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); } }; };
    const lamps = sheet(0, 96, 16, gl.NEAREST), soft = sheet(1, 96, 17, gl.LINEAR); // the lights; and blurred, with what falls on the piano in the last row

    // where you stand: aim is what you look at, wide and high what must fit, az round it, up from above, away how far
    const views = { piano: { aim: [0, 110, 92], wide: 640, high: 396, az: 0, up: .46, away: 1240 }, machine: { aim: [0, 125, 168], wide: 660, high: 440, az: .7, up: .42, away: 1240 } };
    let now = 'piano', k = 0, load = 0, az = views.piano.az, up = views.piano.up, walk = null, drift = 0, sway = 0, held = null, seen = false, last = 0, frame = 0, x = 0, y = 0, t = 0;
    const dip = new Float32Array(88), goal = new Map(), color = new Uint8Array(88);

    function light(rows, down) {
      const spread = new Float32Array(96 * 17 * 3), add = (i, j, c, by) => { if (i >= 0 && i < 96 && j >= 0) for (let n = 0; n < 3; n++) spread[(j * 96 + i) * 3 + n] += RGB[c][n] * by; };
      lamps.data.fill(0); rows.forEach((row, j) => row.forEach((c, i) => {
        if (!c) return; for (let n = 0; n < 3; n++) lamps.data[(j * 96 + i) * 4 + n] = RGB[c][n] * 255;
        for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) if (j + v < 16) add(i + u, j + v, c, .3 * exp(-(u * u + v * v) / 4));
        for (let u = -9; u <= 9; u++) add(i + u, 16, c, .055 * exp(-u * u / 30) * (.4 + j / 16)); // the lower a light, the nearer the keys
      }));
      for (let i = 0; i < 96 * 17; i++) for (let n = 0; n < 3; n++) soft.data[i * 4 + n] = min(1, spread[i * 3 + n]) * 255;
      lamps.set(); soft.set(); goal.clear(); for (const [note, c] of down) { goal.set(note - 21, 1); color[note - 21] = ['', 'y', 'c'].indexOf(c); } next();
    }
    function paint() {
      const dpr = min(2, devicePixelRatio || 1), W = round(canvas.clientWidth * dpr), H = round(canvas.clientHeight * dpr); if (!W || !H) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const e = k * k * (3 - 2 * k), A = views.piano, B = views.machine, mix = (a, b) => a + (b - a) * e, fit = v => min(W / v.wide, H / v.high), px = 2 * fit(A) ** (1 - e) * fit(B) ** e;
      const view = [2 * px / W, 2 * px / H, 0, mix(A.away, B.away) / 2], eye = [az, up], piano = load * max(0, 1 - 1.5 * e), at = p => { gl.uniform3f(p.aim, ...A.aim.map((a, i) => mix(a, B.aim[i]) / 2)); gl.uniform3f(p.apart, 0, -C * e / 2, -S * e / 2); gl.uniform1i(p.soft, 1); };
      const parts = fade => { ready(view, eye, px, fade, 1); at(skin); gl.uniform4fv(skin.keys, dip.map((d, i) => d * .97 + color[i])); gl.uniform3f(skin.lamp, 0, (it.stand[1] + it.lights[0][0]) / 2, (it.stand[2] - 14) / 2); };
      gl.viewport(0, 0, W, H); gl.clearColor(.063, .063, .078, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(0);
      if (piano > .01) { parts(piano); show(0); show(0, .22, 1); }
      parts(load); show(1); show(1, .3 + .25 * e, 1);
      face.use; gl.uniform4f(face.view, ...view); gl.uniform3f(face.eye, ...eye, 1); at(face); gl.uniform1i(face.lamps, 0); gl.uniform1f(face.fine, max(0, min(1, (px * 3 - 3) / 5))); gl.uniform1f(face.fade, load);
      gl.bindBuffer(gl.ARRAY_BUFFER, quads); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.drawArrays(gl.TRIANGLES, 0, e ? 36 : 18);
      parts(load); gl.depthMask(false); show(2, .045 + .04 * e); show(2, .5, 1); // the clear covers, last
    }
    function tick(time) {
      frame = 0; if (!canvas.isConnected) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
      const dt = min(.05, (time - last) / 1000 || .016), to = +(now === 'machine'), still = calm.matches, go = (a, b, by) => a + Math.sign(b - a) * min(abs(b - a), by); last = time;
      load = still ? 1 : min(1, load + dt / .4); k = still ? to : go(k, to, dt / 1.3);
      if (walk) { const q = walk.at = still ? 1 : min(1, walk.at + dt / 1.3), e = q * q * (3 - 2 * q); az = walk.az + (views[now].az - walk.az) * e; up = walk.up + (views[now].up - walk.up) * e; if (q >= 1) walk = null; }
      else if (held === null && !still) { drift *= exp(-dt * 2.5); sway += dt; az += (drift + (to ? .12 : .035 * cos(sway * .45))) * dt; } // the piano sways a little; the machine goes round
      dip.forEach((d, i) => { dip[i] = still ? goal.get(i) ?? 0 : go(d, goal.get(i) ?? 0, dt / .07); if (!dip[i]) color[i] = goal.has(i) ? color[i] : 0; });
      paint(); if (!still) next();
    }
    const next = () => { if (!frame && seen) frame = requestAnimationFrame(tick); };
    function look(name) { // back to where that view starts, the short way round
      now = name; az = views[name].az + ((az - views[name].az + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; drift = sway = 0; walk = { az, up, at: 0 }; next();
    }
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); held = e.pointerId; x = e.clientX; y = e.clientY; t = e.timeStamp; drift = 0; walk = null; });
    canvas.addEventListener('pointermove', e => {
      if (held !== e.pointerId) return; const by = (e.clientX - x) / canvas.clientWidth * -4; az += by; drift = drift * .6 + by / max(.004, (e.timeStamp - t) / 1000) * .4; x = e.clientX; t = e.timeStamp;
      if (e.pointerType === 'mouse') up = max(-.1, min(1.4, up + (e.clientY - y) / canvas.clientHeight * 2.5)); y = e.clientY; next();
    });
    const drop = e => { if (held === e.pointerId) { held = null; drift = e.timeStamp - t > 90 ? 0 : max(-2.5, min(2.5, drift)); } }; // a finger that stopped first leaves it standing
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', e => { const d = { ArrowLeft: [.2, 0], ArrowRight: [-.2, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (!d) return; e.preventDefault(); walk = null; az += d[0]; up = max(-.1, min(1.4, up + d[1])); next(); });
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); next(); }).observe(canvas); new ResizeObserver(next).observe(canvas);
    return { light, look, views, dip };
  };
})();
