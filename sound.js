// Tiếng tạ gang, tính từ chính đường kính và độ dày của từng bánh tạ chứ không dùng file thu âm.
// Đĩa gang tròn mép tự do rung ở f = 1168 · λ² · h / (2πR²): bánh to thì trầm, bánh nhỏ thì thanh.
// Độ sáng, độ dày, độ tắt và nhịp đập chỉnh theo số đo từ các bản thu tạ gang thật.
const RATE = 44100, TAU = Math.PI * 2;
const MODES = [5.5, 8.9, 12.7, 20.4, 22.2, 34, 35.3, 38.4, 48.1, 53.1, 59.7, 64.3, 73.8, 82.8, 84.4, 97.1, 103.4, 112, 123, 142.6, 153.3, 176, 207, 231]; // λ² của đĩa mép tự do, nu = 0,26
const SLEEVE = [1130, 1810, 2740, 3890, 5230, 6780]; // ống thép ở đầu thanh đòn, giống nhau cho mọi bánh

// Bánh tạ r, t (đơn vị của scene.js, 1 = 102 mm) đập vào bánh behind đã nằm sẵn trên thanh.
export function clank({ r, t }, behind) {
  const out = new Float32Array(RATE * 1.3), big = r / 2.25;
  let seed = Math.round(r * 1000); const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; // cùng một bánh thì luôn ra cùng một tiếng
  // Bánh không úp phẳng ngay: một mép chạm trước, cả mặt đập theo và mạnh hơn, rồi rung lạch cạch vài cái.
  const hits = [[0, 0.6], [0.022, 1], [0.05, 0.36], [0.085, 0.15]].map(([at, hit]) => [Math.round(RATE * (0.002 + at * (0.5 + 0.6 * big) * (0.92 + 0.16 * rnd()))), hit]);
  const ring = (f, gain, loss) => { // một mode: hình sin tắt dần, mỗi cú chạm gõ thêm một cái
    const k = Math.exp(-loss / RATE), w = TAU * f / RATE, c = 2 * k * Math.cos(w), kk = k * k;
    let a = 0, b = 0, next = 0;
    for (const [at, hit] of hits) {
      b += gain * hit * (0.6 + 0.8 * rnd()) * k * Math.sin(w);
      const end = hits[++next]?.[0] ?? Math.min(out.length - 1, Math.floor(at + 6 * RATE / loss));
      for (let n = at + 1; n <= end; n++) { out[n] += b; const y = c * b - kk * a; a = b; b = y; }
    }
  };
  const cast = (p, gain) => {
    const R = p.r * 0.102, h = p.t * 0.082; // mặt bánh lõm hai bên nên mỏng hơn vành một phần năm
    for (const l of MODES) for (const bend of [1, 1.022, 0.968, 1.05]) { // lỗ, gân và chữ đúc nổi làm mỗi mode tách thành một chùm
      const f = 1168.5 * l * h / (TAU * R * R) / Math.sqrt(1 + 0.354 * l * (h / R) ** 2) * bend * (0.99 + 0.02 * rnd());
      if (f > 13000) continue;
      const g = gain * (0.35 + 0.65 * rnd()) * f * f / (f * f + 650 ** 2) / (1 + (f / (2300 + 2200 * (1 - big))) ** 2); // mode thấp đẩy không khí kém, mode cao thì cú chạm không đủ gắt
      ring(f, g, 24 + 6 * rnd() + 0.0022 * f);
      if (rnd() < 0.2) ring(f, g * 0.09, 5 + 0.0011 * f); // phần không bị kẹp: ngân rất nhỏ nhưng lâu, tai nhận ra kim loại nhờ nó
    }
  };
  cast({ r, t }, 1);
  if (behind) cast(behind, 0.55 + 0.6 * (1 - big)); // bánh nhỏ đập vào bánh to thì bánh to cũng kêu theo
  for (const f of SLEEVE) ring(f * (0.985 + 0.03 * rnd()), 0.03 + 0.08 * rnd(), 8 + 0.001 * f);
  ring(110 + 90 * (1 - big), 0.55 * big, 34); // độ nặng: thanh đòn dội xuống giá
  for (const [at, hit] of hits) { // tiếng "chạch" lúc hai mặt gang chạm nhau, rồi lạo xạo tới khi bánh nằm yên
    let low = 0, slow = 0;
    for (let n = at, i = 0; i < RATE * 0.12; i++, n++) {
      low += (rnd() * 2 - 1 - low) * (0.24 + 0.14 * (1 - big)); slow += (low - slow) * 0.07;
      out[n] += (low - slow) * hit * 7 * (Math.exp(-i / RATE / 0.0013) + 0.2 * Math.exp(-i / RATE / 0.009) + 0.09 * Math.exp(-i / RATE / 0.035));
    }
  }
  const peak = out.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  for (let n = 0; n < out.length; n++) out[n] = Math.tanh(2.4 * out[n] / peak) / Math.tanh(2.4) * (0.62 + 0.38 * big) * Math.min(1, (out.length - n) / 4000);
  return out;
}

// Phòng tập: tiếng gốc cộng một chút vang ngắn.
export function room(ctx, level) {
  const into = ctx.createGain(), echo = ctx.createConvolver(), wet = ctx.createGain(), n = Math.round(ctx.sampleRate * 0.7), air = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = air.getChannelData(c); let low = 0;
    for (let i = Math.round(ctx.sampleRate * 0.008); i < n; i++) { low += (Math.random() * 2 - 1 - low) * 0.45; d[i] = low * Math.exp(-i / ctx.sampleRate * 8.5); }
  }
  echo.buffer = air; wet.gain.value = 0.2; into.gain.value = level;
  into.connect(ctx.destination); into.connect(echo).connect(wet).connect(ctx.destination);
  return into;
}

const LEVEL = 0.6; // đỉnh khoảng -4 dB nhưng chỉ dài vài phần nghìn giây: nghe rõ mà không giật mình
const made = [];
let ctx, out, ready;
// Trình duyệt chỉ cho phát tiếng sau khi người xem bấm hoặc gõ phím (cuộn không tính), nên phải gọi ngay trong cú bấm đó.
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext(); out = room(ctx, LEVEL);
    document.addEventListener('visibilitychange', () => { document.hidden ? ctx.suspend() : ctx.resume(); });
  }
  return ctx.resume();
}
// Tính sẵn tiếng của cả dàn tạ ở một luồng riêng để trang không khựng. Luồng đó chạy chính file này (không có document).
if (!globalThis.document) globalThis.onmessage = ({ data }) => data.forEach((p, i) => postMessage([i, clank(p, data[i - 1])]));
export const prepare = plates => ready ??= new Promise(done => {
  const worker = new Worker(import.meta.url, { type: 'module' });
  worker.onmessage = ({ data: [i, wave] }) => {
    made[i] = new AudioBuffer({ length: wave.length, sampleRate: RATE }); made[i].copyToChannel(wave, 0);
    if (i === plates.length - 1) { worker.terminate(); done(); }
  };
  worker.postMessage(plates);
});
export function play(i) {
  if (!made[i] || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(); s.buffer = made[i]; s.connect(out); s.start();
}
export const volume = on => out?.gain.setTargetAtTime(on ? LEVEL : 0, ctx.currentTime, 0.01);
