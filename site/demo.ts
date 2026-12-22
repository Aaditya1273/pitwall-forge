import { STEPS, check, type Area, type Plan } from './model';
import { startMotion } from './motion';

startMotion();

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const form = $<HTMLFormElement>('#plan');
const steps = [...document.querySelectorAll<HTMLButtonElement>('[data-step]')];
const WORD = { RED: 'Stop', BLUE: 'Yield', YELLOW: 'Careful', GREEN: 'Go' } as const;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

const read = (): Plan => ({
  area: (form.elements.namedItem('area') as RadioNodeList).value as Area,
  contract: field('contract').checked,
  citesOld: field('citesOld').checked,
  acknowledged: field('acknowledged').checked,
  secondAgent: field('secondAgent').checked,
});

const el = (tag: string, text: string, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });

const render = () => {
  const plan = read();
  const r = check(plan);
  const result = $('#result');
  if (result.dataset.flag !== r.overall) result.className = `result ${result.classList.contains('a') ? 'b' : 'a'}`; // restarts the wave
  result.dataset.flag = r.overall;
  $('#flag-name').textContent = `${r.overall[0]}${r.overall.slice(1).toLowerCase()}: ${WORD[r.overall].toLowerCase()}`;
  $('#findings').replaceChildren(
    ...(r.findings.length
      ? r.findings.map((f) => {
          const li = el('li', '');
          li.dataset.flag = f.severity;
          li.append(el('p', f.message), el('p', f.requiredAction ?? '', 'next'));
          return li;
        })
      : [el('li', 'Nothing overlaps. No decision covers this code and nobody else is working in it.', 'clear')]),
  );
  steps.forEach((b, i) => b.setAttribute('aria-pressed', String(JSON.stringify(STEPS[i]!.plan) === JSON.stringify(plan))));
};

steps.forEach((b, i) =>
  b.addEventListener('click', () => {
    const p = STEPS[i]!.plan;
    (form.elements.namedItem('area') as RadioNodeList).value = p.area;
    for (const k of ['contract', 'citesOld', 'acknowledged', 'secondAgent'] as const) field(k).checked = p[k];
    render();
  }),
);
form.addEventListener('change', render);
form.addEventListener('submit', (e) => e.preventDefault());
render();

$('#play').addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = 'https://www.youtube-nocookie.com/embed/r20lRZh5BXs?autoplay=1&cc_load_policy=1';
  f.title = 'Pitwall film, 2 minutes 37 seconds';
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  $('#play').replaceWith(f);
  f.focus();
});

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
  b.addEventListener('click', async () => {
    const code = document.getElementById(b.dataset.copy!)!;
    try {
      await navigator.clipboard.writeText(code.textContent!.trim());
      b.textContent = 'Copied';
    } catch {
      getSelection()!.selectAllChildren(code);
      b.textContent = 'Selected: press Ctrl+C';
    }
    setTimeout(() => (b.textContent = 'Copy'), 2500);
  }),
);
