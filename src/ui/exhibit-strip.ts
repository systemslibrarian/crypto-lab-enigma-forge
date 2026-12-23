// The exhibit strip: one numbered link per exhibit, the Challenge last. The same
// strip stands under the Challenge callout in every crypto-lab demo; only the
// exhibits differ per lab. The numbers match the numbered panel headings and are
// hidden from assistive technology, so each link is named by its title alone.

import { el } from './dom';

export const STRIP_EXHIBITS: readonly { id: string; title: string }[] = [
  { id: 'exhibit-machine', title: 'The Machine' },
  { id: 'exhibit-path', title: 'Signal Path' },
  { id: 'exhibit-flaw', title: 'The Flaw' },
  { id: 'exhibit-break', title: 'The Break' },
  { id: 'exhibit-comparison', title: 'Comparison, limits and appendix' },
  { id: 'challenge', title: 'Challenge' },
];

export function buildExhibitStrip(): HTMLElement {
  return el('nav', { class: 'exhibit-strip', 'aria-label': 'Exhibits' }, [
    el('ol', { role: 'list' }, STRIP_EXHIBITS.map(({ id, title }, i) =>
      el('li', {}, [
        el('a', { class: 'exhibit-strip-item', href: `#${id}` }, [
          el('span', { class: 'exhibit-strip-num', 'aria-hidden': 'true' }, [String(i + 1).padStart(2, '0')]),
          ` ${title}`,
        ]),
      ]),
    )),
  ]);
}

/**
 * Underline the exhibit being read: the last one whose top has passed just under
 * the sticky top bar, where a strip link lands it (scroll-margin-top is 5rem).
 */
export function trackExhibitStrip(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item'));
  const targets = STRIP_EXHIBITS.map(({ id }) => document.getElementById(id));
  let frame = 0;
  const update = (): void => {
    frame = 0;
    let current = -1;
    targets.forEach((target, i) => {
      if (target && target.getBoundingClientRect().top <= 96) current = i;
    });
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(update);
  }, { passive: true });
  update();
}
