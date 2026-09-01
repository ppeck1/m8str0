import type { NodeDefinition } from '../../types/nodes';

export const KaleidoscopeOutNode: NodeDefinition = {
  type: 'KaleidoscopeOut',
  category: 'visual',
  displayName: 'Kaleidoscope',
  description: 'Curl-noise field + kaleidoscope mirror. Webcam can replace or blend with the field source.',
  params: {
    slices:      { type: 'number', default: 6,    min: 2,   max: 32,  step: 1              },
    rotation:    { type: 'number', default: 0,    min: 0,   max: 360, step: 1, unit: 'deg' },
    zoom:        { type: 'number', default: 1.0,  min: 0.1, max: 4,   step: 0.01           },
    energy:      { type: 'number', default: 0.4,  min: 0,   max: 1,   step: 0.01           },
    speed:       { type: 'number', default: 0.5,  min: 0,   max: 1,   step: 0.01           },
    color:       { type: 'number', default: 0.65, min: 0,   max: 1,   step: 0.01           },
    density:     { type: 'number', default: 0.5,  min: 0,   max: 1,   step: 0.01           },
    coherence:   { type: 'number', default: 0.7,  min: 0,   max: 1,   step: 0.01           },
    decay:       { type: 'number', default: 0.97, min: 0.8, max: 0.999, step: 0.001        },
    webcamBlend: { type: 'number', default: 0,    min: 0,   max: 1,   step: 0.01,
                   label: '0=field / 1=webcam'                                              },
  },
  inputs: [
    { id: 'in_texture',      name: 'Texture',      kind: 'gl.texture', optional: true },
    { id: 'in_slices',       name: 'Slices',       kind: 'control.scalar' },
    { id: 'in_rotation',     name: 'Rotation',     kind: 'control.scalar' },
    { id: 'in_zoom',         name: 'Zoom',         kind: 'control.scalar' },
    { id: 'in_energy',       name: 'Energy',       kind: 'control.scalar' },
    { id: 'in_speed',        name: 'Speed',        kind: 'control.scalar' },
    { id: 'in_color',        name: 'Color',        kind: 'control.scalar' },
    { id: 'in_webcam_blend', name: 'Webcam Mix',   kind: 'control.scalar', optional: true },
  ],
  outputs: [],
  ui: { width: 190, color: '#b794f6' },
};
