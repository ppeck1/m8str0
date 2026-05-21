import type { NodeDefinition } from '../../types/nodes';

const CommentNode: NodeDefinition = {
  type: 'Comment',
  category: 'meta',
  displayName: 'Comment',
  description: 'Text annotation node',
  params: {
    text: { type: 'string', default: 'Comment...' },
    fontSize: { type: 'number', default: 13, min: 10, max: 24, step: 1 },
  },
  inputs: [],
  outputs: [],
  ui: { width: 200, color: '#555566' },
};

const DockPinNode: NodeDefinition = {
  type: 'DockPin',
  category: 'meta',
  displayName: 'Dock Pin',
  description: 'Pins a visual output into the Dock Pane',
  params: {
    panelId: { type: 'string', default: '' },
    label:   { type: 'string', default: 'Output' },
  },
  inputs: [
    { id: 'in_texture', name: 'Texture', kind: 'gl.texture', optional: true },
    { id: 'in_video',   name: 'Video',   kind: 'video.frame', optional: true },
  ],
  outputs: [],
  ui: { width: 160, color: '#666677' },
};

export const metaNodes: NodeDefinition[] = [CommentNode, DockPinNode];
