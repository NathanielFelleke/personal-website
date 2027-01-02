// The machine around the dots: the frame, the motor, and the panel with everything that rides on its back. tools/rig.mjs
// packs it from the team's CAD. display() in bench.js draws the dots and calls draw() here; both share one canvas.
//   const it = await rig(gl, program, PLACE, url)       PLACE is the GLSL that puts a point on the screen
//   it.draw(state, light)                               light(gain) draws the dots, and is called from here
//   it.since(at), rig.FRONT                             the steps since the beam; the angle to stand in front of the machine
// Lengths are in dots of the panel, 2 mm, and 0, 0, 0 is the middle of the picture.
// Another machine can be read and painted the same way, as upright.js does: rig.solid(gl, rig.program(gl), PLACE, MOVE, GLOW, url).
for (const it of [Array, String]) it.prototype.at ??= function (i) { return this[i < 0 ? this.length + i : i]; }; // an iPhone from before 2022 has no at(); this file comes first on every page
const rig = (() => {
  // MOVE is GLSL with move(q, r), which moves a corner and its normal; GLOW has glow(rgb, tone, back), the light that falls on it.
  const SURFACE = (PLACE, MOVE) => `${PLACE} attribute vec4 b; varying vec3 n, m, o, p; varying vec2 k; ${MOVE}
    void main() {
      p = o = a.xyz; m = b.xyz; move(p, m); gl_Position = place(p);
      float C = cos(eye.x), S = sin(eye.x); vec3 q = vec3(m.x * C - m.y * S, m.x * S + m.y * C, m.z);
      n = vec3(q.x, q.z * cos(eye.y) + q.y * sin(eye.y), q.z * sin(eye.y) - q.y * cos(eye.y));
      k = vec2(mod(b.w, 256.) / 255., floor(b.w / 256.));
    }`;
  // One lamp over the left shoulder, a weak one from the right, and the light of the machine itself.
  const PAINT = GLOW => `precision mediump float; varying vec3 n, m, o, p; varying vec2 k; uniform vec4 look; uniform float fine, line; ${GLOW}
    void main() {
      vec3 N = normalize(n); float back = N.z < 0. ? -1. : 1.; N *= back;
      float key = max(0., dot(N, vec3(-.42, .72, .55))), side = max(0., dot(N, vec3(.86, .1, .5))), edge = pow(1. - N.z, 3.), tone = k.x, c; vec3 dye = vec3(.985, .99, 1.02);
      if (k.y > 4.5 && k.y < 5.5) { dye = vec3(1.2, .84, .64); tone *= 1. + .07 * fine * sin(o.z * 1.3 + o.y * 1.1 + 2. * sin(o.x * .021 + o.z * .13)) * sin(o.x * .017 + o.y * .3 + o.z * .37); } // wood, and its grain
      else if (k.y > 3.5 && k.y < 4.5) { vec2 g = fract(vec2(o.x, o.z) / 1.27) - .5; tone *= 1. - .6 * fine * step(abs(g.x), .2) * step(abs(g.y), .2); }
      else if (k.y > 2.5 && k.y < 3.5) { vec2 g = fract(vec2(o.x, o.z)) - .5; tone += (.16 * smoothstep(.36, .24, length(g)) - .03) * fine; }
      if (k.y > .5 && k.y < 1.5) c = tone * (.34 + .8 * key + .4 * side) + .3 * pow(key, 5.);
      else if (k.y > 1.5 && k.y < 2.5) c = tone * (.4 + .7 * key + .5 * side) + .1 * pow(key, 8.) + .1 * edge;
      else c = tone * (.34 + .72 * key + .26 * side);
      vec3 rgb = glow(c * dye, tone, back);
      rgb = mix(rgb, vec3(tone * .9 + .16), line);
      gl_FragColor = vec4(mix(vec3(.063, .063, .078), rgb, look.x) , look.y);
    }`;
  const SPIN = 'uniform float turn; void move(inout vec3 q, inout vec3 r) { float c = cos(turn), s = sin(turn); mat2 t = mat2(c, s, -s, c); q.xy = t * q.xy; r.xy = t * r.xy; }';
  const DOTS = `vec3 glow(vec3 rgb, float tone, float back) { // from the middle of the picture
    float d = length(p), near = max(0., dot(normalize(m) * back, -p / d)) * 1500. / (d * d + 500.); return rgb + near * (tone * 1.2 + .09) * look.z * vec3(.42, .52, 1.);
  }`;
  // The infrared beam. It is invisible in real life; here it is the one red thing.
  const BEAM = PLACE => `${PLACE} uniform vec4 from; uniform float top, wide; varying vec2 g;
    void main() { gl_Position = place(vec3(from.xy, mix(from.z, top, a.x))); gl_Position.x += a.y * wide * gl_Position.w; g = a.xy; }`;
  const RED = `precision mediump float; varying vec2 g; uniform vec2 glow;
    void main() { float d = 1. - abs(g.y); gl_FragColor = vec4(1., .2, .14, smoothstep(0., .6, d) * glow.x * mix(1., pow(1. - g.x, 1.4), glow.y)); }`;

  // A file, once the one that spin.html asked for before the scripts were there. If that one didn't come, it is asked for again.
  const get = url => { const it = window.early?.[url]; if (!it) return fetch(url); delete early[url]; return it.catch(() => fetch(url)); };

  // The parts in a file from tools/rig.mjs, in two lists, or three if some are clear. ready() sets the program and the camera, then
  // show(list, alpha) draws one, or with line its hard edges.
  async function solid(gl, program, PLACE, MOVE, GLOW, url) {
    const file = url.startsWith('data:') ? Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)).buffer : await get(url).then(r => { if (!r.ok) throw new Error(url + ': ' + r.status); return r.arrayBuffer(); });
    const size = new DataView(file).getUint32(0, true), it = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))), all = new Int16Array(file.slice(4 + size));
    const index = it.corners * 5, edges = index + it.index, up = z => (z - it.mid) / 2, corners = [], faces = [[], [], []], hard = [[], [], []];
    it.put.forEach(([n, a, b, c, d, e, f, g, h, i, x, y, z, moves = 0], at) => { // every part where it stands
      const [first, many, t, ts, l, ls] = it.parts[n], base = corners.length / 8, who = at < it.still ? 0 : at < (it.clear ?? 1e9) ? 1 : 2;
      for (let q = first * 5; q < (first + many) * 5; q += 5) {
        const X = all[q] / 40, Y = all[q + 1] / 40, Z = all[q + 2] / 40, code = all[q + 3] + 16384, N = (code >> 10) / 15 - 1, O = (code >> 5 & 31) / 15 - 1, P = (code & 31) / 15 - 1;
        corners.push(a * X + b * Y + c * Z + x / 2, d * X + e * Y + f * Z + y / 2, g * X + h * Y + i * Z + up(z), moves, a * N + b * O + c * P, d * N + e * O + f * P, g * N + h * O + i * P, all[q + 4]);
      }
      for (let q = t; q < t + ts; q++) faces[who].push(base + all[index + q]); for (let q = l; q < l + ls; q++) hard[who].push(base + all[edges + q]);
    });
    const lists = [...faces, ...hard], start = lists.map((l, i) => lists.slice(0, i).reduce((s, l) => s + l.length, 0));
    const store = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    const shell = store(gl.ARRAY_BUFFER, new Float32Array(corners)), order = store(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(lists.flat())), skin = program(SURFACE(PLACE, MOVE), PAINT(GLOW));
    let fade, lit; // 0 the color of the ground, 1 the machine's own; how bright the machine's light is
    const show = (list, alpha = 1, line = 0) => { const n = line ? list + 3 : list; gl.uniform4f(skin.look, fade, alpha, lit, 0); gl.uniform1f(skin.line, line); gl.drawElements(line ? gl.LINES : gl.TRIANGLES, lists[n].length, gl.UNSIGNED_SHORT, start[n] * 2); };
    const ready = (view, eye, px, ...look) => {
      [fade, lit] = look;
      skin.use; gl.uniform4f(skin.view, ...view); gl.uniform3f(skin.eye, eye[0], eye[1], 1); gl.uniform1f(skin.fine, eased(2.2, 6, px));
      gl.bindBuffer(gl.ARRAY_BUFFER, shell); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    };
    return { it, skin, store, ready, show, up };
  }
  const eased = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  async function machine(gl, program, PLACE, url) {
    const { it, skin, store, ready, show, up } = await solid(gl, program, PLACE, SPIN, DOTS, url), beam = program(BEAM(PLACE), RED), strip = store(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]));
    // The chip's own step count is not set to 0 by the beam (detect_to_theta.sv only restarts its clock), so which way a
    // picture faces in the frame is left to chance. Here the beam falls on step AT, which shows the bunny from the side.
    const { cos, sin, PI, min, max } = Math, AT = 890, yaw = it.sensor.at - it.emitter.at + AT * PI / 512;

    // state: view and eye as PLACE wants them; at, the panel's step; sweep, the part of a turn it makes while a picture
    // stays in your eye; fade, 0 with only the light to 1 with the whole machine; clear, 1 when there is nothing to see of
    // what turns; gone, 1 when the panel is a blur only, however slow it turns; lit, how bright the dots are.
    let shake = 0;
    function draw({ view, eye, at, sweep, fade, clear, gone, lit, still, px, width }, light) {
      const to = turn => gl.uniform1f(skin.turn, turn), turn = at * PI / 512, blur = eased(.05, .3, sweep), solid = 1 - clear;
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // the mask first: clear() heeds it
      ready(view, eye, px, fade, lit); to(yaw); show(0); show(0, .3, 1);
      if (solid && blur > 0) { // many faint copies along the way it came
        const N = 24; gl.depthMask(false); gl.enable(gl.CULL_FACE); if (!still) shake = (shake + .618) % 1; // never twice in the same place
        for (let i = 0; i < N; i++) { to(turn - (i + shake) / N * min(1, sweep) * 2 * PI); show(1, solid * blur * 1.7 / N); }
        gl.disable(gl.CULL_FACE); gl.depthMask(true);
      }
      const flat = solid * (1 - gone) * (1 - blur); if (flat) { // the panel itself
        to(turn); gl.colorMask(false, false, false, false); show(1); gl.colorMask(true, true, true, true);
        show(1, flat); show(1, .3 * flat, 1);
      }
      // What you see of the dots stays in your eye, so the panel can't hide it. The frame can.
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false); to(yaw); show(0); gl.colorMask(true, true, true, true);
      gl.disableVertexAttribArray(1); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
      light(1); if (fade < 1) { gl.depthFunc(gl.GREATER); light(1 - fade); gl.depthFunc(gl.LEQUAL); }

      const step = since(at), meets = still ? 0 : sweep > .3 ? .2 : min(step, 1024 - step) < 22 ? 1 : 0, r = it.sensor.r / 2, a = it.sensor.at + AT * PI / 512;
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); beam.use; gl.uniform4f(beam.view, ...view); gl.uniform3f(beam.eye, eye[0], eye[1], 1); gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(beam.from, r * cos(a), r * sin(a), up(it.emitter.z), 0); gl.uniform1f(beam.top, meets === 1 ? up(it.sensor.z) : up(it.sensor.z) + 14);
      gl.uniform1f(beam.wide, max(3, px * (meets === 1 ? 1.1 : .6)) / width); gl.uniform2f(beam.glow, fade * (.8 + .4 * meets), meets === 1 ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE);
    }
    const since = at => (at - AT + 1024) % 1024;
    return { draw, since };
  }
  // Compiles a vertex and a fragment shader: p.use makes it the one that draws, p.name is where its uniform is.
  const program = gl => (v, f) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'b'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return new Proxy({}, { get: (c, n) => n === 'use' ? gl.useProgram(p) : c[n] ??= gl.getUniformLocation(p, n) });
  };
  return Object.assign(machine, { get, solid, program, FRONT: -1.7 }); // -yaw, known before the file is there (tools/preview.test.mjs compares)
})();
