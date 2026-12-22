/** Scroll motion. Without JavaScript, or with "reduce motion" on, the page is complete and still. */
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];

/** Puts a car on its lane at 0..1, nose along the lane. The car art points up. */
const drive = (car: string, lane: string, at: number) => {
  const path = document.querySelector<SVGPathElement>(lane)!;
  const len = path.getTotalLength();
  const a = path.getPointAtLength(len * at);
  const b = path.getPointAtLength(len * at + 2);
  const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
  document.querySelector(car)!.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${deg})`);
};
const START = { blue: 0.24, white: 0.2 };
const STOP = { blue: 0.53, white: 0.39 };
const place = (p: number) => {
  drive('#car-blue', '#lane-blue', START.blue + (STOP.blue - START.blue) * p);
  drive('#car-white', '#lane-white', START.white + (STOP.white - START.white) * p);
};

export const startMotion = () => {
  const scene = document.querySelector('.scene')!;
  const narrow = matchMedia('(max-width: 40rem)');
  const crop = () => scene.setAttribute('viewBox', narrow.matches ? '760 130 720 680' : '0 0 1672 941');
  narrow.addEventListener('change', crop);
  crop();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return place(1);
  document.documentElement.classList.add('js');

  const seen = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }),
    { rootMargin: '0px 0px -12% 0px' },
  );
  all('[data-in]').forEach((n) => seen.observe(n));

  const links = all('nav ul a[href^="#"]');
  const hero = document.querySelector<HTMLElement>('.hero')!;
  const stage = document.querySelector<HTMLElement>('.stage')!;
  const world = document.querySelector<SVGElement>('.world')!;
  const copy = document.querySelector<HTMLElement>('.hero-copy')!;
  const call = document.querySelector<HTMLElement>('.call')!;
  const screen = document.querySelector<HTMLElement>('[data-grow]')!;
  const fill = document.querySelector<HTMLElement>('[data-fill]')!;
  const drifters = all('[data-drift]');
  let eased = -0.55; // the cars roll in from the top of the frame on load
  let queued = false;

  const frame = () => {
    queued = false;
    const vh = innerHeight;
    const root = document.documentElement;
    root.classList.toggle('scrolled', scrollY > 40);
    root.style.setProperty('--page', String(clamp(scrollY / (root.scrollHeight - vh))));

    // Read every position first, then write, so the browser lays out once per frame.
    const from = (n: Element) => { const r = n.getBoundingClientRect(); return { top: r.top, h: r.height }; };
    const h = from(hero), s = from(screen.parentElement!), f = from(fill);
    const items = [...fill.children].map(from);
    const mids = drifters.map((n) => { const r = from(n.parentElement!); return clamp((r.top + r.h / 2 - vh / 2) / vh, -1, 1); });
    const sections = links.map((a) => from(document.querySelector(a.getAttribute('href')!)!));

    const goal = clamp((scrollY / Math.max(1, h.h - stage.offsetHeight)) * 1.25);
    eased += (goal - eased) * 0.12;
    if (Math.abs(goal - eased) < 0.001) eased = goal;
    else queue();
    if (h.top + h.h > 0) {
      place(eased);
      const p = clamp(eased);
      world.setAttribute('transform', `translate(1180 420) scale(${1 + 0.16 * p}) translate(-1180 -420)`); // camera pushes in
      copy.style.translate = narrow.matches ? '' : `0 ${-46 * p}px`;
      call.classList.toggle('on', eased > 0.8);
    }
    screen.style.setProperty('--grow', String(0.86 + 0.14 * clamp((vh - s.top) / (vh * 0.95))));
    fill.style.setProperty('--fill', String(clamp((vh * 0.62 - f.top) / f.h)));
    items.forEach((r, i) => fill.children[i]!.classList.toggle('past', r.top < vh * 0.62));
    drifters.forEach((n, i) => n.style.setProperty('--drift', `${mids[i]! * Number(n.dataset.drift)}px`));
    const now = sections.map((r) => r.top < vh * 0.4 && r.top + r.h > 0).lastIndexOf(true);
    links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  queue();
};
