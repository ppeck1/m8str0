/**
 * M8S7R0 - Node Registry (Authoritative)
 * 
 * Defines all node types with their ports, parameters, and metadata.
 * Used for node creation, validation, and UI generation.
 */

import { PortKinds } from './patch-schema.js';

// ============================================================================
// NODE DEFINITION STRUCTURE
// ============================================================================

/**
 * @typedef {Object} ParamDef
 * @property {'number'|'string'|'boolean'|'enum'} type
 * @property {*} default - Default value
 * @property {number} [min] - For number type
 * @property {number} [max] - For number type
 * @property {number} [step] - For number type
 * @property {string[]} [options] - For enum type
 * @property {string} [unit] - Display unit (Hz, ms, dB, etc.)
 */

/**
 * @typedef {Object} PortDef
 * @property {string} id
 * @property {string} name
 * @property {string} kind - PortKind
 */

/**
 * @typedef {Object} NodeDefinition
 * @property {string} type - Node type identifier
 * @property {string} category - For UI grouping
 * @property {string} displayName - Human-readable name
 * @property {string} description
 * @property {Object.<string, ParamDef>} params
 * @property {PortDef[]} inputs
 * @property {PortDef[]} outputs
 * @property {Object} [ui] - UI hints
 * @property {number} [ui.width]
 * @property {number} [ui.height]
 * @property {string} [ui.color] - Accent color for node
 */

// ============================================================================
// INPUT NODES
// ============================================================================

const WebcamIn = {
    type: 'WebcamIn',
    category: 'Input',
    displayName: 'Webcam Input',
    description: 'Captures video from webcam',
    params: {
        deviceId: {
            type: 'string',
            default: 'default'
        },
        width: {
            type: 'number',
            default: 640,
            min: 320,
            max: 1920
        },
        height: {
            type: 'number',
            default: 480,
            min: 240,
            max: 1080
        },
        facingMode: {
            type: 'enum',
            default: 'user',
            options: ['user', 'environment']
        }
    },
    inputs: [],
    outputs: [
        {
            id: 'out_video',
            name: 'Video',
            kind: PortKinds.VIDEO_FRAME
        }
    ],
    ui: {
        width: 180,
        color: '#ff6b6b'
    }
};

const Clock = {
    type: 'Clock',
    category: 'Input',
    displayName: 'Clock',
    description: 'Generates phase and tempo signals',
    params: {
        bpm: {
            type: 'number',
            default: 120,
            min: 20,
            max: 300,
            step: 1,
            unit: 'BPM'
        },
        running: {
            type: 'boolean',
            default: true
        }
    },
    inputs: [],
    outputs: [
        {
            id: 'out_phase',
            name: 'Phase',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'out_beat',
            name: 'Beat',
            kind: PortKinds.CONTROL_EVENT
        },
        {
            id: 'out_bar',
            name: 'Bar',
            kind: PortKinds.CONTROL_EVENT
        }
    ],
    ui: {
        width: 160,
        color: '#ffd93d'
    }
};

const Constant = {
    type: 'Constant',
    category: 'Input',
    displayName: 'Constant',
    description: 'Outputs a constant scalar value',
    params: {
        value: {
            type: 'number',
            default: 0.5,
            min: 0,
            max: 1,
            step: 0.01
        }
    },
    inputs: [],
    outputs: [
        {
            id: 'out_value',
            name: 'Value',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    ui: {
        width: 140,
        color: '#8a8a9a'
    }
};

const LFO = {
    type: 'LFO',
    category: 'Input',
    displayName: 'LFO',
    description: 'Low-frequency oscillator for modulation',
    params: {
        frequency: {
            type: 'number',
            default: 1,
            min: 0.01,
            max: 20,
            step: 0.01,
            unit: 'Hz'
        },
        shape: {
            type: 'enum',
            default: 'sine',
            options: ['sine', 'triangle', 'square', 'saw']
        },
        phase: {
            type: 'number',
            default: 0,
            min: 0,
            max: 1,
            step: 0.01
        },
        amplitude: {
            type: 'number',
            default: 1,
            min: 0,
            max: 2,
            step: 0.01
        },
        offset: {
            type: 'number',
            default: 0,
            min: -1,
            max: 1,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_reset',
            name: 'Reset',
            kind: PortKinds.CONTROL_EVENT
        }
    ],
    outputs: [
        {
            id: 'out_value',
            name: 'Value',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    ui: {
        width: 160,
        color: '#b794f6'
    }
};

const MathNode = {
    type: 'Math',
    category: 'Input',
    displayName: 'Math',
    description: 'Mathematical operations on scalars',
    params: {
        operation: {
            type: 'enum',
            default: 'add',
            options: ['add', 'subtract', 'multiply', 'divide', 'min', 'max', 'pow', 'abs', 'clamp']
        },
        operandB: {
            type: 'number',
            default: 0,
            min: -10,
            max: 10,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_a',
            name: 'A',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_b',
            name: 'B',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_result',
            name: 'Result',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    ui: {
        width: 140,
        color: '#4a9eff'
    }
};

const Slew = {
    type: 'Slew',
    category: 'Input',
    displayName: 'Slew/EMA',
    description: 'Smooth value changes with exponential moving average',
    params: {
        timeMs: {
            type: 'number',
            default: 100,
            min: 1,
            max: 5000,
            step: 1,
            unit: 'ms'
        }
    },
    inputs: [
        {
            id: 'in_value',
            name: 'Input',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_value',
            name: 'Output',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    ui: {
        width: 140,
        color: '#6bcf7f'
    }
};

// ============================================================================
// AUDIO NODES
// ============================================================================

const Oscillator = {
    type: 'Oscillator',
    category: 'Audio',
    displayName: 'Oscillator',
    description: 'Audio tone generator',
    params: {
        frequency: {
            type: 'number',
            default: 440,
            min: 20,
            max: 8000,
            step: 1,
            unit: 'Hz'
        },
        shape: {
            type: 'enum',
            default: 'sine',
            options: ['sine', 'square', 'sawtooth', 'triangle']
        },
        detune: {
            type: 'number',
            default: 0,
            min: -1200,
            max: 1200,
            step: 1,
            unit: 'cents'
        }
    },
    inputs: [
        {
            id: 'in_freq',
            name: 'Frequency',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_detune',
            name: 'Detune',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_signal',
            name: 'Audio',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    ui: {
        width: 160,
        color: '#ff8e53'
    }
};

const Filter = {
    type: 'Filter',
    category: 'Audio',
    displayName: 'Filter',
    description: 'Audio filter (lowpass, highpass, bandpass)',
    params: {
        type: {
            type: 'enum',
            default: 'lowpass',
            options: ['lowpass', 'highpass', 'bandpass', 'notch', 'allpass']
        },
        frequency: {
            type: 'number',
            default: 1000,
            min: 20,
            max: 20000,
            step: 1,
            unit: 'Hz'
        },
        Q: {
            type: 'number',
            default: 1,
            min: 0.001,
            max: 100,
            step: 0.1
        }
    },
    inputs: [
        {
            id: 'in_signal',
            name: 'Audio In',
            kind: PortKinds.AUDIO_SIGNAL
        },
        {
            id: 'in_freq',
            name: 'Frequency',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_q',
            name: 'Q',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_signal',
            name: 'Audio Out',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    ui: {
        width: 160,
        color: '#ff8e53'
    }
};

const VCA = {
    type: 'VCA',
    category: 'Audio',
    displayName: 'VCA',
    description: 'Voltage-controlled amplifier',
    params: {
        gain: {
            type: 'number',
            default: 0.5,
            min: 0,
            max: 2,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_signal',
            name: 'Audio In',
            kind: PortKinds.AUDIO_SIGNAL
        },
        {
            id: 'in_gain',
            name: 'Gain',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_signal',
            name: 'Audio Out',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    ui: {
        width: 140,
        color: '#ff8e53'
    }
};

const Pan = {
    type: 'Pan',
    category: 'Audio',
    displayName: 'Pan',
    description: 'Stereo panner',
    params: {
        pan: {
            type: 'number',
            default: 0,
            min: -1,
            max: 1,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_signal',
            name: 'Audio In',
            kind: PortKinds.AUDIO_SIGNAL
        },
        {
            id: 'in_pan',
            name: 'Pan',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_signal',
            name: 'Audio Out',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    ui: {
        width: 140,
        color: '#ff8e53'
    }
};

const LimiterGovernor = {
    type: 'LimiterGovernor',
    category: 'Audio',
    displayName: 'Limiter/Governor',
    description: 'Master limiter and safety governor (auto-enforced)',
    params: {
        threshold: {
            type: 'number',
            default: -3,
            min: -24,
            max: 0,
            step: 0.1,
            unit: 'dB'
        },
        release: {
            type: 'number',
            default: 100,
            min: 10,
            max: 1000,
            step: 10,
            unit: 'ms'
        }
    },
    inputs: [
        {
            id: 'in_signal',
            name: 'Audio In',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    outputs: [
        {
            id: 'out_signal',
            name: 'Audio Out',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    ui: {
        width: 160,
        color: '#ff6b6b'
    }
};

const Analyser = {
    type: 'Analyser',
    category: 'Audio',
    displayName: 'Analyser',
    description: 'Audio analysis (waveform/FFT)',
    params: {
        fftSize: {
            type: 'enum',
            default: '2048',
            options: ['512', '1024', '2048', '4096', '8192']
        },
        smoothing: {
            type: 'number',
            default: 0.8,
            min: 0,
            max: 0.99,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_signal',
            name: 'Audio In',
            kind: PortKinds.AUDIO_SIGNAL
        }
    ],
    outputs: [
        {
            id: 'out_analyser',
            name: 'Analysis',
            kind: PortKinds.AUDIO_ANALYSER
        }
    ],
    ui: {
        width: 160,
        color: '#b794f6'
    }
};

// ============================================================================
// VISUAL NODES
// ============================================================================

const ExpressionViz = {
    type: 'ExpressionViz',
    category: 'Visual',
    displayName: 'Expression Viz',
    description: 'Renders synesthetic expression visuals',
    params: {
        resolution: {
            type: 'enum',
            default: 'medium',
            options: ['low', 'medium', 'high']
        }
    },
    inputs: [
        {
            id: 'in_energy',
            name: 'Energy',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_brightness',
            name: 'Brightness',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_density',
            name: 'Density',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_coupling',
            name: 'Coupling',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_aperture',
            name: 'Aperture',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_coherence',
            name: 'Coherence',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_seed',
            name: 'Seed',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_texture',
            name: 'Texture',
            kind: PortKinds.GL_TEXTURE
        }
    ],
    ui: {
        width: 180,
        color: '#4a9eff'
    }
};

const WebcamTexture = {
    type: 'WebcamTexture',
    category: 'Visual',
    displayName: 'Webcam Texture',
    description: 'Converts video frame to WebGL texture',
    params: {},
    inputs: [
        {
            id: 'in_video',
            name: 'Video',
            kind: PortKinds.VIDEO_FRAME
        }
    ],
    outputs: [
        {
            id: 'out_texture',
            name: 'Texture',
            kind: PortKinds.GL_TEXTURE
        }
    ],
    ui: {
        width: 160,
        color: '#ff6b6b'
    }
};

const Composite = {
    type: 'Composite',
    category: 'Visual',
    displayName: 'Composite',
    description: 'Blends two textures together',
    params: {
        blendMode: {
            type: 'enum',
            default: 'normal',
            options: ['normal', 'add', 'multiply', 'screen', 'overlay']
        },
        opacity: {
            type: 'number',
            default: 0.5,
            min: 0,
            max: 1,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_texture_a',
            name: 'Texture A',
            kind: PortKinds.GL_TEXTURE
        },
        {
            id: 'in_texture_b',
            name: 'Texture B',
            kind: PortKinds.GL_TEXTURE
        },
        {
            id: 'in_opacity',
            name: 'Opacity',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_fbo',
            name: 'Composite',
            kind: PortKinds.GL_FBO
        }
    ],
    ui: {
        width: 160,
        color: '#6bcf7f'
    }
};

const Kaleidoscope = {
    type: 'Kaleidoscope',
    category: 'Visual',
    displayName: 'Kaleidoscope',
    description: 'Kaleidoscope effect with mirroring',
    params: {
        slices: {
            type: 'number',
            default: 6,
            min: 2,
            max: 32,
            step: 1
        },
        rotation: {
            type: 'number',
            default: 0,
            min: 0,
            max: 360,
            step: 1,
            unit: 'deg'
        },
        zoom: {
            type: 'number',
            default: 1,
            min: 0.1,
            max: 4,
            step: 0.01
        }
    },
    inputs: [
        {
            id: 'in_fbo',
            name: 'Input',
            kind: PortKinds.GL_FBO
        },
        {
            id: 'in_slices',
            name: 'Slices',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_rotation',
            name: 'Rotation',
            kind: PortKinds.CONTROL_SCALAR
        },
        {
            id: 'in_zoom',
            name: 'Zoom',
            kind: PortKinds.CONTROL_SCALAR
        }
    ],
    outputs: [
        {
            id: 'out_fbo',
            name: 'Output',
            kind: PortKinds.GL_FBO
        }
    ],
    ui: {
        width: 160,
        color: '#b794f6'
    }
};

const WaveformViz = {
    type: 'WaveformViz',
    category: 'Visual',
    displayName: 'Waveform Viz',
    description: 'Renders audio waveform',
    params: {
        lineWidth: {
            type: 'number',
            default: 2,
            min: 1,
            max: 10,
            step: 0.5,
            unit: 'px'
        },
        gain: {
            type: 'number',
            default: 1,
            min: 0.1,
            max: 5,
            step: 0.1
        }
    },
    inputs: [
        {
            id: 'in_analyser',
            name: 'Analysis',
            kind: PortKinds.AUDIO_ANALYSER
        }
    ],
    outputs: [
        {
            id: 'out_draw',
            name: 'Visual',
            kind: PortKinds.VIZ_DRAW
        }
    ],
    ui: {
        width: 160,
        color: '#6bcf7f'
    }
};

const OutputCanvas = {
    type: 'OutputCanvas',
    category: 'Visual',
    displayName: 'Output Canvas',
    description: 'Terminal sink - renders to a dock panel',
    params: {
        panelId: {
            type: 'string',
            default: ''
        }
    },
    inputs: [
        {
            id: 'in_sink',
            name: 'Input',
            kind: PortKinds.OUTPUT_CANVAS
        }
    ],
    outputs: [],
    ui: {
        width: 160,
        color: '#ffd93d'
    }
};

// ============================================================================
// NODE REGISTRY
// ============================================================================

export const NODE_REGISTRY = {
    // Inputs
    WebcamIn,
    Clock,
    Constant,
    LFO,
    Math: MathNode,
    Slew,
    
    // Audio
    Oscillator,
    Filter,
    VCA,
    Pan,
    LimiterGovernor,
    Analyser,
    
    // Visual
    ExpressionViz,
    WebcamTexture,
    Composite,
    Kaleidoscope,
    WaveformViz,
    OutputCanvas
};

export const NODE_CATEGORIES = {
    'Input': ['WebcamIn', 'Clock', 'Constant', 'LFO', 'Math', 'Slew'],
    'Audio': ['Oscillator', 'Filter', 'VCA', 'Pan', 'LimiterGovernor', 'Analyser'],
    'Visual': ['ExpressionViz', 'WebcamTexture', 'Composite', 'Kaleidoscope', 'WaveformViz', 'OutputCanvas']
};

/**
 * Get node definition by type
 * @param {string} type
 * @returns {NodeDefinition|null}
 */
export function getNodeDefinition(type) {
    return NODE_REGISTRY[type] || null;
}

/**
 * Create a new node instance from definition
 * @param {string} type
 * @param {number} x - UI position
 * @param {number} y
 * @returns {PatchNode|null}
 */
export function createNodeInstance(type, x = 0, y = 0) {
    const def = getNodeDefinition(type);
    if (!def) return null;
    
    // Generate unique ID
    const id = `node_${Date.now()}_${globalThis.Math.random().toString(36).substr(2, 9)}`;
    
    // Initialize params with defaults
    const params = {};
    for (const [key, paramDef] of Object.entries(def.params)) {
        params[key] = paramDef.default;
    }
    
    return {
        id,
        type,
        params,
        ui: {
            x,
            y,
            w: def.ui?.width || 160,
            h: def.ui?.height || 100,
            collapsed: false
        },
        ports: {
            inputs: [...def.inputs],
            outputs: [...def.outputs]
        }
    };
}
