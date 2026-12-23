// @vitest-environment happy-dom
//
// The shared page layout on the real page: index.html's own body with src/main.ts
// drawn into it. There is no layout engine here, so the test that needs positions
// gives each exhibit a stated top.

import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { STRIP_EXHIBITS } from '../src/ui/exhibit-strip';

const html = readFileSync('index.html', 'utf8');
const scrolledTo: string[] = [];
const observed: Element[] = [];
const links = () => [...document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip a')];
const names = (node: Element) => [...node.children].map((child) => child.id || child.className);

const openPageAt = async (hash: string) => {
  const body = html.slice(html.indexOf('<body>') + '<body>'.length, html.indexOf('</body>'));
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
  Element.prototype.scrollIntoView = function (this: Element) { scrolledTo.push(this.id); };
  vi.stubGlobal('IntersectionObserver', class {
    observe(target: Element) { observed.push(target); }
    disconnect() {}
  });
  location.hash = hash;
  vi.resetModules();
  await import('../src/main');
};

beforeAll(() => openPageAt('#exhibit-flaw'));

afterEach(() => { vi.restoreAllMocks(); });

describe('shared page layout', () => {
  it('runs hero, callout, strip, exhibits, Challenge, Further reading, Related demos, verse', () => {
    const main = document.querySelector('main')!;
    expect(names(main)).toEqual([
      'cl-hero',
      'challenge-callout',
      'exhibit-strip',
      'panel controls',
      'exhibit-machine',
      'exhibit-path',
      'exhibit-flaw',
      'exhibit-break',
      'exhibit-comparison',
      'panel limits',
      'panel appendix',
      'challenge',
      'scope-note muted',
    ]);
    const column = document.querySelector('.page-column')!;
    expect(names(column)).toEqual(['app', 'further-reading', 'related-demos', 'scripture-footer']);
    expect(column.nextElementSibling).toBeNull();
    expect(column.lastElementChild!.textContent!.trim()).toBe(
      'So whether you eat or drink or whatever you do, do it all for the glory of God. — 1 Corinthians 10:31',
    );
  });

  it('numbers every exhibit as its heading does and hides the numbers from names', () => {
    expect(links().map((link) => link.textContent)).toEqual([
      '01 The Machine',
      '02 Signal Path',
      '03 The Flaw',
      '04 The Break',
      '05 Comparison, limits and appendix',
      '06 Challenge',
    ]);
    links().forEach((link, i) => {
      expect(link.querySelector('.exhibit-strip-num')!.getAttribute('aria-hidden')).toBe('true');
      expect(link.hasAttribute('aria-label')).toBe(false);
      const target = document.getElementById(link.hash.slice(1));
      expect(target, link.hash).not.toBeNull();
      const heading = target!.querySelector('h2')!.textContent!;
      if (i < 4) expect(heading).toBe(`${i + 1} · ${STRIP_EXHIBITS[i].title}`);
    });
  });

  it('lands a link that opens the page on an exhibit', () => {
    expect(scrolledTo).toEqual(['exhibit-flaw']);
  });

  it('watches the Challenge and every block after the lab, so a reader who jumps past it still gets it', () => {
    expect(observed.map((node) => node.id || node.className)).toEqual([
      'challenge', 'further-reading', 'related-demos', 'scripture-footer',
    ]);
  });

  it('keeps the old Further reading address working', () => {
    history.replaceState(null, '', '#lecture-reading');
    window.dispatchEvent(new Event('hashchange'));
    expect(location.hash).toBe('#further-reading');
    expect(scrolledTo.at(-1)).toBe('further-reading');
  });

  it('marks the exhibit being read, one at a time', async () => {
    const read = async (tops: number[]) => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const i = STRIP_EXHIBITS.findIndex(({ id }) => id === this.id);
        return { top: i < 0 ? 0 : tops[i] } as DOMRect;
      });
      window.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return links().filter((link) => link.getAttribute('aria-current') === 'true').map((link) => link.hash);
    };
    expect(await read([400, 1200, 1600, 2400, 4000, 6000])).toEqual([]);
    expect(await read([80, 900, 1300, 2100, 3700, 5700])).toEqual(['#exhibit-machine']);
    expect(await read([-1200, -400, 97, 900, 2500, 4500])).toEqual(['#exhibit-path']);
    expect(await read([-6000, -5200, -4800, -4000, -2400, 80])).toEqual(['#challenge']);
  });

  // Last: these open the page again, with the module's listeners attached a second time.
  it('lands a page opened at Further reading, by its new or its old address', async () => {
    for (const address of ['#further-reading', '#lecture-reading']) {
      scrolledTo.length = 0;
      await openPageAt(address);
      expect(location.hash).toBe('#further-reading');
      expect(scrolledTo.at(-1), address).toBe('further-reading');
    }
  });
});
