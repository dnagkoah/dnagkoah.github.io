// Thanh tạ 3D: mỗi bánh tạ là một dự án. Một WebGL renderer vẽ cho nhiều "stage" (hero, lifts) rồi chép sang canvas 2D.
import * as THREE from 'three';

const PLATES = [
  { r: 2.25, inner: 1.95, t: 0.28, color: 0xd9261c, metal: 0.25, rough: 0.42, ink: '#F2F3F5', words: ['PANOMIX', '25 KG', 'ICAART 2027'], ticks: true },
  { r: 1.93, inner: 1.63, t: 0.26, color: 0x1b1d22, metal: 0.10, rough: 0.62, ink: '#F2F3F5', words: ['HIREWISE', '20 KG', 'LLM CLIENT'] },
  { r: 1.61, inner: 1.32, t: 0.22, color: 0x59616b, metal: 0.55, rough: 0.45, ink: '#F2F3F5', words: ['LOKO', '15 KG', 'OR-TOOLS'] },
  { r: 1.30, inner: 1.01, t: 0.20, color: 0xdfe3e8, metal: 0.05, rough: 0.55, ink: '#0D0E10', words: ['POMODORO', '10 KG', 'ESP32'] },
  { r: 0.99, inner: 0.66, t: 0.18, color: 0xc9ced6, metal: 0.95, rough: 0.34, ink: '#0D0E10', words: ['DATA PREP', '5 KG'] },
];
let edge = 0;
for (const p of PLATES) { p.slot = edge + p.t / 2; edge += p.t + 0.012; }
const OFF_BAR = 11;
const REST = 5; // giây không ai đụng tới thì thanh tạ nằm yên và ngừng vẽ, đỡ tốn pin
const small = matchMedia('(max-width: 760px)').matches; // điện thoại: chữ khắc và bóng đổ nhỏ bằng nửa vẫn nét, bớt 60 MB bộ nhớ đồ họa
const breathe = () => new Promise(r => setTimeout(r));  // nhường máy một nhịp giữa các việc nặng, để cuộn và bấm không bị khựng
const FOV = 30, SEEN = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

function plateGeometry({ r, t }) {
  const h = t / 2, d = 0.05, hub = 0.56;
  const face = [[0.26, h], [hub, h], [hub + 0.05, h - d], [r - 0.13, h - d], [r - 0.09, h], [r - 0.03, h], [r, h - 0.03]];
  const ring = [...face.map(([x, y]) => [x, -y]), ...face.reverse(), [0.26, -h]];
  // Nhân đôi điểm để LatheGeometry giữ cạnh sắc thay vì làm mượt pháp tuyến.
  const pts = ring.flatMap(([x, y]) => [new THREE.Vector2(x, y), new THREE.Vector2(x, y)]);
  return new THREE.LatheGeometry(pts, 160).rotateZ(-Math.PI / 2);
}

function lettering({ r, inner, ink, words, ticks }) {
  const S = small ? 1024 : 2048, c = S / 2, k = c / r, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const lip = r - 0.13, mid = (inner + lip) / 2 * k, size = (lip - inner) * k * 1.12;
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${size}px "Barlow Condensed", sans-serif`;
  const all = [...words, ...words];
  all.forEach((word, i) => {
    const chars = [...word], w = chars.map(ch => g.measureText(ch).width + size * 0.05);
    let a = i / all.length * Math.PI * 2 - w.reduce((x, y) => x + y, 0) / mid / 2;
    chars.forEach((ch, j) => {
      a += w[j] / mid / 2;
      g.save(); g.translate(c, c); g.rotate(a); g.fillText(ch, 0, -mid + size * 0.04); g.restore();
      a += w[j] / mid / 2;
    });
  });
  if (ticks) for (let i = 0; i < 72; i++) { // vạch 5° quanh vành: 360° của ảnh panorama
    g.save(); g.translate(c, c); g.rotate(i * Math.PI / 36);
    g.fillRect(-S / 1024, -(r - 0.035) * k, S / 512, (i % 6 ? 0.02 : 0.045) * k); g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

function knurling() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#000'; g.lineWidth = 5;
  for (let i = -64; i <= 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(7, 40); tex.anisotropy = 8;
  return tex;
}

// Đèn tuýp phòng gym làm nguồn phản chiếu cho thép.
function gymLights(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x0b0c0f, side: THREE.BackSide })));
  const tube = (x, y, z, w, h, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.03), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  tube(9, 7, 4, 12, 0.7, 26); tube(5, 7, -5, 12, 0.7, 14); tube(13, 1, 9, 0.8, 9, 9);
  tube(12, -4, -9, 1.2, 6, 5); tube(-6, 6, 10, 8, 0.6, 10);
  // Trục tạ nằm dọc theo x nên chỉ phản chiếu phía sau lưng nó.
  tube(-14, 5.2, 3, 9, 1.1, 16); tube(-14, 1, 7, 1.4, 5, 7); tube(-14, -4.5, 4, 8, 0.7, 5);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, 0.012).texture;
  pm.dispose();
  return env;
}

// seated(i): bánh thứ i vừa chạm chỗ trên thanh.
export async function startScene({ stages, reduced, gl, seated }) {
  await Promise.race([document.fonts.load('800 80px "Barlow Condensed"', 'PANOMIX 25 KG'), new Promise(r => setTimeout(r, 2500))]);

  const renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setScissorTest(true);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0d0e10, 9, 24);
  await breathe();
  scene.environment = gymLights(renderer);
  scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(8, 7, 5); key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.bias = -0.0006; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 22 });
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.4);
  rim.position.set(-3, 5, -8);
  scene.add(key, rim);

  const add = (geo, mat, x = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.x = x; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  const rod = (r, len) => new THREE.CylinderGeometry(r, r, len, 64).rotateZ(-Math.PI / 2);
  const steel = new THREE.MeshStandardMaterial({ color: 0xc4c9d1, metalness: 1, roughness: 0.24 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, metalness: 1, roughness: 0.4, bumpMap: knurling(), bumpScale: 1.4 });
  add(rod(0.245, 4.1), steel, 1.45);
  add(rod(0.42, 0.34), steel, -0.19);
  add(rod(0.36, 0.16), steel, -0.44);
  add(rod(0.145, 16), grip, -8.5);
  add(rod(0.19, 0.03), new THREE.MeshStandardMaterial({ color: 0x16181c, metalness: 0.4, roughness: 0.5 }), 3.51);

  const plates = [];
  for (const p of PLATES) {
    await breathe();
    const group = new THREE.Group();
    const body = new THREE.Mesh(plateGeometry(p), new THREE.MeshPhysicalMaterial({
      color: p.color, metalness: p.metal, roughness: p.rough, clearcoat: p.metal < 0.3 ? 0.45 : 0, clearcoatRoughness: 0.35 }));
    body.castShadow = body.receiveShadow = true;
    const text = new THREE.Mesh(new THREE.RingGeometry(0.6, p.r, 160).rotateY(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: lettering(p), transparent: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.5,
        polygonOffset: true, polygonOffsetFactor: -2 }));
    text.position.x = p.t / 2 - 0.048; text.receiveShadow = true;
    // Vạch chia nằm trên mép nổi nên cần thêm một vòng ở sát mép ngoài.
    const lip = new THREE.Mesh(new THREE.RingGeometry(p.r - 0.09, p.r - 0.03, 160).rotateY(Math.PI / 2), text.material);
    const { uv, position: pos } = lip.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getZ(i) / p.r / 2, 0.5 + pos.getY(i) / p.r / 2);
    lip.position.x = p.t / 2 + 0.002;
    group.add(body, text, lip); scene.add(group); plates.push(group);
    renderer.initTexture(text.material.map);
  }

  // Bánh PanoMix kiêm la bàn cho ảnh 360°: kim đứng yên ở đỉnh, vạch trắng quanh vành là hướng của các vật vừa tìm.
  const red = PLATES[0], glow = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const needle = new THREE.Mesh(new THREE.CircleGeometry(0.13, 3, -Math.PI / 2).rotateY(Math.PI / 2), glow);
  needle.position.set(red.slot + red.t / 2, red.r + 0.42, 0); scene.add(needle);
  const marks = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.075).rotateY(Math.PI / 2).rotateX(Math.PI / 2), glow);
    m.position.x = red.t / 2; plates[0].add(m); return m;
  });

  // Bụi phấn trong luồng sáng.
  const N = 170, dust = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dust.set([Math.random() * 12 - 4, Math.random() * 8 - 4, Math.random() * 9 - 3], i * 3);
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'), grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, '#fff'); grad.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = grad; dg.fillRect(0, 0, 32, 32);
  const chalk = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)),
    new THREE.PointsMaterial({ size: 0.045, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.4, depthWrite: false, color: 0xf2f3f5 }));
  scene.add(chalk);

  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  await renderer.compileAsync(scene, camera); // card đồ họa dịch shader ở nền, trang không phải đứng chờ
  const views = stages.map(s => ({
    ...s, ctx: s.canvas.getContext('2d'), w: 0, h: 0, visible: false, shake: 0, px: 0, py: 0, tx: 0, ty: 0, vel: 0, awake: REST, turn: null, marks: [],
    spin: PLATES.map((_, i) => i * 0.5), x: PLATES.map(() => OFF_BAR), tween: PLATES.map(() => null),
  }));

  // x: bánh còn cách chỗ của nó bao xa. Bánh trong vào trước, bánh ngoài ra trước, bánh sau chờ bánh ngay trước nó,
  // nên dù cuộn lên cuộn xuống giữa chừng thì các bánh cũng không đi xuyên nhau.
  function load(view, count, stagger = 0.2) {
    const move = (i, to, ahead) => {
      if (reduced || stagger === null || to && !view.visible) { view.tween[i] = null; view.x[i] = to; return; } // null: đặt sẵn, không trượt; đang khuất thì tháo luôn, khỏi để dở
      if ((view.tween[i]?.to ?? view.x[i]) === to) return;
      view.tween[i] = view.x[i] === to ? null : { from: view.x[i], to, t: ahead ? Math.min(0, ahead.t - stagger) : 0, dur: to ? 0.5 : 0.75 };
    };
    for (let i = 0; i < count; i++) move(i, 0, view.tween[i - 1]);
    for (let i = PLATES.length - 1; i >= count; i--) move(i, OFF_BAR, view.tween[i + 1]);
    if (stagger === null || !view.visible) draw(view, last); // vẽ luôn dù đang khuất, để lúc hiện lại không lóe lên hình cũ
    stir(view);
  }

  // Trả về true khi còn thứ đang chuyển động.
  function step(view, dt) {
    view.tween.forEach((tw, i) => {
      if (!tw) return;
      tw.t += dt; tw.shown ||= view.visible;
      const k = Math.min(1, Math.max(0, tw.t / tw.dur));
      // Bánh vào thì còn đà lúc chạm chỗ, khớp với tiếng đập; bánh ra thì trôi chậm dần.
      view.x[i] = tw.from + (tw.to - tw.from) * (tw.to ? 1 - (1 - k) ** 3 : (1 - (1 - 0.6 * k) ** 3) / 0.936);
      if (k < 1) return;
      view.tween[i] = null; view.x[i] = tw.to;
      if (!tw.to) { view.shake = 1; if (tw.shown) seated(i); } // không ai thấy nó trượt vào thì đừng kêu
    });
    view.vel *= Math.exp(-1.6 * dt);
    view.shake *= Math.exp(-9 * dt);
    view.px += (view.tx - view.px) * Math.min(1, 4 * dt);
    view.py += (view.ty - view.py) * Math.min(1, 4 * dt);
    view.awake = Math.max(0, view.awake - dt);
    const idle = reduced ? 0 : 0.1 * Math.min(1, view.awake);
    PLATES.forEach((_, i) => { view.spin[i] -= (idle + view.vel) * (1 - i * 0.17) * dt; });
    let off = 0;
    if (view.turn !== null) { // la bàn: quay theo đường ngắn nhất tới hướng đang nhìn
      const d = view.turn * 2 * Math.PI - view.spin[0]; off = Math.atan2(Math.sin(d), Math.cos(d));
      view.spin[0] += reduced ? off : off * (1 - Math.exp(-10 * dt));
    }
    return idle > 0 || view.tween.some(Boolean) || Math.abs(view.vel) > 0.004 || view.shake > 0.01 || Math.abs(off) > 0.002
      || Math.abs(view.tx - view.px) + Math.abs(view.ty - view.py) > 0.004;
  }

  function draw(view, now) {
    const { w, h } = view;
    if (!w || !h) return;
    plates.forEach((g, i) => { g.position.x = PLATES[i].slot + view.x[i]; g.rotation.x = view.spin[i]; g.visible = view.x[i] < OFF_BAR; });
    needle.visible = view.turn !== null;
    marks.forEach((m, i) => {
      m.visible = needle.visible && i < view.marks.length;
      const a = -view.marks[i] / 50 * Math.PI, r = red.r + 0.17;
      if (m.visible) { m.position.y = Math.cos(a) * r; m.position.z = Math.sin(a) * r; m.rotation.x = a; }
    });
    // size: đường kính bánh lớn nhất chiếm bao nhiêu phần chiều cao (hoặc chiều rộng) của khung.
    const f = view.frame(w, h), dist = 4.5 / (f.size * SEEN * (f.by === 'w' ? w / h : 1));
    const a = f.angle + view.px * 0.12;
    camera.aspect = w / h;
    camera.position.set(Math.cos(a) * dist + 0.5, f.lift - view.py * 0.6, Math.sin(a) * dist);
    camera.lookAt(0.5, view.shake * 0.04, 0);
    camera.setViewOffset(w, h, -f.x * w, -f.y * h, w, h);
    scene.fog.near = dist - 1; scene.fog.far = dist + 13;
    chalk.rotation.x = now * 0.00003; chalk.visible = !!view.dust;
    renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h);
    renderer.render(scene, camera);
    const pw = view.canvas.width, ph = view.canvas.height, src = renderer.domElement;
    view.ctx.clearRect(0, 0, pw, ph);
    view.ctx.drawImage(src, 0, src.height - ph, pw, ph, 0, 0, pw, ph);
  }

  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let moving = false;
    // Vừa khuất mà bánh còn đang trượt thì cho trượt nốt; để dở thì lúc cuộn ngược về nó mới chạm chỗ và kêu thừa một tiếng.
    for (const v of views) if (v.visible || v.tween.some(Boolean)) { moving = step(v, dt) || moving; draw(v, now); }
    if (moving) wake();
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function stir(view) { view.awake = REST; wake(); }
  document.addEventListener('visibilitychange', wake);

  function resize() {
    for (const v of views) {
      v.w = v.canvas.clientWidth; v.h = v.canvas.clientHeight;
      v.canvas.width = Math.round(v.w * dpr); v.canvas.height = Math.round(v.h * dpr);
    }
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.max(1, ...views.map(v => v.w)), Math.max(1, ...views.map(v => v.h)), false);
    wake();
  }
  const sized = new ResizeObserver(resize);
  const seen = new IntersectionObserver(es => {
    for (const e of es) views.find(v => v.canvas === e.target).visible = e.isIntersecting;
    wake();
  });
  for (const v of views) {
    sized.observe(v.canvas); seen.observe(v.canvas);
    let drag = null;
    v.canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; v.canvas.setPointerCapture(e.pointerId); });
    v.canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      v.vel = THREE.MathUtils.clamp(v.vel + (e.clientX - drag[0] + e.clientY - drag[1]) * 0.02, -9, 9);
      drag = [e.clientX, e.clientY]; stir(v);
    });
    for (const t of ['pointerup', 'pointercancel']) v.canvas.addEventListener(t, () => { drag = null; });
  }
  if (!reduced && matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => {
    for (const v of views) { v.tx = e.clientX / innerWidth - 0.5; v.ty = e.clientY / innerHeight - 0.5; }
    wake();
  }, { passive: true });
  let lastY = scrollY;
  if (!reduced) addEventListener('scroll', () => {
    for (const v of views) v.vel = THREE.MathUtils.clamp(v.vel + (scrollY - lastY) * 0.0016, -5, 5);
    lastY = scrollY; wake();
  }, { passive: true });

  return {
    total: PLATES.length, plates: PLATES,
    load: (i, count, stagger) => load(views[i], count, stagger),
    look: (i, turn) => { views[i].turn = turn; stir(views[i]); },  // 0..1 vòng tính từ mép trái ảnh, null: thôi làm la bàn
    mark: (i, percents) => { views[i].marks = percents; wake(); },
  };
}
