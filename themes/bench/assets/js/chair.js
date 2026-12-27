// The lounge chair, piece by piece, in the light of the display.
//   chair.pieces()          the twelve flat pieces and where each one goes; no page needed
//   chair.start(element)    wires up the drawing on the page
// Every length is in centimetres and comes from three pictures on the class site, week 10: the measurements written in
// final_side_design.jpg (arcs, angles, slots, wood 1.207 thick) and, for the other pieces, the outlines in
// arrange_plate1.jpg and arrange_plate2.jpg, where the panel's 4 ft is the ruler (so those are good to 2 mm).
//   https://fab.cba.mit.edu/classes/863.24/people/NathanielGFelleke/week10.html
// x runs from the front of the chair to the back, w across it, z up. 0, 0 is the middle of the big arc.
const chair = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { cos, sin, PI, min, max, hypot, abs, round, ceil } = Math, deg = PI / 180;
  const T = 1.207, IN = 55, AT = [-16.9, -5.6, 5.6, 16.9]; // the wood, the room between the sides, and where the supports stand
  const P = [-14.05, 5.57], S = [cos(10 * deg), -sin(10 * deg)], B = [sin(20 * deg), cos(20 * deg)]; // the seat leans back 10 degrees, the back 20
  const seat = (s, off = 0) => [P[0] + (s - 35) * S[0] - off * S[1], P[1] + (s - 35) * S[1] + off * S[0]]; // s from the front edge, off above the middle of the wood
  const back = (t, off = 0) => [P[0] + t * B[0] + off * B[1], P[1] + t * B[1] - off * B[0]];               // t up from where the two lines meet, off behind it

  // Points along an arc around c, from one point to another (both near it), and where a line meets one.
  const arc = (c, r, from, to) => { const a = Math.atan2(from[1], from[0] - c), b = Math.atan2(to[1], to[0] - c), n = max(2, ceil(abs(b - a) * r / 1.2)); return Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [c + r * cos(t), r * sin(t)]; }); };
  const cross = (line, c, r, a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2, d = p => hypot(line(p)[0] - c, line(p)[1]) - r; if (d(a) * d(m) <= 0) b = m; else a = m; } return line(a); };
  const up = (c, r, z, side) => [c + side * Math.sqrt(r * r - z * z), z]; // on the arc, at a height
  const slot = (line, a, b) => [line(a, -T / 2), line(b, -T / 2), line(b, T / 2), line(a, T / 2)];
  const notch = x => [[x - 2.5, 0], [x - 2.5, T], [x + 2.5, T], [x + 2.5, 0]];

  // Three rings make the side: radius 38 to 50 and 13 to 25 around 0, 35 to 47 around -38.
  const A = [50 * cos(85 * deg), 50 * sin(85 * deg)], A2 = [38 * cos(85 * deg), 38 * sin(85 * deg)];
  const meet = (r, c, q) => { const x = (r * r - q * q + c * c) / (2 * c); return [x, Math.sqrt(r * r - x * x)]; }; // two rings, around 0 and around c
  const side = [[
    ...arc(0, 50, [-50, 0], A), ...arc(0, 38, A2, meet(38, -38, 47)), ...arc(-38, 47, meet(38, -38, 47), [9, 0]), ...notch(3).reverse(),
    ...arc(-38, 35, [-3, 0], meet(13, -38, 35)), ...arc(0, 13, meet(13, -38, 35), [-13, 0]), ...notch(-19).reverse(),
    ...arc(0, 25, [-25, 0], meet(25, -38, 35)), ...arc(-38, 35, meet(25, -38, 35), meet(38, -38, 35)), ...arc(0, 38, meet(38, -38, 35), [-38, 0]), ...notch(-44).reverse(),
  ], ...[[2, 5], [7, 10], [27, 33]].map(([a, b]) => slot(seat, a, b)), ...[5.35, 11.85, 18.4, 24.9, 37.8, 42.9].map(t => slot(back, t - 1.5, t + 1.5))];
  // The back and the seat: a rectangle with tabs on both ends and four slots. Along it, then across.
  const board = (from, to, tabs, middle, long) => [[
    [from, -IN / 2], ...tabs.flatMap(([a, b]) => [[a, -IN / 2], [a, -IN / 2 - T], [b, -IN / 2 - T], [b, -IN / 2]]), [to, -IN / 2],
    [to, IN / 2], ...[...tabs].reverse().flatMap(([a, b]) => [[b, IN / 2], [b, IN / 2 + T], [a, IN / 2 + T], [a, IN / 2]]), [from, IN / 2],
  ], ...AT.map(w => [[middle - long / 2, w - T / 2], [middle + long / 2, w - T / 2], [middle + long / 2, w + T / 2], [middle - long / 2, w + T / 2]])];
  // A support is the part of a ring between the floor and the board it holds up, with a tab at each end.
  const foot = x => [[x - 3.05, T], [x - 3.05, 0], [x + 3.05, 0], [x + 3.05, T]];
  const under = s => seat(s, -T / 2), behind = t => back(t, T / 2);
  const front = [[up(0, 50, T, -1), ...foot(-44), ...arc(0, 38, up(0, 38, T, -1), cross(under, 0, 38, 5, 20)), under(8.8), seat(8.8, T / 2), seat(4.2, T / 2), under(4.2), ...arc(0, 50, cross(under, 0, 50, -5, 5), up(0, 50, T, -1))]];
  const rear = [[...foot(3), ...arc(-38, 47, up(-38, 47, T, 1), cross(behind, -38, 47, 15, 45)), behind(23.9), back(23.9, -T / 2), back(19.3, -T / 2), behind(19.3), ...arc(-38, 35, cross(behind, -38, 35, 5, 25), up(-38, 35, T, 1))]];

  // A piece: its loops (the outline, then the slots) in its own flat plane, that plane in space, and the way it slides in.
  const flat = (name, loops, w, slide) => ({ name, loops, o: [0, w, 0], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0], slide });
  const pieces = () => [
    flat('one side', side, -(IN + T) / 2, [0, -30, 0]),
    { name: 'the back', loops: board(1.2, 46.4, [5.35, 11.85, 18.4, 24.9, 37.8, 42.9].map(t => [t - 1.5, t + 1.5]), 21.6, 4.6), o: [P[0], 0, P[1]], u: [B[0], 0, B[1]], v: [0, 1, 0], n: [B[1], 0, -B[0]], slide: [0, 45, 0] },
    { name: 'the seat', loops: board(0, 35.7, [[2, 5], [7, 10], [27, 33]], 6.5, 4.6), o: [seat(0)[0], 0, seat(0)[1]], u: [S[0], 0, S[1]], v: [0, 1, 0], n: [-S[1], 0, S[0]], slide: [0, 45, 0] },
    flat('the other side', side, (IN + T) / 2, [0, 30, 0]),
    ...AT.map(w => flat('a support for the back', rear, w, [26 * B[1], 0, -26 * B[0]])),
    ...AT.map(w => flat('a support for the seat', front, w, [26 * S[1], 0, -26 * S[0]])),
  ];
  const put = (p, [a, b], c = 0) => [0, 1, 2].map(i => p.o[i] + p.u[i] * a + p.v[i] * b + p.n[i] * c); // a point of a piece, c out of its middle

  // --- drawing ---
  const PLACE = `uniform vec4 view; uniform vec3 eye, slide;
    vec4 place(vec3 q) {
      vec3 p = q + slide - vec3(-20.5, 0., 24.); float c = cos(eye.x), s = sin(eye.x), x = p.y * c - p.x * s, y = p.x * c + p.y * s, w = 1. + (y * cos(eye.y) - p.z * sin(eye.y)) / view.w;
      return vec4(x * view.x, (p.z * cos(eye.y) + y * sin(eye.y)) * view.y + view.z * w, 1.143 * w - .4286, w);
    }`;
  const WOOD = [`attribute vec4 a; varying float tone; ${PLACE} void main() { gl_Position = place(a.xyz); tone = a.w; }`, `precision mediump float; varying float tone; uniform float lit; void main() { gl_FragColor = vec4(mix(vec3(.063, .063, .078), vec3(.62, .65, .78) * tone, lit), 1.); }`];
  // the dots of the display: blue, and white in the middle
  const LIGHT = [`attribute vec4 a; uniform float size; varying float near; ${PLACE} void main() { gl_Position = place(a.xyz); gl_Position.z -= .0007 * gl_Position.w; near = 1. / gl_Position.w; gl_PointSize = size * near; }`,
    `precision mediump float; varying float near; uniform float lit; void main() { float d = 1. - min(1., length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(mix(vec3(.34, .46, 1.), vec3(1.), d * d) * smoothstep(0., .75, d) * lit * near, 1.); }`];

  function drawing(canvas, list) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true }); if (!gl) throw new Error('no WebGL');
    const program = ([v, f]) => {
      const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {}; return { use: () => gl.useProgram(p), at: n => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const wood = program(WOOD), light = program(LIGHT), all = [], runs = [];
    const add = points => { const first = all.length / 4; points.forEach(p => all.push(...p)); return [first, points.length]; };
    // One lamp, high in front and a little to the left. The dark side of the wood keeps a little light.
    const lamp = n => { const L = [-.55, -.35, .76]; return .13 + .26 * max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]); };
    for (const p of list) {
      const all2 = p.loops.flat(), box = [0, 1].map(k => [min(...all2.map(q => q[k])), max(...all2.map(q => q[k]))]), run = { faces: [] };
      for (const side of [-1, 1]) {
        const tone = lamp(p.n.map(k => k * side)), q = uv => [...put(p, uv, side * T / 2), tone];
        run.faces.push([add(p.loops.flatMap(l => l.flatMap((_, i) => [q(all2[0]), q(l[i]), q(l[(i + 1) % l.length])]))), add([[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].map(([i, j]) => q([box[0][i], box[1][j]])))]);
      }
      run.edge = add(p.loops.flatMap((l, k) => l.flatMap((a, i) => {
        const b = l[(i + 1) % l.length], d = [b[1] - a[1], a[0] - b[0]], h = hypot(...d) || 1, n = [0, 1, 2].map(i => (p.u[i] * d[0] + p.v[i] * d[1]) / h), tone = .06 + max(lamp(n), lamp(n.map(x => -x)));
        return [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]].map(([c, s]) => [...put(p, c, s * T / 2), tone]);
      })));
      // dots along each edge on both faces, one on every corner
      run.dots = add(p.loops.flatMap(l => l.flatMap((a, i) => {
          const b = l[(i + 1) % l.length], many = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 1.2));
          return Array.from({ length: many }, (_, j) => [-1, 1].map(s => [...put(p, [a[0] + (b[0] - a[0]) * j / many, a[1] + (b[1] - a[1]) * j / many], s * T / 2), 1])).flat();
      })));
      runs.push(run);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

    return (az, tilt, done) => { // done: how many pieces are in; 3.5 is three, and the fourth half way
      const dpr = min(2, devicePixelRatio || 1), W = round(canvas.clientWidth * dpr), H = round(canvas.clientHeight * dpr); if (!W || !H) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const px = min(W / 90, H / 82), view = [2 * px / W, 2 * px / H, 5 * px / H, 210];
      gl.viewport(0, 0, W, H); gl.clearColor(.063, .063, .078, 1); gl.clearStencil(0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      const part = runs.map((_, i) => { const q = max(0, min(1, done - i)); return { lit: min(1, q * 2.5), off: list[i].slide.map(x => x * (1 - q) ** 3) }; });
      const each = (it, f) => { it.use(); gl.uniform4f(it.at('view'), ...view); gl.uniform3f(it.at('eye'), az, tilt, 0); runs.forEach((run, i) => { if (part[i].lit) { gl.uniform3f(it.at('slide'), ...part[i].off); gl.uniform1f(it.at('lit'), part[i].lit); f(run); } }); };
      each(wood, run => {
        gl.drawArrays(gl.TRIANGLES, ...run.edge);
        for (const [fan, cover] of run.faces) { // a flat shape with holes, without cutting it into triangles: count how often each pixel is covered, paint the odd ones
          gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.stencilFunc(gl.ALWAYS, 0, 1); gl.stencilOp(gl.INVERT, gl.INVERT, gl.INVERT); gl.drawArrays(gl.TRIANGLES, ...fan);
          gl.colorMask(true, true, true, true); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.stencilFunc(gl.NOTEQUAL, 0, 1); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO); gl.drawArrays(gl.TRIANGLES, ...cover); gl.disable(gl.STENCIL_TEST);
        }
      });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); light.use(); gl.uniform1f(light.at('size'), max(2.6, px * 1.15)); each(light, run => gl.drawArrays(gl.POINTS, ...run.dots));
    };
  }

  function start(el) {
    const canvas = el.querySelector('canvas'), slider = el.querySelector('input'), text = el.querySelector('.chair-count'), list = pieces(), N = list.length;
    const none = () => { canvas.remove(); el.querySelector('.chair-set').remove(); text.remove(); el.classList.remove('on'); }; // the picture stays
    let paint; try { paint = drawing(canvas, list); } catch { none(); return; } // no WebGL
    canvas.addEventListener('webglcontextlost', () => { if (canvas.isConnected) none(); }); // a phone took the drawing away
    el.classList.add('on');
    let az = .62, tilt = .34, drift = 0, held = null, done = calm.matches ? N : 1, seen = false, begun = calm.matches, sway = 0, last = 0, frame = 0, x = 0, y = 0;
    const say = () => { const n = +slider.value; text.innerHTML = `<b>${n}</b> of ${N} pieces<br>${list[n - 1].name}`; slider.setAttribute('aria-valuetext', `${n} of ${N} pieces, the last one ${list[n - 1].name}`); };
    const next = () => { if (!frame && seen) frame = requestAnimationFrame(tick); };
    function tick(now) {
      frame = 0; if (!canvas.isConnected) return;
      const dt = min(.05, (now - last) / 1000 || .016), goal = +slider.value; last = now;
      if (calm.matches) { done = goal; paint(az, tilt, done); return; }
      if (begun && begun < N) { begun = min(N, begun + dt * 1.5); if (ceil(begun) !== goal) { slider.value = ceil(begun); say(); } } // the first time it goes by itself
      done += Math.sign(goal - done) * min(abs(goal - done), dt * max(1.7, abs(goal - done) * 1.5));
      if (held === null) { sway += dt; drift *= Math.exp(-dt * 1.4); az += (drift + .1 * cos(sway * .4)) * dt; }
      paint(az, tilt, done); next();
    }
    slider.value = calm.matches ? N : 1; say();
    slider.addEventListener('input', () => { begun = N; say(); next(); });
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); held = e.pointerId; x = e.clientX; y = e.clientY; drift = 0; });
    canvas.addEventListener('pointermove', e => {
      if (held !== e.pointerId) return;
      const by = (e.clientX - x) / canvas.clientWidth * -4.5; az += by; drift = drift * .6 + by * 24; x = e.clientX;
      if (e.pointerType === 'mouse') tilt = max(-.1, min(1.3, tilt + (e.clientY - y) / canvas.clientHeight * 2.5)); y = e.clientY; next();
    });
    const drop = e => { if (held === e.pointerId) { held = null; drift = max(-5, min(5, drift)); } };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [.2, 0], ArrowRight: [-.2, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (!k) return; e.preventDefault(); az += k[0]; tilt = max(-.1, min(1.3, tilt + k[1])); next(); });
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); next(); }).observe(canvas);
    new IntersectionObserver((es, me) => { if (es.at(-1).isIntersecting) { begun ||= 1; me.disconnect(); next(); } }, { threshold: .6 }).observe(canvas); // most of it is in view: begin
    new ResizeObserver(next).observe(canvas);
  }
  return { pieces, put, start, T };
})();
