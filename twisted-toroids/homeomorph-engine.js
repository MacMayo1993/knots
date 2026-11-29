// Frames and topology checks for a morph, scheduled so the newest requested
// frame always goes first and the timeline check fills the idle time. The
// page runs this in a worker when it can and on its own thread otherwise.
import { makeGrid, sampleField, surfaceNets, topology } from './homeomorph-field.js';
import { byId, morph } from './homeomorph-shapes.js';

export const grid = makeGrid(72);
let buffer = null;
function field(a, b, s) {
  buffer ??= new Float32Array(grid.n ** 3);
  return sampleField(morph(byId[a], byId[b], s), grid, buffer);
}
export function frame(a, b, s) {
  const values = field(a, b, s);
  return { ...surfaceNets(values, grid), topology: topology(values, grid) };
}
export const check = (a, b, s) => topology(field(a, b, s), grid);

// `post(message, transfer)` receives { type: 'frame' | 'check', ... }.
export function createScheduler(post) {
  let wanted = null,
    timeline = null,
    queued = false;
  function work() {
    queued = false;
    if (wanted) {
      const job = wanted;
      wanted = null;
      const result = frame(job.a, job.b, job.s);
      post({ type: 'frame', ...job, ...result }, [result.positions.buffer, result.indices.buffer]);
    } else if (timeline && timeline.next < timeline.count) {
      const k = timeline.next++,
        s = k / (timeline.count - 1);
      post({ type: 'check', id: timeline.id, k, s, topology: check(timeline.a, timeline.b, s) });
    } else return;
    pump();
  }
  function pump() {
    if (!queued) {
      queued = true;
      setTimeout(work, 0);
    }
  }
  return function receive(job) {
    if (job.type === 'frame') wanted = job;
    else if (job.type === 'timeline') timeline = { ...job, next: 0 };
    pump();
  };
}
