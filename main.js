import { SEE } from './posters.js';
import { unlock, prepare, play as clang, volume } from './sound.js';
const root = document.documentElement;
const one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tiếng Anh nằm sẵn trong HTML, tiếng Việt nằm trong data-vi (nội dung) và data-vi-<thuộc tính> của từng thẻ.
const texts = all('[data-vi]').map(el => ({ el, en: el.innerHTML, vi: el.dataset.vi }));
// Số trong thẻ và bảng: bản tiếng Việt dùng dấu phẩy thập phân.
for (const el of all('.num:not([data-vi]), .dumb td, .cross td, .axis span, .hub'))
  if (/\d\.\d/.test(el.innerHTML) && !el.querySelector('[style]')) texts.push({ el, en: el.innerHTML, vi: el.innerHTML.replace(/(\d)\.(\d)/g, '$1,$2') });
const attrs = ['alt', 'href', 'aria-label'].flatMap(name =>
  all(`[data-vi-${name}]`).map(el => ({ el, name, en: el.getAttribute(name), vi: el.getAttribute(`data-vi-${name}`) })));
function setLang(lang) {
  root.lang = lang;
  for (const t of texts) t.el.innerHTML = t[lang];
  for (const a of attrs) a.el.setAttribute(a.name, a[lang]);
  for (const b of all('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
}
for (const b of all('[data-lang]')) b.addEventListener('click', () => {
  setLang(b.dataset.lang);
  try { localStorage.lang = b.dataset.lang; } catch {}
});
let saved; try { saved = localStorage.lang; } catch {}
if ((new URLSearchParams(location.search).get('lang') || saved) === 'vi') setLang('vi');

const top = one('.top');
const solid = () => top.classList.toggle('solid', scrollY > innerHeight * 0.4);
addEventListener('scroll', solid, { passive: true }); solid();

// Mục đang đọc sáng lên trên menu.
const tabs = new Map(all('.top nav a').map(a => [one(a.hash), a]));
const here = new IntersectionObserver(es => {
  for (const e of es) e.isIntersecting ? tabs.get(e.target).setAttribute('aria-current', 'true') : tabs.get(e.target).removeAttribute('aria-current');
}, { rootMargin: '-50% 0px -50% 0px' });
for (const part of tabs.keys()) here.observe(part);

// Thanh số liệu và biểu đồ chạy từ 0 khi cuộn tới.
const reveal = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add('on'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -18% 0px' });
all('.meter, .chart').forEach(el => reveal.observe(el));

// Vòng tạ trên từng công cụ: dự án nào đã dùng nó.
const NAMES = ['PanoMix', 'HireWise', 'Loko', 'Pomodoro', 'Data preprocessing'];
for (const dd of all('[data-on]')) for (const n of dd.dataset.on.split(' '))
  dd.insertAdjacentHTML('beforeend', `<i class="plate p${n}" role="img" aria-label="${NAMES[n - 1]}" title="${NAMES[n - 1]}"></i>`);

const copy = one('.copy'), mail = one('.mail');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(mail.textContent);
    copy.classList.add('ok'); setTimeout(() => copy.classList.remove('ok'), 2000);
  } catch { getSelection().selectAllChildren(mail); } // không được phép copy thì bôi đen sẵn để người xem tự copy
});

// ---- Làm robot trong phòng gym 360° ----
const AIM = { one: 73.6, ask: 47, none: 10, all: 27 }; // xoay tới đâu (%) khi hiện đáp án
const MARKS = { one: [73.6], ask: [4.7, 10.9, 17.4, 35.7, 46.8, 58.4], none: [], all: [27.3, 66.5] };

let bar; // thanh tạ 3D, có sau khi nạp xong
const play = one('.play'), pano = one('.pano'), strip = one('.strip'), next = one('.next');
const rounds = all('.rounds li'), dots = all('.tally i'), picks = all('.answers button');
let round = 0, playing = false;
const look = () => bar?.look(1, playing ? (pano.scrollLeft + pano.clientWidth / 2) / strip.offsetWidth : null);
const turnTo = (percent, smooth) => pano.scrollTo({ left: percent / 100 * strip.offsetWidth - pano.clientWidth / 2, behavior: smooth && !reduced ? 'smooth' : 'instant' });

// Cuộn vừa đủ để thấy hết, không khuất sau menu trên hay menu dưới; đang thấy rồi thì đứng yên.
const bring = s => one(s).scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
function start(i) {
  round = i % rounds.length;
  if (!round) dots.forEach(d => { d.className = ''; });
  rounds.forEach((r, j) => r.classList.toggle('now', j === round));
  play.classList.remove('done', 'good', 'bad');
  play.classList.toggle('last', round === rounds.length - 1);
  picks.forEach(b => { b.className = ''; b.removeAttribute('aria-pressed'); });
  for (const el of [next, ...all('.verdict b')]) el.hidden = true;
  strip.querySelectorAll('.box').forEach(b => b.remove());
  bar?.mark(1, []);
}
for (const b of picks) b.addEventListener('click', () => {
  if (play.classList.contains('done')) return;
  const { ok } = rounds[round].dataset, good = b.value === ok;
  play.classList.add('done', good ? 'good' : 'bad');
  dots[round].className = good ? 'good' : 'bad';
  b.setAttribute('aria-pressed', 'true');
  for (const p of picks) p.className = p.value === ok ? 'yes' : p === b ? 'no' : '';
  one('.verdict .yes').hidden = !good; one('.verdict .no').hidden = good; next.hidden = false;
  const kind = { none: ' near', all: ' ball' }[ok] || '';
  strip.insertAdjacentHTML('beforeend', SEE[ok].map(([x, y, w, h], i) =>
    `<i class="box${kind}"${ok === 'ask' ? ` data-n="${i + 1}"` : ''} style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;--i:${i}"></i>`).join(''));
  bar?.mark(1, MARKS[ok]);
  turnTo(AIM[ok], true);
  bring('.now .out');
});
next.addEventListener('click', () => { start(round + 1); bring('.now .say'); picks[0].focus({ preventScroll: true }); });

let drag = null; // chuột thì kéo ảnh, cảm ứng thì trình duyệt tự cuộn
pano.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.closest('.strip')) { drag = e.clientX + pano.scrollLeft; pano.setPointerCapture(e.pointerId); } });
pano.addEventListener('pointermove', e => { if (drag !== null) pano.scrollLeft = drag - e.clientX; });
for (const t of ['pointerup', 'pointercancel']) pano.addEventListener(t, () => { drag = null; });
pano.addEventListener('scroll', look, { passive: true });
new ResizeObserver(() => { if (!pano.scrollLeft) turnTo(40); look(); }).observe(pano);
new IntersectionObserver(([e]) => { playing = e.isIntersecting; look(); }, { rootMargin: '-25% 0px -25% 0px' }).observe(one('.view'));

// ---- Thanh tạ ở phần dự án đi theo khối chữ đang đọc ----
const stage = one('.stage'), blocks = all('.bare, .lift'), inView = new Set();
const follow = new IntersectionObserver(es => {
  for (const e of es) inView[e.isIntersecting ? 'add' : 'delete'](e.target);
  const block = blocks.findLast(b => inView.has(b));
  if (block && block !== stage.parentNode) block.prepend(stage);
});
blocks.forEach(b => follow.observe(b));

// ---- Tiếng tạ gang mỗi lần một bánh chạm chỗ ----
const speaker = one('.sound');
let sound = false, muted; try { muted = localStorage.sound === 'off'; } catch {}
async function setSound(on) {
  if (on) await unlock();
  sound = on; volume(on); speaker.setAttribute('aria-pressed', on);
  if (on && bar) prepare(bar.plates);
}
const seated = i => { if (sound) clang(i); };
const rack = () => bar.load(0, bar.total, 0.28);
// Trình duyệt chặn tiếng tới khi người xem bấm hoặc gõ phím lần đầu, nên loa hiện là đang tắt cho tới lúc đó.
// Màn hình nhỏ không có thanh tạ ở phần dự án (stage bị ẩn), nên chỉ bật khi bấm đúng nút loa.
for (const t of ['click', 'keydown']) addEventListener(t, e => { if (!sound && !muted && stage.offsetWidth && speaker.offsetWidth && !speaker.contains(e.target)) setSound(true); });
speaker.addEventListener('click', async () => {
  muted = sound; try { localStorage.sound = muted ? 'off' : 'on'; } catch {}
  await setSound(!muted);
  if (muted || !bar) return;
  // Vừa bật thì phải nghe được ngay: ở đầu trang thì lắp lại cả dàn tạ, chỗ khác thì gõ một tiếng.
  if (top.classList.contains('solid')) return prepare(bar.plates).then(() => clang(2));
  bar.load(0, 0, 0); setTimeout(rack, 350);
});

// ---- Thanh tạ 3D nạp sau cùng; máy không có GPU thì giữ ảnh tĩnh ----
const hero = one('.hero');
const phone = matchMedia('(max-width: 560px) and (max-aspect-ratio: 13/10)').matches; // có sẵn ảnh tĩnh, không cần vội
// Màn hình dọc: tạ nằm trong khoang mà CSS chừa sẵn giữa menu và tên (.hero::before), trùng khít với ảnh tĩnh.
const portrait = matchMedia('(max-aspect-ratio: 13/10)');
function above(w, h) {
  const bay = parseFloat(getComputedStyle(hero, '::before').height), foot = one('.hero-text').offsetTop + 24;
  return { size: Math.min(0.92, bay / w), by: 'w', angle: 0.55, lift: 1, x: 0.04, y: (foot - bay / 2) / h - 0.5 };
}
const loaded = () => document.readyState === 'complete' || new Promise(r => addEventListener('load', r, { once: true }));
try {
  if (phone) { await loaded(); await new Promise(r => setTimeout(r, 600)); } // ngay cả việc dò GPU cũng làm chậm lần hiện đầu tiên
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no hardware WebGL');
  await loaded();
  const { startScene } = await import('./scene.js');
  bar = await startScene({
    gl, reduced, seated,
    stages: [
      { canvas: one('.hero canvas'), dust: true, frame: (w, h) => portrait.matches
        ? above(w, h)
        : w / h < 1.5 ? { size: 0.58, by: 'w', angle: 0.5, lift: 1.05, x: 0.33, y: -0.018 }
        : { size: 0.9, by: 'h', angle: 0.5, lift: 1.05, x: 0.285, y: -0.018 } },
      { canvas: one('.stage canvas'), frame: (w, h) => w / h > 1.1
        ? { size: 0.8, by: 'h', angle: 0.6, lift: 1.1, x: 0.04, y: 0 }
        : { size: 0.84, by: 'w', angle: 0.6, lift: 1.1, x: 0.03, y: 0 } },
      { canvas: one('footer canvas'), frame: () => ({ size: 0.62, by: 'h', angle: 1.2, lift: 0.7, x: 0.02, y: 0 }) },
    ],
  });
  if (sound) prepare(bar.plates);
  phone && !sound ? bar.load(0, bar.total, null) : rack();
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('live')));
  const lifts = all('.lift');
  // Thanh tạ vừa vào trọn màn hình thì bánh của dự án đó trượt lên. Theo dõi cả vùng phía trên vạch, để nhảy tới đâu cũng đếm đúng.
  const loadLifts = () => bar.load(1, lifts.filter(a => a.getBoundingClientRect().top <= innerHeight * 0.15).length);
  const onLine = new IntersectionObserver(loadLifts, { rootMargin: '99999px 0px -85% 0px' });
  lifts.forEach(a => onLine.observe(a));
  // Cuối trang: các bánh vừa khuất hết là tháo tạ ngay (chúng bắt đầu từ 19% chiều cao khung), nên lần nào quay lại cũng thấy lắp từ đầu.
  new IntersectionObserver(es => {
    const seen = es.at(-1).intersectionRatio;
    if (seen < 0.15) bar.load(2, 0, null); else if (seen >= 0.35) bar.load(2, bar.total);
  }, { threshold: [0.15, 0.35] }).observe(one('footer'));
  look();
} catch (err) {
  console.warn('Showing the still image:', err.message);
  root.classList.add('still');
}
