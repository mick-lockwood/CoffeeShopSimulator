import type { ShotTastingSlip } from './types';

export interface GameEventMap {
  'beans:pouring': { gramsDelta: number };
  'scale:tared': { station: 'bench' | 'drip-tray' };
  'grinder:tick': { active: boolean; grindSetting: number };
  'grinder:complete': { doseGrams: number };
  'puck:wdt': { distributionScore: number };
  'puck:tamped': { compression: number; tiltDeg: number; channellingRisk: number };
  'portafilter:locked': { groupHeadX: number; groupHeadY: number };
  'portafilter:knocked': { hadSpentPuck: boolean };
  'shot:started': Record<string, never>;
  'shot:stopped': { slip: ShotTastingSlip };
  'ui:toast': { message: string };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Handler<never>>>();

  on<K extends keyof GameEventMap>(event: K, handler: Handler<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => {
      set?.delete(handler as Handler<never>);
    };
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      (handler as Handler<GameEventMap[K]>)(payload);
    }
  }
}
