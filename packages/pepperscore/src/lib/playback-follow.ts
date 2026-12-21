/** Insets are CSS pixels covered by fixed controls inside the scrolling area. */
export type PlaybackFollow = boolean | { container?: HTMLElement | null; insetTop?: number; insetBottom?: number };

const SUSPEND_MS = 2800;
const DURATION_MS = 480;

/** Work in client coordinates so the score can start anywhere inside a host's scrollport. */
function destination(view: HTMLElement, system: HTMLElement, before: number, after: number, pagePad?: number) {
  const box = view.getBoundingClientRect();
  const edge = box.top + view.clientTop;
  const top = Math.max(0, edge) + before;
  const bottom = Math.min(window.innerHeight, edge + view.clientHeight) - after;
  const room = bottom - top;
  // Vertical paint reveal temporarily scales the score around its top edge. A small scale error
  // at the opening would move the target by hundreds of pixels on later systems.
  const content = system.closest('.score-content');
  const transform = content && getComputedStyle(content).transform;
  const scale = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).d : 1;
  const origin = scale !== 1 ? content!.getBoundingClientRect().top : 0;
  const unscaled = (y: number) => origin + (y - origin) / scale;
  const current = system.getBoundingClientRect();
  const start = unscaled(current.top);
  if (room <= 0 || !current.height) return view.scrollTop;
  const sibling = system.nextElementSibling;
  const next = sibling?.classList.contains('score-system') ? sibling.getBoundingClientRect() : null;
  // Leave an already readable last line alone. On a short screen use all spare room for the next line.
  const required = next ? Math.min(room, unscaled(next.bottom) - start) : Math.min(room, current.height / scale);
  const pairFits = next && unscaled(next.bottom) - start <= room;
  // Preserve the reader's keyboard page alignment on single-system pages. Never lose a
  // complete second system to padding, or move a readable final system just to align it.
  const needed = pagePad !== undefined && !pairFits ? Math.min(room, current.height / scale) : required;
  const pad = Math.min(pagePad ?? 8, Math.max(0, room - needed));
  if (start >= top - 1 && start + needed <= bottom + 1) return view.scrollTop;
  return Math.max(0, Math.min(view.scrollHeight - view.clientHeight, view.scrollTop + start - top - pad));
}

/** One owner per reader. A held note can outlast both a resize and the manual-scroll timeout. */
export class PlaybackFollower {
  private view?: HTMLElement;
  private system?: HTMLElement;
  private frame = 0;
  private timer = 0;
  private touching = false;
  private pagePad?: number;
  private before = 0;
  private after = 0;

  private cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  reset() {
    this.cancel();
    this.system = undefined;
    clearTimeout(this.timer);
    this.timer = 0;
  }

  suspend = () => {
    if (!this.system) return;
    this.cancel();
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      this.align();
    }, SUSPEND_MS);
  };

  attach(view: HTMLElement, before: number, after: number) {
    this.view = view;
    this.before = before;
    this.after = after;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const resize = () => this.align();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    const touch = (event: TouchEvent) => {
      this.touching = event.touches.length > 0;
      this.suspend();
    };
    const pointer = (event: PointerEvent) => { if (event.target === view) this.suspend(); };
    const momentum = () => { if (this.timer) this.suspend(); };
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    view.addEventListener('wheel', this.suspend, options);
    view.addEventListener('pointerdown', pointer, options);
    view.addEventListener('touchstart', touch, options);
    view.addEventListener('touchend', touch, options);
    view.addEventListener('touchcancel', touch, options);
    view.addEventListener('scroll', momentum, options);
    window.addEventListener('resize', resize, options);
    motion.addEventListener('change', resize, options);
    return () => {
      controller.abort();
      observer.disconnect();
      this.reset();
      this.touching = false;
      this.view = undefined;
    };
  }

  follow(system: HTMLElement, pagePad?: number) {
    this.pagePad = pagePad;
    if (this.system === system) return;
    this.system = system;
    this.align();
  }

  private align() {
    this.cancel();
    const { view, system } = this;
    if (!view || !system?.isConnected || this.timer || this.touching) return;
    const target = destination(view, system, this.before, this.after, this.pagePad);
    const start = view.scrollTop, distance = target - start;
    if (Math.abs(distance) <= 1) return;
    const scroll = (top: number) => view.scrollTo({ top, behavior: 'instant' });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { scroll(target); return; }
    const began = performance.now();
    const step = (now: number) => {
      if (!system.isConnected || !view.isConnected) return;
      const t = Math.max(0, Math.min(1, (now - began) / DURATION_MS));
      scroll(start + distance * t * t * (3 - 2 * t));
      this.frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    this.frame = requestAnimationFrame(step);
  }
}
