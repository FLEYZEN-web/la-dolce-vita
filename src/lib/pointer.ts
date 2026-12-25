/**
 * The cursor position, -1..1 on both axes, smoothed outside React. One loop feeds everything that
 * follows the hand (parallax, plate tilt, studio light) and sleeps once it has caught up.
 */

type Listener = (x: number, y: number) => void;

class PointerSpring {
  x = 0;
  y = 0;
  private tx = 0;
  private ty = 0;
  private raf = 0;
  private last = 0;
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    if (this.listeners.size === 0) this.start();
    this.listeners.add(listener);
    listener(this.x, this.y);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.end();
    };
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    this.aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  };

  private onLeave = () => this.aim(0, 0);

  private aim(x: number, y: number): void {
    this.tx = x;
    this.ty = y;
    if (!this.raf) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60;
    this.last = now;
    const k = 1 - Math.exp(-dt * 6.5);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    const rest = Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) < 0.0008;
    this.listeners.forEach((l) => l(this.x, this.y));
    this.raf = rest ? 0 : requestAnimationFrame(this.tick);
  };

  private start(): void {
    window.addEventListener('pointermove', this.onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
  }

  private end(): void {
    window.removeEventListener('pointermove', this.onMove);
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

export const pointer = new PointerSpring();
