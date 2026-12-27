import { audio } from '../engine/audio';
import { el, reducedMotion, wait } from '../engine/dom';
import { HEIGHT, WIDTH, disc, dither, line, noise, rect, text, textWidth, type Ctx } from '../engine/pixel';
import { isSource, settle, type Circuit, type Fault, type Inputs, type Pin, type Reading, type Wire } from '../sim/circuit';
import { pinRole } from '../sim/logic';
import { pinWidth, wordRole } from '../sim/words';
import { aboutPart, markBox, placePins, wireSpace, shapeOf, type PlacedPart, type PlacedPin, type Theme } from './parts';
import { findJoints, routeWires, type Point } from './router';

export interface BoardOptions {
  theme: Theme;
  circuit: Circuit<PlacedPart>;
  wires?: readonly Wire[];
  inputs?: Inputs;
  /** Wires can't be changed. Switches still work unless 'still' is set. */
  readonly?: boolean;
  still?: boolean;
  /** Painted over the board every frame, such as a tray of loaves. */
  paint?(ctx: Ctx, board: Board, time: number): void;
  /** Called after any wire or switch change made by the player. */
  onChange?(change: 'wires' | 'inputs'): void;
  onMessage?(message: string): void;
  /** Should pointing at things say what they are? Asked each time, so the setting works at once. */
  tips?(): boolean;
  /** If set, boxed parts can be opened to see what is inside. */
  onInspect?(part: PlacedPart): void;
  /** Which boxed parts open. Default: all of them. */
  canInspect?(part: PlacedPart): boolean;
}

export const faultText = (fault: Fault, level: Circuit['level'] = 'logic'): string =>
  fault.kind === 'unstable' && level === 'word'
    ? 'It adds its own answer, again and again. Nothing in that loop waits for the beat.'
    : fault.kind === 'short'
    ? 'Short circuit! Plus runs straight to minus. The fuse blew, so nothing is harmed.'
    : fault.kind === 'overload'
      ? "The small switch is overheating. It can't carry the sign's current."
      : 'It keeps changing its own mind. A loop is feeding back on itself.';

const LEVERS = new Set(['switch', 'smallSwitch', 'input', 'inputV']);
const isSwitch = (kind: string) => LEVERS.has(kind) || isSource(kind);
const PLAIN = new Set(['battery', 'plus', 'minus', 'lamp', 'sign', 'relay', 'relaySimple', 'output', 'outputV', 'screen']);
const SHOWS = new Set(['lamp', 'sign', 'output', 'outputV', 'screen']);
/** How long a turn of the crank, or a tap on a button, lasts. */
const BEAT = 240;
const same = (a: Wire, b: Wire) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/** A working circuit the player can wire, by mouse, touch or keyboard. */
export class Board {
  readonly el: HTMLElement;
  wires: Wire[];
  inputs: Record<string, boolean | number>;
  reading: Reading;
  /** While true the player can't touch anything, for example during a test. */
  busy = false;

  readonly circuit: Circuit<PlacedPart>;
  private readonly pins: PlacedPin[];
  private readonly pinByName = new Map<Pin, PlacedPin>();
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly canvas = el('canvas', { width: WIDTH, height: HEIGHT, attrs: { 'aria-hidden': 'true' } });
  private readonly live = el('p', { className: 'sr-only', attrs: { 'aria-live': 'polite' } });
  private readonly history: Wire[][] = [];
  private paths: Point[][] = [];
  private joints: ReturnType<typeof findJoints> = [];
  private spots: readonly string[] = [];
  private readonly tip = el('div', { className: 'tip', hidden: true, attrs: { 'aria-hidden': 'true' } });
  private pointed: string | null = null;
  private armed: Pin | null = null;
  private dragging = false;
  private pointer: Point | null = null;
  private hotWire = -1;
  private hotPin: Pin | null = null;
  private highlight: Pin[] = [];
  private readonly grain: HTMLCanvasElement;

  constructor(private readonly options: BoardOptions) {
    this.circuit = options.circuit;
    this.wires = [...(options.wires ?? [])];
    const cards = this.circuit.parts.flatMap((p) => (p.cards ? [[p.id, p.cards[0]!] as const] : []));
    this.inputs = { ...Object.fromEntries(cards), ...options.inputs };
    this.pins = placePins(this.circuit.parts);
    for (const p of this.pins) this.pinByName.set(p.pin, p);
    this.reading = settle(this.circuit, this.wires, this.inputs);
    this.grain = this.drawGrain();
    this.el = el('div', { className: 'board', attrs: { role: 'group', 'aria-label': 'Circuit board' } }, this.canvas);
    this.addButtons();
    this.el.append(this.live, this.tip);
    this.listen();
    this.listenForPointing();
    this.route();
    requestAnimationFrame(this.frame);
  }

  // ---- What the player can do ----

  connect(a: Pin, b: Pin): boolean {
    if (a === b) return false;
    let wire: Wire = [a, b];
    const oneWay = this.circuit.level !== 'electric';
    if (oneWay) {
      const [ra, rb] = [this.role(a), this.role(b)];
      if (ra === rb) {
        this.say(
          ra === 'in'
            ? 'Both ends are inputs, and inputs only listen. Start from a switch or an output.'
            : 'Both ends are outputs. Join an output to an input.',
        );
        audio.play('fail');
        return false;
      }
      if (ra === 'in') wire = [b, a];
      if (this.circuit.fixed.some((w) => w[1] === wire[1])) {
        this.say('That input is already soldered in place.');
        audio.play('fail');
        return false;
      }
      if (this.width(a) !== this.width(b)) {
        this.say('Those ends do not fit. A thick wire carries a whole number, a thin one only 1 or 0.');
        audio.play('fail');
        return false;
      }
    }
    if ([...this.circuit.fixed, ...this.wires].some((w) => same(w, wire))) return false;
    this.remember();
    // An input listens to one thing at a time, so a new wire replaces the old one.
    if (oneWay) this.wires = this.wires.filter((w) => w[1] !== wire[1]);
    this.wires.push(wire);
    audio.play('wire');
    this.announce(`Joined ${this.nameOf(a)} to ${this.nameOf(b)}.`);
    this.changed('wires');
    return true;
  }

  cut(index: number): void {
    const wire = this.wires[index];
    if (!wire) return;
    this.remember();
    this.wires.splice(index, 1);
    audio.play('cut');
    this.announce(`Cut the wire from ${this.nameOf(wire[0])} to ${this.nameOf(wire[1])}.`);
    this.hotWire = -1;
    this.changed('wires');
  }

  undo(): void {
    const before = this.history.pop();
    if (!before) return;
    this.wires = before;
    audio.play('cut');
    this.announce('Undone.');
    this.changed('wires');
  }

  clear(): void {
    if (!this.wires.length) return;
    this.remember();
    this.wires = [];
    audio.play('cut');
    this.announce('All your wires are removed.');
    this.changed('wires');
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** Works a switch, button, crank or stack of cards, whichever this is. */
  toggle(id: string): void {
    const part = this.part(id);
    if (part.kind === 'crank' || part.kind === 'bigCrank') return void this.pulse(id, true);
    if (part.kind === 'push' || part.kind === 'pushRest1') return void this.pulse(id, part.kind === 'push');
    if (part.kind === 'cards') {
      const cards = part.cards!;
      const now = cards.indexOf(Number(this.inputs[id] ?? cards[0]));
      return this.setOne(id, cards[(now + 1) % cards.length]!);
    }
    this.setOne(id, !this.inputs[id]);
  }

  /** One full turn, or one tap. Resolves when it is back at rest. */
  async pulse(id: string, value: boolean): Promise<void> {
    if (this.inputs[id] === value) return;
    this.setOne(id, value);
    await wait(reducedMotion() ? 60 : BEAT);
    this.setOne(id, !value);
  }

  private setOne(id: string, value: boolean | number): void {
    this.inputs = { ...this.inputs, [id]: value };
    const part = this.part(id);
    const down = part.kind !== 'pushRest1' ? value !== false : value === false;
    audio.play(/crank$/i.test(part.kind) ? (down ? 'crank' : 'tick') : part.kind === 'cards' ? 'page' : 'switch');
    const before = this.reading;
    this.settle();
    const lamps = this.circuit.parts
      .filter((p) => SHOWS.has(p.kind))
      .filter((p) => before.on[p.id] !== this.reading.on[p.id] || before.values?.[p.id] !== this.reading.values?.[p.id])
      .map((p) => `${p.name} ${this.reading.values?.[p.id] ?? (this.reading.on[p.id] ? 'on' : 'off')}.`);
    const state = LEVERS.has(part.kind) ? (value ? 'on' : 'off') : part.kind === 'cards' ? value : down ? 'down' : 'back up';
    this.announce(`${part.name} ${state}. ${lamps.join(' ')}`);
    this.options.onChange?.('inputs');
  }

  /** For tests and demonstrations: no player event, no undo step. */
  setInputs(inputs: Inputs, fromRest = false): void {
    this.inputs = { ...this.inputs, ...inputs };
    if (fromRest) this.reading = settle(this.circuit, this.wires, this.inputs);
    // A beat must be seen by what was there before it.
    this.settle();
  }

  setWires(wires: readonly Wire[]): void {
    this.remember();
    this.wires = [...wires];
    this.disarm();
    this.route();
    this.settle();
  }

  /** Logic level: the value arriving at an input pin, or leaving an output pin. */
  valueAt(pin: Pin): boolean {
    if (pin in this.reading.pins) return this.reading.pins[pin] === true;
    const wire = [...this.circuit.fixed, ...this.wires].find((w) => w.includes(pin));
    return wire !== undefined && this.reading.pins[wire[0] === pin ? wire[1] : wire[0]] === true;
  }

  /** Word level: the number arriving at an input pin, or leaving an output pin. Elsewhere 1 or 0. */
  numberAt(pin: Pin): number {
    const { values } = this.reading;
    if (!values) return this.valueAt(pin) ? 1 : 0;
    if (pin in values) return values[pin]!;
    const wire = [...this.circuit.fixed, ...this.wires].find((w) => w.includes(pin));
    return wire ? (values[wire[0] === pin ? wire[1] : wire[0]] ?? 0) : 0;
  }

  /** Frames these parts and paints their names beside them, until the player touches the board. */
  spotlight(ids: readonly string[]): void {
    this.spots = ids;
  }

  /** Puts temporary wires on the board to show a part working. Null brings the player's own back. */
  demo(wires: readonly Wire[] | null): void {
    if (wires) {
      this.kept ??= [...this.wires];
      this.wires = [...wires];
    } else if (this.kept) {
      this.wires = this.kept;
      this.kept = null;
    }
    this.busy = wires !== null;
    this.route();
    this.settle();
  }
  private kept: Wire[] | null = null;

  /** Marks pins with a moving bracket, for hints and "Finish it for me". */
  point(pins: Pin[]): void {
    this.highlight = pins;
  }

  // ---- Inner workings ----

  private changed(kind: 'wires'): void {
    this.route();
    this.settle();
    this.options.onChange?.(kind);
  }

  private settle(): void {
    const before = this.reading;
    this.reading = settle(this.circuit, this.wires, this.inputs, before);
    const moved = this.circuit.parts.some(
      (p) => p.kind.startsWith('relay') && before.on[p.id] !== this.reading.on[p.id],
    );
    if (moved) audio.play('relay');
    if (this.reading.fault && this.reading.fault.kind !== before.fault?.kind) {
      audio.play('buzz');
      this.say(faultText(this.reading.fault, this.circuit.level));
    }
    this.describe();
  }

  private remember(): void {
    this.history.push([...this.wires]);
    if (this.history.length > 60) this.history.shift();
  }

  private route(): void {
    this.paths = routeWires(
      wireSpace(this.circuit.parts, this.pins),
      [...this.circuit.fixed, ...this.wires],
    );
    this.joints = findJoints(this.paths, [...this.circuit.fixed, ...this.wires]);
  }

  private role(pin: Pin): 'in' | 'out' {
    const { part } = this.pinByName.get(pin)!;
    const name = pin.split('.')[1]!;
    return this.circuit.level === 'word' ? wordRole(part, name) : pinRole(part, name);
  }

  /** How many wires run side by side from this pin. */
  private width(pin: Pin): number {
    const { part } = this.pinByName.get(pin)!;
    return this.circuit.level === 'word' ? pinWidth(part, pin.split('.')[1]!) : 1;
  }
  private part = (id: string): PlacedPart => this.circuit.parts.find((p) => p.id === id)!;

  private nameOf = (pin: Pin): string => this.pinByName.get(pin)?.name ?? pin;
  private announce = (message: string): void => void (this.live.textContent = message);
  private say(message: string): void {
    this.announce(message);
    this.options.onMessage?.(message);
  }

  private arm(pin: Pin): void {
    this.armed = pin;
    this.pointer = null;
    audio.play('pick');
    this.announce(`Wire started at ${this.nameOf(pin)}. Choose where it goes, or press Escape.`);
    this.describe();
  }

  private disarm(): void {
    this.armed = null;
    this.dragging = false;
    this.describe();
  }

  private press(pin: Pin): void {
    if (this.busy || this.options.readonly) return;
    if (this.armed === null) return this.arm(pin);
    const from = this.armed;
    this.disarm();
    if (from !== pin) this.connect(from, pin);
  }

  private addButtons(): void {
    const place = (key: string, x: number, y: number, w: number, h: number, name: string, className: string) => {
      const b = el('button', { type: 'button', className, tabIndex: -1, attrs: { 'aria-label': name, 'data-id': key } });
      b.style.cssText = `left:${(x / WIDTH) * 100}%;top:${(y / HEIGHT) * 100}%;width:${(w / WIDTH) * 100}%;height:${(h / HEIGHT) * 100}%`;
      this.buttons.set(key, b);
      this.el.append(b);
      return b;
    };
    for (const p of this.circuit.parts) {
      const { w, h } = shapeOf(p);
      if (isSwitch(p.kind) && !this.options.still) {
        // Leave the screws free: they have buttons of their own.
        const [inset, width] = isSource(p.kind) && p.kind !== 'inputV' ? [-2, w - 2] : p.kind === 'inputV' ? [-2, w + 4] : [5, w - 9];
        const b = place(p.id, p.x + inset, p.y - 6, width, h + 6, p.name, 'switch');
        if (LEVERS.has(p.kind)) b.setAttribute('role', 'switch');
        if (p.kind === 'push' || p.kind === 'pushRest1') this.holdable(b, p);
        else b.onclick = () => !this.busy && this.toggle(p.id);
      } else if (!PLAIN.has(p.kind) && this.options.onInspect && (this.options.canInspect?.(p) ?? true)) {
        place(p.id, p.x + 6, p.y, w - 12, h, `Look inside ${p.name}`, 'inspect').onclick = () =>
          !this.busy && this.armed === null && this.options.onInspect!(p);
      } else if (this.options.readonly || Object.keys(shapeOf(p).pins).length > 1) {
        // Nothing to press here, but it must be possible to ask what it is.
        place(p.id, p.x, p.y, w, h, p.name, 'thing').onclick = () => this.explainPart(p.id);
      }
      this.buttons.get(p.id)?.setAttribute('aria-description', aboutPart(p.kind));
    }
    if (!this.options.readonly) {
      for (const p of this.pins) {
        const b = place(p.pin, p.x - 5.5, p.y - 5.5, 12, 12, p.name, 'pin');
        // Mouse and touch use pointer events so that wires can be dragged. This is for keys and screen readers.
        b.onclick = (e) => e.detail === 0 && this.press(p.pin);
        b.onfocus = () => (this.hotPin = p.pin);
        b.onblur = () => (this.hotPin = null);
      }
    }
    const first = this.buttons.values().next().value;
    if (first) first.tabIndex = 0;
    this.describe();
  }

  /** A button that stays down for as long as it is held, by finger or mouse. A key press gives it one tap. */
  private holdable(b: HTMLButtonElement, p: PlacedPart): void {
    const down = p.kind === 'push';
    b.onclick = (e) => e.detail === 0 && !this.busy && this.toggle(p.id);
    b.onpointerdown = (e) => {
      if (this.busy || e.button !== 0 || this.inputs[p.id] === down) return;
      this.setOne(p.id, down);
      const since = performance.now();
      const release = async () => {
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        // Even the quickest tap should be seen.
        await wait(Math.max(0, 140 - (performance.now() - since)));
        this.setOne(p.id, !down);
      };
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    };
  }

  /** Keeps spoken labels in step with the circuit. */
  private describe(): void {
    for (const p of this.circuit.parts) {
      if (LEVERS.has(p.kind)) this.buttons.get(p.id)?.setAttribute('aria-checked', String(!!this.inputs[p.id]));
    }
    if (this.options.readonly) return;
    const all = [...this.circuit.fixed, ...this.wires];
    for (const { pin, name } of this.pins) {
      const others = all.filter((w) => w.includes(pin)).map((w) => this.nameOf(w[0] === pin ? w[1] : w[0]));
      const b = this.buttons.get(pin);
      b?.setAttribute('aria-label', others.length ? `${name}. Joined to ${others.join(' and ')}` : name);
      b?.classList.toggle('armed', this.armed === pin);
    }
  }

  // ---- "What is this?" ----

  private listenForPointing(): void {
    const root = this.el;
    root.addEventListener('pointermove', (e) => {
      if (this.armed === null) this.pointAt(this.at(e));
      else this.closeTip();
    });
    root.addEventListener('pointerleave', () => this.closeTip());
    // Touch has no hover, so a tap asks too.
    root.addEventListener('pointerdown', (e) => {
      this.spots = [];
      if (this.armed === null) this.pointAt(this.at(e));
      else this.closeTip();
    });
    root.addEventListener('focusin', (e) => {
      const button = e.target as HTMLButtonElement;
      if (!button.matches(':focus-visible')) return;
      const id = button.dataset.id!;
      if (id.includes('.')) this.explainPin(id);
      else this.explainPart(id);
    });
    root.addEventListener('focusout', () => this.closeTip());
    root.addEventListener('keydown', (e) => {
      this.spots = [];
      if (e.key === 'Escape') this.closeTip();
    });
  }

  private pointAt([x, y]: Point): void {
    const pin = this.nearestPin([x, y], 6);
    if (pin) return this.explainPin(pin);
    const wire = this.busy ? -1 : this.wireAt([x, y], true);
    if (wire >= 0) {
      const all = [...this.circuit.fixed, ...this.wires];
      const [a, b] = all[wire]!;
      const own = wire >= this.circuit.fixed.length && !this.options.readonly;
      const note = own ? 'Click to cut it.' : 'This wire stays.';
      return this.openTip(`wire ${wire}`, 'Wire', `${this.nameOf(a)} to ${this.nameOf(b)}. ${note}`, x, y - 4, y + 4);
    }
    const part = this.circuit.parts.find((p) => {
      const { w, h } = shapeOf(p);
      return x >= p.x && x <= p.x + w && y >= p.y - 4 && y <= p.y + h;
    });
    if (part) this.explainPart(part.id);
    else this.closeTip();
  }

  private explainPart(id: string): void {
    const p = this.circuit.parts.find((q) => q.id === id);
    if (!p) return;
    const { w, h } = shapeOf(p);
    const opens = this.buttons.get(id)?.classList.contains('inspect') ? ' Click to look inside.' : '';
    this.openTip(id, p.name, aboutPart(p.kind) + opens, p.x + w / 2, p.y - 6, p.y + h + 4);
  }

  private explainPin(pin: Pin): void {
    const p = this.pinByName.get(pin)!;
    const alone = Object.keys(shapeOf(p.part).pins).length === 1;
    const all = [...this.circuit.fixed, ...this.wires].filter((w) => w.includes(pin));
    const joined = all.map((w) => this.nameOf(w[0] === pin ? w[1] : w[0]));
    const text = [alone ? aboutPart(p.part.kind) : '', joined.length ? `Joined to ${joined.join(' and ')}.` : 'No wire yet.'];
    this.openTip(`${pin} ${joined.length}`, p.name, text.join(' ').trim(), p.x, p.y - 8, p.y + 8);
  }

  /** Opens above the thing, or below it near the top edge, so the thing itself stays in view. */
  private openTip(key: string, title: string, about: string, x: number, above: number, below: number): void {
    if (this.options.tips?.() === false) return this.closeTip();
    if (this.pointed === key) return;
    this.pointed = key;
    this.tip.replaceChildren(el('strong', { textContent: title }), about);
    this.tip.hidden = false;
    const under = above < 48;
    this.tip.classList.toggle('under', under);
    this.tip.style.top = `${((under ? below : above) / HEIGHT) * 100}%`;
    // Keep it inside the board.
    const half = (this.tip.offsetWidth / 2 / (this.el.clientWidth || 1)) * WIDTH;
    this.tip.style.left = `${(Math.max(half + 5, Math.min(WIDTH - half - 5, x)) / WIDTH) * 100}%`;
  }

  private closeTip(): void {
    this.pointed = null;
    this.tip.hidden = true;
  }

  private at(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * HEIGHT];
  }

  private nearestPin([x, y]: Point, reach: number): Pin | null {
    let best: Pin | null = null;
    let least = reach;
    for (const p of this.pins) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < least) [best, least] = [p.pin, d];
    }
    return best;
  }

  /** The nearest wire: the player's own, or with 'any' an index into fixed wires and then the player's. */
  private wireAt([x, y]: Point, any = false): number {
    let best = -1;
    let least = 3.5;
    const skip = any ? 0 : this.circuit.fixed.length;
    this.paths.slice(skip).forEach((path, i) => {
      for (let k = 0; k + 1 < path.length; k++) {
        const [a, b] = [path[k]!, path[k + 1]!];
        const dx = Math.max(Math.min(a[0], b[0]) - x, 0, x - Math.max(a[0], b[0]));
        const dy = Math.max(Math.min(a[1], b[1]) - y, 0, y - Math.max(a[1], b[1]));
        const d = Math.hypot(dx, dy);
        if (d < least) [best, least] = [i, d];
      }
    });
    return best;
  }

  private listen(): void {
    const { el: root } = this;
    if (!this.options.readonly) {
      root.onpointerdown = (e) => {
        if (this.busy || e.button !== 0) return;
        const here = this.at(e);
        const onPart = (e.target as Element).closest('.switch, .inspect');
        const pin = onPart ? null : this.nearestPin(here, 8);
        if (pin) {
          e.preventDefault();
          this.buttons.get(pin)?.focus({ preventScroll: true });
          this.press(pin);
          this.dragging = this.armed !== null;
          this.pointer = here;
          return;
        }
        if (onPart) return;
        if (this.armed !== null) this.disarm();
        else {
          const wire = this.wireAt(here);
          if (wire >= 0) this.cut(wire);
        }
      };
      root.onpointermove = (e) => {
        const here = this.at(e);
        this.pointer = here;
        this.hotPin = this.nearestPin(here, 8);
        const idle = this.armed === null && !this.busy && !(e.target as Element).closest('.switch, .inspect');
        this.hotWire = idle && this.hotPin === null ? this.wireAt(here) : -1;
        root.classList.toggle('cutting', this.hotWire >= 0);
      };
      root.onpointerup = (e) => {
        if (!this.dragging || this.armed === null) return;
        this.dragging = false;
        const target = this.nearestPin(this.at(e), 10);
        // Letting go on the pin where the wire began leaves it ready, so clicking two pins also works.
        if (target && target !== this.armed) this.press(target);
        else if (!target) this.disarm();
      };
      root.onpointerleave = () => {
        this.hotWire = -1;
        this.hotPin = null;
      };
    }
    root.onkeydown = (e) => {
      const active = document.activeElement as HTMLButtonElement;
      const key = [...this.buttons].find(([, b]) => b === active)?.[0];
      if (e.key.startsWith('Arrow') && key) {
        e.preventDefault();
        this.move(key, e.key);
      } else if (e.key === 'Escape' && this.armed !== null) {
        e.preventDefault();
        e.stopPropagation();
        this.disarm();
        this.announce('Wire put down.');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && key && !this.busy && !this.options.readonly) {
        const last = this.wires.findLastIndex((w) => w.includes(key));
        if (last >= 0) this.cut(last);
      }
    };
  }

  /** Arrow keys go to the nearest thing in that direction. */
  private move(from: string, key: string): void {
    const centre = (b: HTMLElement): Point => [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2];
    const [x, y] = centre(this.buttons.get(from)!);
    let best: HTMLButtonElement | null = null;
    let least = Infinity;
    for (const [name, b] of this.buttons) {
      if (name === from) continue;
      const [bx, by] = centre(b);
      const [dx, dy] = [bx - x, by - y];
      const [ahead, aside] =
        key === 'ArrowRight' ? [dx, dy] : key === 'ArrowLeft' ? [-dx, dy] : key === 'ArrowDown' ? [dy, dx] : [-dy, dx];
      if (ahead <= 1) continue;
      const cost = ahead + Math.abs(aside) * 2.5;
      if (cost < least) [best, least] = [b, cost];
    }
    if (!best) return;
    for (const b of this.buttons.values()) b.tabIndex = -1;
    best.tabIndex = 0;
    best.focus();
  }

  // ---- Drawing ----

  private drawGrain(): HTMLCanvasElement {
    const { theme } = this.options;
    const canvas = el('canvas', { width: WIDTH, height: HEIGHT });
    const ctx = canvas.getContext('2d')!;
    rect(ctx, theme.dark, 0, 0, WIDTH, HEIGHT);
    // A wooden frame with a brass edge.
    rect(ctx, theme.mid, 0, 0, WIDTH, HEIGHT);
    dither(ctx, theme.dark, 0, 0, WIDTH, HEIGHT, 1);
    rect(ctx, theme.metal, 3, 3, WIDTH - 6, HEIGHT - 6);
    rect(ctx, theme.dark, 4, 4, WIDTH - 8, HEIGHT - 8);
    // Peg holes on the wiring grid, and worn corners.
    for (let y = 16; y < HEIGHT - 8; y += 16) for (let x = 16; x < WIDTH - 8; x += 16) rect(ctx, theme.mid, x, y, 1, 1);
    for (let i = 0; i < 26; i++) {
      const [x, y] = [12 + Math.floor(noise(i) * (WIDTH - 30)), 12 + Math.floor(noise(i + 50) * (HEIGHT - 24))];
      if (noise(i + 9) > 0.75) rect(ctx, theme.mid, x, y, 2 + Math.floor(noise(i + 80) * 5), 1);
    }
    for (const [x, y] of [[7, 7], [WIDTH - 10, 7], [7, HEIGHT - 10], [WIDTH - 10, HEIGHT - 10]] as const) {
      rect(ctx, theme.metal, x, y, 3, 3);
      rect(ctx, theme.dark, x, y + 1, 3, 1);
    }
    return canvas;
  }

  private drawWire(ctx: Ctx, path: Point[], flow: number, time: number, hot: boolean, thick = false): void {
    const { theme } = this.options;
    const stroke = (color: string, size: number) => {
      const o = Math.floor(size / 2);
      for (let i = 0; i + 1 < path.length; i++) {
        const [[ax, ay], [bx, by]] = [path[i]!, path[i + 1]!];
        rect(ctx, color, Math.min(ax, bx) - o, Math.min(ay, by) - o, Math.abs(bx - ax) + size, Math.abs(by - ay) + size);
      }
    };
    // A dark edge makes a crossing look like a bridge, not a joint.
    stroke(theme.dark, (flow ? 5 : 3) + (thick ? 2 : 0));
    if (hot) {
      stroke(theme.light, 1);
      const middle = path[Math.floor((path.length - 1) / 2)]!;
      const after = path[Math.floor((path.length - 1) / 2) + 1] ?? middle;
      const [x, y] = [(middle[0] + after[0]) / 2, (middle[1] + after[1]) / 2];
      disc(ctx, theme.light, x, y, 5);
      line(ctx, theme.dark, x - 2, y - 2, x + 2, y + 2);
      line(ctx, theme.dark, x + 2, y - 2, x - 2, y + 2);
      return;
    }
    if (thick) {
      // Two rails with a stripe between them: a bundle, not one fat wire.
      stroke(flow ? theme.light : theme.metal, 5);
      stroke(theme.dark, 3);
      if (!flow) return;
      stroke(theme.light, 1);
    } else {
      if (!flow) return stroke(theme.metal, 1);
      stroke(theme.light, 3);
    }
    // Dots travel the way the current runs. Stronger current, faster dots.
    const speed = Math.min(0.05, 0.02 + Math.abs(flow) * 0.012);
    const shift = reducedMotion() ? 0 : (time * speed) % 8;
    let travelled = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const [[ax, ay], [bx, by]] = [path[i]!, path[i + 1]!];
      const length = Math.abs(bx - ax) + Math.abs(by - ay);
      const [ux, uy] = [Math.sign(bx - ax), Math.sign(by - ay)];
      for (let d = 0; d <= length; d++) {
        const phase = flow > 0 ? travelled + d - shift : travelled + d + shift;
        if (((Math.floor(phase) % 8) + 8) % 8 < 2) rect(ctx, theme.dark, ax + ux * d, ay + uy * d, 1, 1);
      }
      travelled += length;
    }
  }

  private frame = (time: number): void => {
    if (!this.el.isConnected && time > 0 && this.started) return;
    this.started ||= this.el.isConnected;
    this.draw(time);
    requestAnimationFrame(this.frame);
  };
  private started = false;

  private draw(time: number): void {
    const ctx = this.canvas.getContext('2d')!;
    const { theme } = this.options;
    ctx.drawImage(this.grain, 0, 0);

    const { flow, fault, on } = this.reading;
    // A blown fuse stops everything.
    const alive = (i: number) => (fault?.kind === 'short' ? 0 : flow[i] ?? 0);
    const fixed = this.circuit.fixed.length;
    const order = this.paths.map((_, i) => i).sort((a, b) => Math.abs(Math.sign(alive(a))) - Math.abs(Math.sign(alive(b))));
    const all = [...this.circuit.fixed, ...this.wires];
    for (const i of order) {
      this.drawWire(ctx, this.paths[i]!, alive(i), time, this.hotWire >= 0 && i - fixed === this.hotWire, this.width(all[i]![0]) > 1);
    }

    for (const p of this.circuit.parts) {
      const lit = !!on[p.id] && fault?.kind !== 'short';
      const flicker = fault?.kind === 'unstable' && p.kind.startsWith('relay') && Math.floor(time / 60) % 2 === 0;
      shapeOf(p).draw(ctx, theme, p, this.stands(p, lit !== flicker), time, this.holds(p));
      if (fault?.kind === 'overload' && fault.part === p.id) {
        for (let i = 0; i < 4; i++) {
          const rise = (time / 60 + i * 7) % 20;
          disc(ctx, theme.light, p.x + 10 + i * 9 + Math.sin(rise / 3) * 2, p.y - rise / 2, 1.5);
        }
      }
    }

    // A dot means joined. Wires that cross without one do not touch.
    for (const j of this.joints) {
      if (this.pins.some((p) => p.x === j.x && p.y === j.y)) continue;
      const strong = j.wires.some((i) => alive(i));
      disc(ctx, theme.dark, j.x, j.y, 4);
      disc(ctx, strong ? theme.light : theme.metal, j.x, j.y, 3);
    }

    const joints = new Set([...this.circuit.fixed, ...this.wires].flat());
    for (const p of this.pins) {
      const hot = !this.options.readonly && (this.hotPin === p.pin || this.armed === p.pin);
      const wanted = this.armed !== null && this.allowed(p.pin);
      rect(ctx, theme.dark, p.x - 3, p.y - 3, 7, 7);
      rect(ctx, hot || wanted ? theme.light : theme.metal, p.x - 2, p.y - 2, 5, 5);
      if (joints.has(p.pin)) rect(ctx, theme.dark, p.x, p.y, 1, 1);
      else rect(ctx, theme.dark, p.x - 1, p.y - 1, 3, 3);
      if (hot) this.bracket(ctx, theme.light, p.x, p.y, 6);
      if (p.mark) this.drawMark(ctx, p);
    }
    this.highlight.forEach((pin) => {
      const p = this.pinByName.get(pin);
      if (p) this.bracket(ctx, theme.light, p.x, p.y, 6 + (reducedMotion() ? 0 : Math.floor(time / 250) % 3));
    });

    if (this.armed !== null) {
      const from = this.pinByName.get(this.armed)!;
      const focus = this.hotPin !== null && this.hotPin !== this.armed ? this.pinByName.get(this.hotPin) : null;
      const to: Point | null = focus ? [focus.x, focus.y] : this.pointer;
      if (to) {
        line(ctx, theme.dark, from.x - 1, from.y - 1, to[0] - 1, to[1] - 1, 3);
        line(ctx, theme.light, from.x, from.y, to[0], to[1]);
      }
    }
    if (fault?.kind === 'short') {
      rect(ctx, theme.light, WIDTH / 2 - 52, 80, 105, 21);
      rect(ctx, theme.dark, WIDTH / 2 - 50, 82, 101, 17);
      text(ctx, theme.light, 'FUSE BLOWN', WIDTH / 2, 87, { align: 'center' });
    }
    this.options.paint?.(ctx, this, time);
    for (const id of this.spots) this.drawSpot(ctx, id, time);
  }

  /** Is this switch on, or this lamp lit? */
  private stands(p: PlacedPart, lit: boolean): boolean {
    if (p.kind === 'pushRest1') return this.inputs[p.id] !== false;
    return isSwitch(p.kind) ? !!this.inputs[p.id] : lit;
  }

  private holds(p: PlacedPart): number | undefined {
    if (p.kind === 'cards') return Number(this.inputs[p.id] ?? p.cards![0]);
    const { values } = this.reading;
    return values?.[p.id] ?? values?.[`${p.id}.q`];
  }

  private drawSpot(ctx: Ctx, id: string, time: number): void {
    const { theme } = this.options;
    const p = this.circuit.parts.find((q) => q.id === id)!;
    const { w, h } = shapeOf(p);
    const out = 5 + (reducedMotion() ? 0 : Math.floor(time / 300) % 2);
    // A label that says the name already goes inside the frame, and needs no second one.
    const labelled = p.label !== undefined && p.name.toUpperCase().replace(/ (BUTTON|SWITCH|LAMP)$/, '') === p.label;
    const below = p.kind.startsWith('output');
    const [x0, y0, x1, y1] = [
      p.x - out,
      p.y - out - (labelled && !below ? 11 : 2),
      p.x + w + out,
      p.y + h + out + (labelled && below ? 11 : 0),
    ];
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      rect(ctx, theme.light, sx > 0 ? x : x - 7, y, 8, 1);
      rect(ctx, theme.light, x, sy > 0 ? y : y - 7, 1, 8);
    }
    if (labelled || shapeOf(p).titled) return;
    const [left, top, wide] = this.tagBox(id);
    rect(ctx, theme.light, left, top, wide, 11);
    text(ctx, theme.dark, p.name, left + 3, top + 2);
  }

  /** Puts a part's name where it hides the least: above, below or beside it. */
  private tagBox(id: string): readonly [number, number, number] {
    const p = this.circuit.parts.find((q) => q.id === id)!;
    const { w, h } = shapeOf(p);
    const wide = textWidth(p.name) + 6;
    const middle = p.x + w / 2 - wide / 2;
    const taken = this.circuit.parts.map((q) => [q.x - 4, q.y - 4, shapeOf(q).w + 8, shapeOf(q).h + 8] as const);
    const tags = this.spots.slice(0, this.spots.indexOf(id)).map((q) => [...this.tagBox(q), 11] as const);
    const hidden = (x: number, y: number) =>
      [...taken, ...tags].reduce((sum, [bx, by, bw, bh]) => {
        const across = Math.min(x + wide, bx + bw) - Math.max(x, bx);
        const down = Math.min(y + 11, by + bh) - Math.max(y, by);
        return sum + (across > 0 && down > 0 ? across * down : 0);
      }, 0);
    const places = [
      [middle, p.y - 20],
      [middle, p.y + h + 9],
      [p.x - wide - 10, p.y + h / 2 - 5],
      [p.x + w + 10, p.y + h / 2 - 5],
    ]
      .map(([x, y]) => [Math.max(6, Math.min(WIDTH - wide - 6, x!)), Math.max(6, Math.min(HEIGHT - 17, y!))] as const)
      .map(([x, y]) => ({ x, y, cost: hidden(x, y) }));
    const best = places.reduce((a, b) => (b.cost < a.cost ? b : a));
    return [Math.round(best.x), Math.round(best.y), wide];
  }

  private allowed(pin: Pin): boolean {
    if (pin === this.armed) return false;
    return this.circuit.level === 'electric' || (this.role(pin) !== this.role(this.armed!) && this.width(pin) === this.width(this.armed!));
  }

  private bracket(ctx: Ctx, color: string, x: number, y: number, r: number): void {
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      rect(ctx, color, x + sx * r - (sx > 0 ? 2 : 0), y + sy * r, 3, 1);
      rect(ctx, color, x + sx * r, y + sy * r - (sy > 0 ? 2 : 0), 1, 3);
    }
  }

  private drawMark(ctx: Ctx, p: PlacedPin): void {
    const [x, y] = markBox(p, this.pins);
    text(ctx, this.options.theme.light, p.mark!, x, y, { small: true });
  }
}
