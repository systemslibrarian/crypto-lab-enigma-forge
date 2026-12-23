import './styles.css';
import { el } from './ui/dom';
import {
  createState,
  recomputeMachine,
  applyScenario,
  defaultSettings,
  type AppState,
} from './ui/state';
import { buildMachinePanel, type Panel } from './ui/machine-panel';
import { buildPathVisualizer } from './ui/path-visualizer';
import { buildFlawPanel } from './ui/flaw-panel';
import { buildBreakPanel } from './ui/break-panel';
import { buildControls } from './ui/controls';
import { buildExhibitStrip, trackExhibitStrip, STRIP_EXHIBITS } from './ui/exhibit-strip';
import { buildComparisonPanel, buildLimitsPanel, buildAppendixPanel } from './ui/content';
import { scenarioFromHash, type Scenario } from './break/scenarios';

const state: AppState = createState();
const app = document.getElementById('app');
if (!app) throw new Error('#app mount point not found');

let panels: Panel[] = [];
let controls: Panel | undefined;
function refresh(): void {
  recomputeMachine(state);
  for (const p of panels) p.update(state);
}

// Build panels first so reseed can repaint the break panel's own DOM.
const machine = buildMachinePanel(state, refresh);
// The double-step demo seeds positions A-D-U and types just enough that the
// LAST keystroke is the double-step itself, so the path + windows show it.
const doubleStepDemo = () =>
  reseed({
    v: 1,
    settings: { rotorOrder: ['I', 'II', 'III'], ringSettings: [0, 0, 0], positions: [0, 3, 20], reflector: 'B', plugboard: [] },
    message: 'AAA',
    crib: 'WETTERBERICHT',
    breakCiphertext: '',
    selectedOffset: null,
    scope: 'current',
  });
const path = buildPathVisualizer(doubleStepDemo);
const flaw = buildFlawPanel();
const brk = buildBreakPanel(state, refresh, () => controls?.update(state));

function reseed(s: Scenario): void {
  applyScenario(state, s);
  refresh();
  brk.rerender?.();
}
function resetBlank(): void {
  reseed({
    v: 1,
    settings: defaultSettings(),
    message: '',
    crib: 'WETTERBERICHT',
    breakCiphertext: '',
    selectedOffset: null,
    scope: 'current',
  });
}

controls = buildControls(state, { reseed, resetBlank });

const intro = el('header', { class: 'cl-hero' }, [
  el('div', { class: 'cl-hero-main' }, [
    el('h1', { class: 'cl-hero-title' }, ['Enigma Forge']),
    el('p', { class: 'cl-hero-sub' }, ['Enigma I · rotor · plugboard · reflector · crib + Bombe']),
    el('p', { class: 'cl-hero-desc' }, [
      'Trace a keystroke through the live rotor, plugboard, and reflector wiring, then test a crib against a bounded simulated-Bombe search for candidate settings.',
    ]),
  ]),
  el('aside', { class: 'cl-hero-why', 'aria-label': 'Why it matters' }, [
    el('span', { class: 'cl-hero-why-label' }, ['WHY IT MATTERS']),
    el('p', { class: 'cl-hero-why-text' }, [
      'Enigma’s theoretical keyspace did not remove exploitable structure or operator habits. Its fixed-point-free reflector made self-encryption impossible, giving crib searches a safe way to reject some wrong placements. A huge keyspace alone is not strength.',
    ]),
  ]),
]);
const challengeCallout = el('aside', { class: 'challenge-callout', 'aria-label': 'Challenge entry' }, [
  el('a', { href: '#challenge' }, ['🎯 Challenge — write your own attack in Python and measure it →']),
]);
const scopeNote = el('p', { class: 'scope-note muted' }, [
  'Scope: Enigma I (3-rotor Wehrmacht), reflectors B/C, rotors I–V. ',
  'Not naval M4, not Lorenz (M4 is a planned extension). No backend, no network, nothing saved.',
]);

const comparison = buildComparisonPanel();
const limits = buildLimitsPanel();
const appendix = buildAppendixPanel();
const challengeShell = el('section', {
  id: 'challenge',
  class: 'panel challenge-shell',
  'aria-labelledby': 'challenge-shell-title',
  tabindex: '0',
}, [
  el('h2', { id: 'challenge-shell-title' }, ['Challenge']),
  el('p', { class: 'challenge-loading' }, ['The Python workspace loads when this section comes near the screen.']),
]);

panels = [controls, machine, path, flaw, brk, comparison, limits, appendix];
app.append(
  intro,
  challengeCallout,
  buildExhibitStrip(),
  controls.root,
  machine.root,
  path.root,
  flaw.root,
  brk.root,
  comparison.root, // thesis right after the break lands
  limits.root,
  appendix.root,
  challengeShell,
  scopeNote,
);

let challengeMount: Promise<void> | undefined;
function mountChallenge(): Promise<void> {
  if (challengeMount) return challengeMount;
  challengeMount = import('./student-challenge').then(({ mountEnigmaForgeChallenge }) => {
    challengeShell.replaceChildren();
    mountEnigmaForgeChallenge(challengeShell);
  }, (error: unknown) => {
    // A failed download must not leave the section silently empty; the next attempt tries again.
    challengeMount = undefined;
    challengeShell.querySelector('.challenge-load-error')?.remove();
    challengeShell.append(el('p', { class: 'challenge-load-error', role: 'alert' }, [
      'The Challenge could not be loaded. Check your connection, then reload the page or open the Challenge link again.',
    ]));
    throw error;
  });
  return challengeMount;
}

// The panel loads when the Challenge, or any block after it (Further reading, Related demos,
// the verse), comes near the screen: an observer only reports changes, so a reader who jumps
// past the Challenge would otherwise never get it.
const nearChallenge = new IntersectionObserver((entries) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  nearChallenge.disconnect();
  void mountChallenge().catch(() => undefined);
}, { rootMargin: '600px' });
nearChallenge.observe(challengeShell);
for (let block = app.nextElementSibling; block; block = block.nextElementSibling) nearChallenge.observe(block);

function routeHash(): void {
  // The Further reading section's address before the shared page layout.
  if (location.hash === '#lecture-reading') {
    history.replaceState(null, '', `${location.pathname}${location.search}#further-reading`);
    document.getElementById('further-reading')?.scrollIntoView({ block: 'start' });
  }
  const legacy = location.hash === '#student-adversary' || location.hash === '#attack-challenge';
  if (legacy) history.replaceState(null, '', `${location.pathname}${location.search}#challenge`);
  if (legacy || location.hash === '#challenge' || location.hash.startsWith('#share=')) {
    void mountChallenge().then(() => challengeShell.scrollIntoView({ block: 'start' }), () => challengeShell.scrollIntoView({ block: 'start' }));
  }
}

challengeCallout.querySelector('a')?.addEventListener('click', () => { void mountChallenge().catch(() => undefined); });
window.addEventListener('hashchange', routeHash);

// A scenario in the URL hash reproduces a shared state on load.
const shared = scenarioFromHash(location.hash);
if (shared) {
  applyScenario(state, shared);
}
refresh();
brk.rerender?.();
routeHash();

// The exhibits are drawn after the page loads, so a link straight to one of them, or to
// Further reading below them, could not land on it by itself. #challenge has its own route.
const linked = ['further-reading', ...STRIP_EXHIBITS.map(({ id }) => id)]
  .find((id) => id !== 'challenge' && location.hash === `#${id}`);
if (linked) document.getElementById(linked)?.scrollIntoView({ block: 'start' });
trackExhibitStrip();
