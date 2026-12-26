const root = document.documentElement;
const one = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tiếng Anh nằm sẵn trong HTML, tiếng Việt nằm trong data-vi (nội dung) và data-vi-<thuộc tính> của từng thẻ.
const texts = all('[data-vi]').map(el => ({ el, en: el.innerHTML, vi: el.dataset.vi }));
// Số trong thẻ và bảng: bản tiếng Việt dùng dấu phẩy thập phân.
for (const el of all('.num:not([data-vi]), .dumb td, .cross td, .axis span'))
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
const NAMES = ['PanoMix', 'HireWise', 'Loko', 'Data preprocessing'];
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
// Khung vật đánh dấu tay trên ảnh gốc 8192×4096, đổi sang % của dải ảnh: [x, y, rộng, cao].
const SEE = {
  one: [[72.28, 40.2, 2.72, 8.4]],
  ask: [[3.61, 51.6, 2.12, 7.6], [10.05, 50.9, 1.6, 8.3], [15.93, 49.6, 2.98, 10.6], [34.52, 37.3, 2.36, 12.5], [44.49, 33.4, 4.53, 14.3], [57.03, 37.7, 2.64, 12.9]],
  none: [[7.1, 47.5, 2.2, 23.5], [8.15, 57.8, 2.06, 15.1], [10.08, 58.1, 2.21, 13.8]],
  all: [[24.91, 56.8, .82, 3.7], [25.73, 56.6, .79, 3.8], [26.51, 56.6, .78, 3.7], [27.28, 56.5, .77, 3.7], [27.99, 56.6, .73, 3.6], [28.71, 56.6, .71, 3.6],
    [25.76, 62.2, .82, 3.8], [27.28, 62.1, .83, 4.1], [25.74, 67.2, .81, 4.1], [26.55, 67.2, .76, 3.9], [27.86, 66.9, .71, 3.7],
    [66.06, 57.6, .49, 2.5], [66.54, 57.4, .33, 2.3], [66.83, 57.4, .39, 2], [66.08, 60.6, .48, 2.4], [66.8, 60.1, .43, 2]],
};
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
    gl, reduced,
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
  bar.load(0, bar.total, phone ? null : 0.28);
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('live')));
  const lifts = all('.lift');
  // Dự án nào đã lên quá 60% màn hình thì bánh của nó nằm trên thanh. Theo dõi cả vùng 60% đó, để nhảy tới đâu cũng đếm đúng.
  const loadLifts = () => bar.load(1, lifts.filter(a => a.getBoundingClientRect().top <= innerHeight * 0.6).length);
  const onLine = new IntersectionObserver(loadLifts, { rootMargin: '0px 0px -40% 0px' });
  lifts.forEach(a => onLine.observe(a));
  new IntersectionObserver(([e]) => bar.load(2, e.isIntersecting ? bar.total : 0, 0.2), { threshold: 0.35 }).observe(one('footer'));
  look();
} catch (err) {
  console.warn('Showing the still image:', err.message);
  root.classList.add('still');
}
