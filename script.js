document.documentElement.classList.add('js');

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* ---------- Menu ---------- */
const nav = $('#nav');
const toggle = $('.header__toggle');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
});

/* Mark the section being read in the menu. */
const navLinks = new Map($$('a', nav).map((link) => [link.hash.slice(1), link]));
const sections = $$('main > section');
function markCurrent() {
  const line = window.innerHeight * 0.35;
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? sections.at(-1) : sections.filter((s) => s.getBoundingClientRect().top <= line).at(-1);
  navLinks.forEach((link, id) => {
    if (current && id === current.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}
let marking = false;
window.addEventListener('scroll', () => {
  if (marking) return;
  marking = true;
  requestAnimationFrame(() => { marking = false; markCurrent(); });
}, { passive: true });
markCurrent();

/* ---------- Projects ---------- */
/* Links to a collapsed project open it. */
function openTarget() {
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target && target.matches('details')) target.open = true;
}
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  const target = link && document.getElementById(link.hash.slice(1));
  if (target && target.matches('details')) target.open = true;
});
window.addEventListener('hashchange', openTarget);
openTarget();

/* ---------- Skills ---------- */
const result = $('#skills-result');
const projectName = (id) => $('h3, a, b', document.getElementById(id)).textContent;
$$('[data-skills] [data-in]').forEach((label) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label.textContent;
  button.dataset.in = label.dataset.in;
  button.setAttribute('aria-pressed', 'false');
  label.replaceWith(button);
});
$('.skills').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const select = button.getAttribute('aria-pressed') !== 'true';
  $$('.skills button').forEach((b) => b.setAttribute('aria-pressed', String(select && b === button)));
  $$('.is-found').forEach((el) => el.classList.remove('is-found'));
  result.replaceChildren();
  if (!select) return;
  result.append(`${button.textContent}: `);
  button.dataset.in.split(' ').forEach((id, index) => {
    const link = document.createElement('a');
    link.href = `#${id}`;
    link.textContent = projectName(id);
    if (index) result.append(', ');
    result.append(link);
    document.getElementById(id).classList.add('is-found');
  });
});

/* ---------- Copy email ---------- */
const copy = $('#copy');
let copyTimer;
copy.addEventListener('click', async () => {
  let message = 'Copied';
  try {
    await navigator.clipboard.writeText($('#email').textContent);
  } catch {
    getSelection().selectAllChildren($('#email'));
    message = 'Selected';
  }
  copy.textContent = message;
  $('#copy-status').textContent = message === 'Copied' ? 'Email copied' : 'Email selected. Press Ctrl or Command and C to copy.';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copy.textContent = 'Copy email'; $('#copy-status').textContent = ''; }, 2500);
});

/* ---------- Heartbeat signal ---------- */
/* A synthetic trace: each beat is a sum of bumps shaped like the P, Q, R, S and T waves.
   Peaks are found from the drawn samples, not from the list of beats. */
(() => {
  const figure = $('#signal');
  const canvas = $('canvas', figure);
  const context = canvas.getContext('2d');
  if (!context) return;
  figure.hidden = false;

  const WAVES = [[-0.17, 0.12, 0.028], [-0.035, -0.14, 0.011], [0, 1, 0.013], [0.035, -0.24, 0.012], [0.24, 0.24, 0.045]];
  const RHYTHM = 1.35;      // seconds between automatic beats
  const LONGEST = 9;        // widest view, in seconds
  const CLOSEST = 0.3;      // beats nearer than this would merge
  const THRESHOLD = 0.5;
  const styles = getComputedStyle(document.documentElement);
  const color = (name) => styles.getPropertyValue(name).trim();
  const lineColor = color('--link');
  const dotColor = color('--peach-strong');
  const gridColor = color('--peach');

  let width = 0, height = 0, span = 6, now = 0, last = 0, frame = 0, visible = true;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let beats = [];
  let nextBeat = -LONGEST;  // fill the widest view so resizing never leaves gaps

  const valueAt = (t) => {
    let v = 0;
    for (const beat of beats) {
      const d = t - beat;
      if (d < -0.35 || d > 0.5) continue;
      for (const [offset, size, spread] of WAVES) v += size * Math.exp(-((d - offset) ** 2) / (2 * spread ** 2));
    }
    return v;
  };

  function addRhythm() {
    while (nextBeat < now + 1) {
      if (beats.every((b) => Math.abs(b - nextBeat) >= CLOSEST)) beats.push(nextBeat);
      nextBeat += RHYTHM;
    }
    beats = beats.filter((b) => b > now - LONGEST - 1);
  }

  function draw() {
    addRhythm();
    context.clearRect(0, 0, width, height);
    const base = height * 0.72;
    const scale = height * 0.52;
    context.fillStyle = gridColor;
    context.fillRect(0, Math.round(base), width, 1);

    const values = [];
    for (let x = 0; x <= width; x++) values.push(valueAt(now - span + (x / width) * span));
    context.beginPath();
    values.forEach((v, x) => context.lineTo(x, base - v * scale));
    context.strokeStyle = lineColor;
    context.lineWidth = 2;
    context.lineJoin = 'round';
    context.stroke();

    let peaks = 0;
    for (let x = 1; x < values.length - 1; x++) {
      if (values[x] > THRESHOLD && values[x] >= values[x - 1] && values[x] > values[x + 1]) {
        peaks++;
        context.beginPath();
        context.arc(x, base - values[x] * scale, 6, 0, Math.PI * 2);
        context.fillStyle = dotColor;
        context.fill();
        context.stroke();
      }
    }
    const label = `${peaks} ${peaks === 1 ? 'peak' : 'peaks'}`;
    const count = $('#signal-count');
    if (count.textContent !== label) count.textContent = label;
    return peaks;
  }

  function tick(time) {
    now += Math.min((time - last) / 1000, 0.1);
    last = time;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    $('#signal-play').textContent = playing ? 'Pause' : 'Play';
    if (playing && visible) { last = performance.now(); frame = requestAnimationFrame(tick); }
    else draw();
  }

  function addBeat(t) {
    const fits = beats.every((b) => Math.abs(b - t) >= CLOSEST);
    if (fits) beats.push(t);
    const peaks = draw();
    $('#signal-status').textContent = fits ? `Beat added. ${peaks} peaks in view.` : 'Too close to another beat.';
    return fits;
  }
  canvas.addEventListener('click', (event) => {
    const box = canvas.getBoundingClientRect();
    addBeat(now - span + ((event.clientX - box.left) / box.width) * span);
  });
  $('#signal-add').addEventListener('click', () => {
    /* Use the middle of the widest gap in view. */
    const start = now - span + 0.2, end = now - 0.2;
    const marks = [start, ...beats.filter((b) => b > start && b < end).sort((a, b) => a - b), end];
    let best = 0;
    for (let i = 1; i < marks.length - 1; i++) if (marks[i + 1] - marks[i] > marks[best + 1] - marks[best]) best = i;
    addBeat((marks[best] + marks[best + 1]) / 2);
  });
  $('#signal-play').addEventListener('click', () => { playing = !playing; update(); });

  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = Math.round(box.width);
    height = Math.round(box.height);
    span = Math.min(LONGEST, Math.max(3.5, width / 150));
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
})();
