import type { Kind } from "./model.ts";
let context: AudioContext | undefined;
let generation = 0;
let output: GainNode | undefined;
export function silence() {
  generation++;
  try {
    output?.disconnect();
  } catch {}
  output = undefined;
}
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", silence);

// Call inside a trusted user gesture. No sound is scheduled until the write succeeds.
export function arm(enabled: boolean) {
  if (!enabled || typeof AudioContext === "undefined" || document.hidden)
    return;
  silence();
  const ticket = generation;
  try {
    const ctx = (context ??= new AudioContext());
    const ready = ctx.resume().then(
      () => true,
      () => false,
    );
    let used = false;
    return async (kind: Kind) => {
      if (used) return;
      used = true;
      try {
        if (document.hidden || ticket !== generation) return;
        const started = performance.now();
        const ok = await Promise.race([
          ready,
          new Promise<boolean>((resolve) =>
            setTimeout(() => resolve(false), 350),
          ),
        ]);
        if (
          !ok ||
          ctx.state !== "running" ||
          document.hidden ||
          ticket !== generation ||
          performance.now() - started > 350
        )
          return;
        play(ctx, kind);
      } catch {
        /* Audio support is optional. */
      }
    };
  } catch {
    return;
  }
}
function play(ctx: AudioContext, kind: Kind) {
  const bus = (output = ctx.createGain());
  bus.connect(ctx.destination);
  const now = ctx.currentTime,
    incoming = kind !== "Expense";
  const envelope = (
    peak: number,
    start: number,
    length: number,
    attack: number,
  ) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.00001, start + length);
    g.connect(bus);
    return g;
  };
  const air = ctx.createBufferSource(),
    buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.27), ctx.sampleRate);
  const samples = buf.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  air.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(incoming ? 500 : 1600, now);
  filter.frequency.exponentialRampToValueAtTime(
    incoming ? 2200 : 450,
    now + 0.22,
  );
  air
    .connect(filter)
    .connect(envelope(incoming ? 0.065 : 0.033, now, 0.27, 0.11));
  air.start(now);
  if (!incoming) return;
  for (const [delay, hz, gain] of [
    [0.11, 987.77, 0.034],
    [0.19, 1318.51, 0.031],
    [0.19, 2656, 0.006],
  ]) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    osc.connect(envelope(gain, now + delay, 0.38, 0.008));
    osc.start(now + delay);
    osc.stop(now + delay + 0.4);
  }
}
