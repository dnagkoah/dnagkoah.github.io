const root = document.documentElement;
const all = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tiếng Anh nằm sẵn trong HTML, tiếng Việt nằm trong data-vi của từng thẻ.
const texts = all('[data-vi]').map(el => ({ el, en: el.innerHTML, vi: el.dataset.vi }));
const alts = all('[data-vi-alt]').map(el => ({ el, en: el.alt, vi: el.dataset.viAlt }));
function setLang(lang) {
  root.lang = lang;
  for (const t of texts) t.el.innerHTML = t[lang];
  for (const a of alts) a.el.alt = a[lang];
  for (const a of all('[data-cv]')) a.href = `assets/NguyenHoangDangKhoa_CV_${lang.toUpperCase()}.pdf`;
  for (const b of all('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
}
for (const b of all('[data-lang]')) b.addEventListener('click', () => {
  setLang(b.dataset.lang);
  try { localStorage.lang = b.dataset.lang; } catch {}
});
let saved; try { saved = localStorage.lang; } catch {}
if ((new URLSearchParams(location.search).get('lang') || saved) === 'vi') setLang('vi');

const top = document.querySelector('.top');
const solid = () => top.classList.toggle('solid', scrollY > innerHeight * 0.4);
addEventListener('scroll', solid, { passive: true }); solid();

// Thanh số liệu và biểu đồ chạy từ 0 khi cuộn tới.
const reveal = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add('on'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -18% 0px' });
all('.meter, .chart').forEach(el => reveal.observe(el));

// Thanh tạ 3D nạp sau cùng; máy không có WebGL thì dùng ảnh tĩnh.
const hero = document.querySelector('.hero');
// Màn hình dọc: tạ nằm giữa thanh menu và phần chữ, thay vì nằm bên phải.
const portrait = matchMedia('(max-aspect-ratio: 13/10)');
function above(w, h) {
  const room = hero.querySelector('.hero-text').offsetTop - 36;
  return { size: Math.min(0.92, Math.max(room / w, 0.5)), by: 'w', angle: 0.55, lift: 1, x: 0.04, y: (60 + room / 2) / h - 0.5 };
}
try {
  const { startScene } = await import('./scene.js');
  const bar = await startScene({
    reduced,
    stages: [
      { canvas: hero.querySelector('canvas'), dust: true, frame: (w, h) => portrait.matches
        ? above(w, h)
        : { size: 0.9, by: 'h', angle: 0.5, lift: 1.05, x: 0.285, y: -0.018 } },
      { canvas: document.querySelector('.stage canvas'), frame: (w, h) => w / h > 1.1
        ? { size: 0.8, by: 'h', angle: 0.6, lift: 1.1, x: 0.04, y: 0 }
        : { size: 0.84, by: 'w', angle: 0.6, lift: 1.1, x: 0.03, y: 0 } },
      { canvas: document.querySelector('footer canvas'), frame: () => ({ size: 0.62, by: 'h', angle: 1.2, lift: 0.7, x: 0.02, y: 0 }) },
    ],
  });
  bar.load(0, bar.total, 0.28);
  const lifts = all('.lift');
  const loadLifts = () => bar.load(1, lifts.filter(a => a.getBoundingClientRect().top < innerHeight * 0.6).length);
  const onLine = new IntersectionObserver(loadLifts, { rootMargin: '-60% 0px -40% 0px' });
  lifts.forEach(a => onLine.observe(a));
  new IntersectionObserver(([e]) => bar.load(2, e.isIntersecting ? bar.total : 0, 0.2), { threshold: 0.35 }).observe(document.querySelector('footer'));
} catch (err) {
  console.warn('3D scene unavailable, showing the still image', err);
  hero.classList.add('still');
}
