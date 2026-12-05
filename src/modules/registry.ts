import type { ModulePlugin } from '../engine/types';
import { headingPlugin } from './heading/plugin';

/** Code modules. Order sets the order of setup draws, so append only. */
export const MODULES: ModulePlugin<any>[] = [headingPlugin];

export function getModule(id: string): ModulePlugin<any> | undefined {
  return MODULES.find((m) => m.id === id);
}
