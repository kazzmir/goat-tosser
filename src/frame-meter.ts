export function createFrameMeter(fps: HTMLElement, frameTime: HTMLElement, graph: SVGSVGElement) {
  const guides = graph.querySelector('.frame-guides')!, trace = graph.querySelector('.frame-samples')!;
  const { width, height } = graph.viewBox.baseVal;
  const history = new Float32Array(120);
  let head = 0, count = 0, previous: number | undefined, lastDraw = -Infinity;
  const recent = (age: number) => history[(head - 1 - age + history.length) % history.length];

  function reset() {
    head = 0; count = 0; previous = undefined; lastDraw = -Infinity;
    fps.textContent = '— FPS';
    frameTime.textContent = '— ms';
    trace.removeAttribute('points');
  }

  function draw() {
    let largest = 40;
    for (let i = 0; i < count; i++) largest = Math.max(largest, recent(i));
    const ceiling = Math.ceil(largest / 10) * 10;
    const y = (ms: number) => height - 3 - ms / ceiling * (height - 6);
    guides.setAttribute('d', [1000 / 60, 1000 / 30].map(budget => `M0 ${y(budget).toFixed(1)}H${width}`).join(' '));
    const points: string[] = [];
    for (let age = count - 1; age >= 0; age--) {
      const x = width - 3 - age * (width - 6) / (history.length - 1);
      points.push(`${x.toFixed(1)},${y(recent(age)).toFixed(1)}`);
    }
    trace.setAttribute('points', points.join(' '));
  }

  function sample(now: number) {
    const prior = previous;
    previous = now;
    if (prior === undefined || now <= prior) return;
    const delta = now - prior;
    if (delta > 1000) { reset(); previous = now; return; }
    history[head] = delta;
    head = (head + 1) % history.length;
    count = Math.min(count + 1, history.length);
    if (now - lastDraw < 90) return;
    lastDraw = now;
    let frames = 0, duration = 0;
    while (frames < count && duration < 500) duration += recent(frames++);
    fps.textContent = `${Math.round(1000 * frames / duration)} FPS`;
    frameTime.textContent = `${delta.toFixed(1)} ms`;
    draw();
  }

  return { sample, reset };
}
