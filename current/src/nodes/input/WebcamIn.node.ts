import type { NodeDefinition } from '../../types/nodes';

export const WebcamInNode: NodeDefinition = {
  type: 'WebcamIn',
  category: 'input',
  displayName: 'Webcam Input',
  description: 'Captures video from webcam (Phase 3)',
  params: {
    deviceId: { type: 'string', default: 'default' },
    width:  { type: 'number', default: 640,  min: 320, max: 1920 },
    height: { type: 'number', default: 480,  min: 240, max: 1080 },
    facingMode: {
      type: 'enum',
      default: 'user',
      options: ['user', 'environment'],
    },
  },
  inputs: [],
  outputs: [
    { id: 'out_video', name: 'Video', kind: 'video.frame' },
  ],
  ui: { width: 180, color: '#ff6b6b' },
};
