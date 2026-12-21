import { ARM, HOLD } from './trolley';

/** Камера: своими глазами или со спины. */
export type CamMode = 'eyes' | 'back';
export const camMode = { now: 'eyes' as CamMode };
const MODES: CamMode[] = ['eyes', 'back'];
/** До ручки своей тележки: глазами она дальше, чтобы была видна; со спины — в руках, как у других покупателей. */
export const holdNow = () => (camMode.now === 'eyes' ? HOLD : ARM);
export function nextCam(): CamMode {
  camMode.now = MODES[(MODES.indexOf(camMode.now) + 1) % MODES.length];
  return camMode.now;
}
