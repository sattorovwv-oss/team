/** Камера: своими глазами, со спины или сверху. */
export type CamMode = 'eyes' | 'back' | 'top';
export const camMode = { now: 'eyes' as CamMode };
const MODES: CamMode[] = ['eyes', 'back', 'top'];
export function nextCam(): CamMode {
  camMode.now = MODES[(MODES.indexOf(camMode.now) + 1) % MODES.length];
  return camMode.now;
}
