// ============================================================================
// PORTBUS.TS — Typed value bus shared between Graph Runtime and engines
// key format: `${nodeId}:${portId}`
// ============================================================================

export type BusValue = number | Float32Array | null;

export interface BusEntry {
  value: BusValue;
  kind:  string;
  ts:    number;   // AudioContext.currentTime when written
}

export class PortBus {
  private data = new Map<string, BusEntry>();

  key(nodeId: string, portId: string): string {
    return `${nodeId}:${portId}`;
  }

  write(nodeId: string, portId: string, value: BusValue, kind: string, ts: number): void {
    this.data.set(this.key(nodeId, portId), { value, kind, ts });
  }

  read(nodeId: string, portId: string): BusValue {
    return this.data.get(this.key(nodeId, portId))?.value ?? null;
  }

  readNumber(nodeId: string, portId: string, fallback = 0): number {
    const v = this.read(nodeId, portId);
    return typeof v === 'number' ? v : fallback;
  }

  has(nodeId: string, portId: string): boolean {
    return this.data.has(this.key(nodeId, portId));
  }

  clear(): void { this.data.clear(); }
}

export const portBus = new PortBus();
