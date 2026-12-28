// Màn mở của từng dự án: bánh tạ lăn vào để lại cái tên, máy quay đuổi theo, rồi bánh tạ mở ra.
// u đếm bằng màn hình, tính từ lúc mép trên của màn mở chạm đáy cửa sổ. u = 1 là lúc nó vừa ghim lại.
const root = document.documentElement;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const part = (u, from, to) => cl((u - from) / (to - from));
const small = matchMedia('(max-width: 760px)').matches;

// Khung vật đánh dấu tay trên ảnh gốc 8192×4096, đổi sang % của dải ảnh gym.webp: [x, y, rộng, cao].
export const SEE = {
  one: [[72.28, 40.2, 2.72, 8.4]],
  ask: [[3.61, 51.6, 2.12, 7.6], [10.05, 50.9, 1.6, 8.3], [15.93, 49.6, 2.98, 10.6], [34.52, 37.3, 2.36, 12.5], [44.49, 33.4, 4.53, 14.3], [57.03, 37.7, 2.64, 12.9]],
  none: [[7.1, 47.5, 2.2, 23.5], [8.15, 57.8, 2.06, 15.1], [10.08, 58.1, 2.21, 13.8]],
  all: [[24.91, 56.8, .82, 3.7], [25.73, 56.6, .79, 3.8], [26.51, 56.6, .78, 3.7], [27.28, 56.5, .77, 3.7], [27.99, 56.6, .73, 3.6], [28.71, 56.6, .71, 3.6],
    [25.76, 62.2, .82, 3.8], [27.28, 62.1, .83, 4.1], [25.74, 67.2, .81, 4.1], [26.55, 67.2, .76, 3.9], [27.86, 66.9, .71, 3.7],
    [66.06, 57.6, .49, 2.5], [66.54, 57.4, .33, 2.3], [66.83, 57.4, .39, 2], [66.08, 60.6, .48, 2.4], [66.8, 60.1, .43, 2]],
};

// Con số trong lỗ bánh tạ, theo mức đã mở t.
const HUB = [null,
  t => [0, 35, 60, 75, 85, 95, 100][cl(Math.floor(t * 8 + 0.1), 0, 6)],
  t => { const h = Math.round(16 + 28 * t) / 2; return `${Math.floor(h)}:${h % 1 ? '30' : '00'}`; },
  t => { const s = Math.round(1500 * (1 - cl(t * 1.25))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; },
  t => { const f1 = (0.885 - 0.174 * ease(t)).toFixed(3); return root.lang === 'vi' ? f1.replace('.', ',') : f1; }];

const posters = [...document.querySelectorAll('.roll')].map((el, i) => {
  const [pin, floor, wall, name, under, disc, ink, hub, tell] = ['.pin', '.floor', '.wall', '.name', '.under', '.disc', '.ink', '.hub', '.tell'].map(s => el.querySelector(s));
  return { el, pin, floor, wall, name, under, disc, ink, hub, tell, count: HUB[i], u: null };
});

// ---- Căn phòng 360° của PanoMix ----
const TAU = Math.PI * 2, IN = 2.4, STOP = 0.6, OUT = IN + 4 * STOP;   // bốn câu lệnh, mỗi câu 0,6 màn hình
const az = x => (x / 100 + 0.40167) * TAU, el = y => Math.PI * (0.5 - (0.28889 + y / 100 * 0.37778));   // % trên dải ảnh đổi ra hướng nhìn
const STOPS = [['one', 73.6, 0.1, 1.5], ['none', 110, -0.09, 1.1], ['all', 126.8, -0.1, 1.75], ['ask', 147, 0.05, 1]];   // hướng, ngẩng, phóng: đầu chỉ quay một chiều
const [canvas, boxes, compass, steps, caps] = ['canvas', '.boxes', '.compass', '.steps', '.caps'].map(s => posters[0].el.querySelector('.room ' + s));
const says = [...caps.children], dots = [...steps.children];
const groups = STOPS.map(([kind]) => SEE[kind].map(([x, y, w, h], i) => {
  const box = Object.assign(document.createElement('i'), { className: 'box' + ({ none: ' near', all: ' ball' }[kind] ?? '') });
  if (kind === 'ask') box.dataset.n = i + 1;
  boxes.append(box);
  return { box, i, a: [az(x), az(x + w)], e: [el(y), el(y + h)], uv: [x / 100 + 0.40167, 0.28889 + y / 100 * 0.37778, w / 100, h / 100 * 0.37778] };
}));
let gl, at, ready = 0;   // ready: 0 ảnh chưa nạp xong nên bánh tạ còn đóng, 1 mở được

function gaze(u) {
  const first = az(STOPS[0][1]);
  if (u < IN) return { yaw: first - mix(5.4, 0.95, ease(part(u, 1.55, IN))), pitch: STOPS[0][2], zoom: 1, i: -1, t: 0 };
  const i = Math.min(STOPS.length - 1, Math.floor((u - IN) / STOP)), t = (u - IN) / STOP - i, [, x, pitch, zoom] = STOPS[i], was = STOPS[i - 1], go = ease(cl(t / 0.42));
  return { yaw: mix(was ? az(was[1]) + 0.07 : first - 0.95, az(x) - 0.07, go) + 0.14 * cl((t - 0.42) / 0.58, 0, 3), pitch: mix(was ? was[2] : pitch, pitch, go), zoom: mix(was ? was[3] : 1, zoom, go), i, t };
}

function room({ W, H, u, pin }, pan, into, x, y, s) {
  const g = gaze(u), R = s * 0.4, f = Math.max(W * 0.5, H * 0.62) * g.zoom, d = mix(1, 0.12, into), k = Math.exp(mix(Math.log(1.5), Math.log(R / f), into));
  const low = H < 480 ? 0.17 : W < H ? 0.07 : 0;   // màn hẹp hay thấp thì chữ chiếm nhiều chỗ: cúi máy xuống cho vật nằm cao hơn chữ
  const pitch = mix(-Math.PI / 2, g.pitch - low, into), iris = ready * ease(part(pan, 0.3, 1)), dim = into < 1 ? 0 : part(g.t, 0.48, 0.58) * (1 - part(g.t, 0.95, 1)), shown = part(into, 0.8, 1);
  pin.classList.toggle('in', into === 1);
  for (const node of [caps, steps, compass]) node.style.setProperty('--in', shown);
  compass.style.setProperty('--deg', f * Math.PI / 180 + 'px'); compass.style.setProperty('--x', W / 2 - g.yaw * f + 'px');
  dots.forEach((d, i) => d.classList.toggle('good', i <= g.i));
  says.forEach((li, i) => { const t = (u - IN) / STOP - i; li.style.opacity = part(t, 0.16, 0.3) * (1 - part(t, 0.96, 1.04)); li.lastElementChild.style.opacity = part(t, 0.5, 0.6); });

  boxes.classList.toggle('on', dim > 0);
  const S = Math.sin(pitch), C = Math.cos(pitch);
  const spot = (a, e) => { const X = Math.sin(a - g.yaw) * Math.cos(e), Y = Math.sin(e), Z = -Math.cos(a - g.yaw) * Math.cos(e), z = Z * C - Y * S; return z > -0.25 ? null : [W / 2 + X / (d - z) * f, H / 2 - (Y * C + Z * S) / (d - z) * f]; };
  groups.forEach((list, n) => { for (const { box, i, a, e } of list) {
    const p = n === g.i && dim ? a.flatMap(a => e.map(e => spot(a, e))) : [null], ok = !p.includes(null);
    box.classList.toggle('up', ok); if (!ok) continue;
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), l = Math.min(...xs), o = Math.min(...ys);
    box.style.cssText = `--i:${i};translate:${l}px ${o}px;width:${Math.max(...xs) - l}px;height:${Math.max(...ys) - o}px`;
  } });

  if (!gl) return;
  const px = canvas.width / W, r = Math.ceil(R * iris * px) + 1, cx = x * px, cy = canvas.height - y * px;
  gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); if (!iris) return;
  gl.enable(gl.SCISSOR_TEST); gl.scissor(cx - r, cy - r, 2 * r, 2 * r);
  gl.uniform4f(at.disc, cx, cy, R * px, iris); gl.uniform4f(at.eye, k, d, pitch, g.yaw); gl.uniform2f(at.dim, dim, STOPS[g.i]?.[0] === 'none' ? 0.8 : 1.12);   // vật trông hao hao thì chỉ sáng vừa
  const lit = new Float32Array(64); groups[g.i]?.forEach(({ uv }, i) => lit.set(uv, i * 4));
  gl.uniform4fv(at.lit, lit);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// Mắt lùi ra sau tâm cầu một khoảng d: d = 1 cho "hành tinh nhỏ" trên mặt bánh tạ, d gần 0 là máy ảnh thường.
const DRAW = `#version 300 es
precision highp float;
uniform sampler2D map, band; uniform vec4 disc, eye, lit[16]; uniform vec2 dim; out vec4 color;
void main() {
  vec2 l = (gl_FragCoord.xy - disc.xy) / disc.z; float r = length(l), a = clamp((disc.w - r) * disc.z, 0., 1.), d = eye.y;
  if (a == 0.) discard;
  vec3 v = normalize(vec3(l * eye.x, -1.)); float b = d * v.z; vec3 c = vec3(0., 0., d) + (sqrt(b * b + 1. - d * d) - b) * v;
  float s = sin(eye.z), q = cos(eye.z); vec3 w = vec3(c.x, c.y * q - c.z * s, c.y * s + c.z * q);
  vec2 p = vec2((eye.w + atan(w.x, -w.z)) / 6.2831853, .5 - asin(clamp(w.y, -1., 1.)) / 3.1415927);
  float found = 0.;   // trong khung đáp án thì sáng, ngoài khung thì tối đi
  if (dim.x > 0.) for (int i = 0; i < 16; i++) { vec2 e = p - lit[i].xy - lit[i].zw * .5; e.x = fract(e.x + .5) - .5; e = abs(e) - lit[i].zw * .5; if (lit[i].z > 0.) found = max(found, smoothstep(.001, -.001, max(e.x, e.y))); }
  vec2 m = vec2(p.x - .40167, (p.y - .28889) / .37778);   // tầm ngang mắt có dải ảnh nét gấp ba, dùng khi đã đứng trong phòng
  vec3 rgb = mix(texture(map, p).rgb, texture(band, m).rgb, smoothstep(0., .05, min(m.y, 1. - m.y)) * smoothstep(.8, .3, d));
  rgb *= mix(1., mix(.36, dim.y, found), dim.x) * mix(1., .25 + .75 * smoothstep(1., .86, r / disc.w), smoothstep(.2, 1., d));
  color = vec4(rgb * a, a);
}`;
async function open() {
  gl = null; ready = 0;
  const g = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!g) throw new Error('no hardware WebGL');
  const photos = await Promise.all(['gym360', small || g.getParameter(g.MAX_TEXTURE_SIZE) < 6144 ? 'gym360-band-m' : 'gym360-band'].map(async name => createImageBitmap(await (await fetch(`assets/${name}.webp`)).blob())));
  const prog = g.createProgram();
  for (const [type, src] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID << 1 & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }'], [g.FRAGMENT_SHADER, DRAW]]) {
    const sh = g.createShader(type); g.shaderSource(sh, src); g.compileShader(sh); g.attachShader(prog, sh);
  }
  g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog));
  g.useProgram(prog); at = Object.fromEntries(['disc', 'eye', 'lit', 'dim'].map(n => [n, g.getUniformLocation(prog, n)]));
  for (const [i, photo] of photos.entries()) {
    g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texStorage2D(g.TEXTURE_2D, 1, g.RGB8, photo.width, photo.height);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_T', 'CLAMP_TO_EDGE']]) g.texParameteri(g.TEXTURE_2D, g['TEXTURE_' + k], g[v]);
    for (let y = 0; y < photo.height; y += 256) {   // mỗi khung hình một dải: nạp cả ảnh một lần thì máy yếu khựng lại đúng lúc bánh tạ đang lăn
      await new Promise(requestAnimationFrame);
      g.pixelStorei(g.UNPACK_SKIP_ROWS, y); g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, photo.width, Math.min(256, photo.height - y), g.RGB, g.UNSIGNED_BYTE, photo);
    }
    photo.close();
  }
  g.uniform1i(g.getUniformLocation(prog, 'band'), 1);
  gl = g; measure();
}
const tryOpen = () => open().catch(err => { console.warn('Keeping the plate closed:', err.message); root.classList.remove('dive'); measure(); });

// ---- Vẽ một màn mở ở mốc u ----
let deep = 0;   // chiều cao căn phòng, tính cả phần nằm sau thanh địa chỉ
function measure() {
  for (const r of posters) {
    const W = r.pin.clientWidth, H = r.pin.clientHeight, s = r.disc.offsetWidth, to = { x: r.disc.offsetLeft + s / 2, y: r.disc.offsetTop + s / 2, s };   // chỗ bánh tạ nằm khi đã mở, do CSS xếp
    const base = r.under.offsetTop, D = Math.min(W * (W < H * 1.3 ? 0.78 : 0.36), base - 70);   // đứng trên sàn mà không chạm menu
    Object.assign(r, { W, H, D, to, base, end: r.el.offsetHeight / H - 0.15, rest: -Math.max(0.62, (W - to.x) / s) * D });   // lăn ra xa vừa đủ để lúc máy quay đuổi theo, cái tên trượt hẳn khỏi khung
  }
  deep = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio, 1.5), w = Math.round(canvas.clientWidth * dpr), h = Math.round(deep * dpr);
  if (gl && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  wake();
}

function draw(r) {
  const { u, W, H, D, to, rest, base } = r, dive = r === posters[0] && root.classList.contains('dive');
  const rolled = part(u, 0.25, 1.45), pan = ease(part(u, 1.55, 2.05)), into = dive ? ready * ease(part(u, 1.7, IN)) * (1 - ease(part(u, OUT, OUT + 0.5))) : 0;
  let x = mix(W + D / 2, rest, rolled), y = base - D / 2, s = D;
  r.ink.style.rotate = (x - rest) / (D / 2) + 'rad';                                   // lăn không trượt, dừng lại thì chữ đứng thẳng
  r.name.style.clipPath = x > 0 ? `inset(-20% 0 -20% ${x}px)` : 'none';                // bánh tạ lăn qua tới đâu, chữ hiện ra tới đó
  r.under.style.opacity = part(rolled, 0.62, 0.8);
  x = mix(x, to.x, pan); y = mix(y, to.y, pan); s *= (to.s / D) ** pan;
  if (into) { x = mix(x, W / 2, into); y = mix(y, H / 2, into); s *= (1.3125 * Math.hypot(W, deep) / s) ** into; }
  const z = s / D;
  r.wall.style.transform = pan ? `translate(${x - rest * z}px, ${y - (base - D / 2) * z}px) scale(${z})` : 'none';   // tường, sàn và chữ đứng yên trong cùng một không gian, chỉ có máy quay di chuyển
  r.floor.style.transform = `scaleY(${Math.max(0, 1 - (y + s / 2) / H)})`;
  r.disc.style.transform = `translate(${x - to.x}px, ${y - to.y}px) scale(${s / to.s})`;
  r.tell.style.opacity = dive ? part(u, OUT + 0.35, OUT + 0.5) : part(u, 1.95, 2.1);
  const t = part(u, 2.25, r.end); r.pin.style.setProperty('--t', t); if (r.hub) r.hub.textContent = r.count(t);   // bánh đứng yên, chữ hiện đủ rồi mặt số mới chạy
  r.pin.style.setProperty('--face', part(u, 1.8, 2));
  if (dive) room(r, pan, into, x, y, s);
  r.pin.style.opacity = 1;
}

let raf = 0, last = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000), rects = posters.map(r => r.el.getBoundingClientRect()); let moving = false;
  raf = 0; last = now;
  if (gl && ready < 1) { ready = Math.min(1, ready + dt * 2.5); moving = true; }
  posters.forEach((r, i) => {
    const { top, bottom } = rects[i], to = (r.H - top) / r.H;
    if (!r.H || top > innerHeight * 2 || bottom < -innerHeight) { r.u = null; return; }   // còn xa: nghỉ
    const lag = to - (r.u ?? to); r.u = Math.abs(lag) < 5e-4 ? to : to - lag * Math.exp(-13 * dt);
    moving ||= r.u !== to;
    draw(r);
  });
  if (moving) wake();
}
function wake() { raf ||= requestAnimationFrame(tick); }

if (root.classList.contains('flow')) {
  const sized = new ResizeObserver(measure); posters.forEach(r => { sized.observe(r.pin); sized.observe(r.tell); });   // chữ đổi số dòng (đổi ngôn ngữ, font vừa tải) thì chỗ của bánh tạ cũng đổi
  addEventListener('scroll', wake, { passive: true }); addEventListener('click', wake);   // click: vừa đổi ngôn ngữ thì viết lại con số
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; ready = 0; wake(); });
  canvas.addEventListener('webglcontextrestored', tryOpen);
  // Bánh tạ đứng chờ ở ngoài mép phải nên trình duyệt tưởng chưa cần tới, bánh lăn vào rồi mới tải mặt bánh. Vừa bắt đầu cuộn thì nạp luôn.
  addEventListener('scroll', () => { for (const img of document.querySelectorAll('.iron img')) img.loading = 'eager'; }, { once: true });
  // Ảnh 360° nặng nhất trang nên chỉ nạp khi màn mở còn cách một màn hình.
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); tryOpen(); } }, { rootMargin: '100% 0px' }).observe(posters[0].el);
}
