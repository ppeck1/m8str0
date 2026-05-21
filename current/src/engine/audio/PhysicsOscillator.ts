// ============================================================================
// PHYSICSOSCILLATOR.TS — Coupled ODE solver
// Implements: a'' + 2ζω a' + ω²a = Σⱼ γᵢⱼ aⱼ + Fᵢ(t)
// ============================================================================

export interface OscBand {
  a:   number;   // displacement
  v:   number;   // velocity
  omega: number; // natural frequency (rad/s)
  zeta: number;  // damping ratio
}

/** Asymmetric coupling matrix — rows are source, columns are target.
 *  Low → Mid strongly (0.8), Mid ↔ balanced (0.4), High → weakly (0.1/0.3) */
export const DEFAULT_COUPLING: number[][] = [
  [0,    0.8,  0.1],  // Low drives Mid strongly
  [0.4,  0,    0.4],  // Mid balanced
  [0.1,  0.3,  0  ],  // High weakly influences
];

export class PhysicsOscillator {
  bands: OscBand[];
  coupling: number[][];
  energyMax: number;

  constructor(frequencies: [number, number, number] = [110, 220, 440], energyMax = 1.0) {
    this.energyMax = energyMax;
    this.coupling  = DEFAULT_COUPLING.map((r) => [...r]);
    this.bands = frequencies.map((f) => ({
      a:     0,
      v:     0,
      omega: 2 * Math.PI * f,
      zeta:  0.05,
    }));
  }

  /** Integrate one time-step (Verlet / semi-implicit Euler) */
  step(dt: number, forces: [number, number, number]): void {
    const n = this.bands.length;
    const accels: number[] = new Array(n).fill(0);

    for (let i = 0; i < n; i++) {
      const band = this.bands[i];
      const { a, v, omega, zeta } = band;
      // Linear restoring + damping
      let acc = -2 * zeta * omega * v - omega * omega * a;
      // Coupling from other bands
      for (let j = 0; j < n; j++) {
        if (i !== j) acc += this.coupling[j][i] * this.bands[j].a;
      }
      // External forcing
      acc += forces[i];
      accels[i] = acc;
    }

    // Semi-implicit Euler update
    for (let i = 0; i < n; i++) {
      this.bands[i].v += accels[i] * dt;
      this.bands[i].a += this.bands[i].v * dt;
    }

    this.applyGovernor();
  }

  /** Compute total energy across all bands */
  totalEnergy(): number {
    return this.bands.reduce((sum, b) => sum + 0.5 * (b.v * b.v + b.omega * b.omega * b.a * b.a), 0);
  }

  /** Governor: compress High → Mid → Low when energy exceeds cap */
  private applyGovernor(): void {
    const E = this.totalEnergy();
    if (E <= this.energyMax) return;
    const scale = Math.sqrt(this.energyMax / E);
    this.bands[2].a *= scale * 0.5; this.bands[2].v *= scale * 0.5; // High: 3x
    this.bands[1].a *= scale * 0.7; this.bands[1].v *= scale * 0.7; // Mid: 2x
    this.bands[0].a *= scale * 0.9; this.bands[0].v *= scale * 0.9; // Low: 1.5x
  }

  setBandFrequency(bandIdx: number, hz: number): void {
    if (this.bands[bandIdx]) this.bands[bandIdx].omega = 2 * Math.PI * hz;
  }

  setCoupling(matrix: number[][]): void {
    this.coupling = matrix.map((r) => [...r]);
  }
}
