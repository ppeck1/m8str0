// ============================================================================
// THEMECONTROL.TSX — Live CSS var editor, persisted in patch.theme
// ============================================================================

import { useState } from 'react';
import { usePatchStore, DEFAULT_THEME } from '../../store/patch.store';
import type { ThemeVars } from '../../types/patch';
import { applyTheme } from '../../utils/colorUtils';

const EDITABLE_VARS: { key: keyof ThemeVars; label: string }[] = [
  { key: '--bg',           label: 'Background'   },
  { key: '--surface',      label: 'Surface'      },
  { key: '--accent-1',     label: 'Accent 1'     },
  { key: '--accent-2',     label: 'Accent 2'     },
  { key: '--node-audio',   label: 'Audio Nodes'  },
  { key: '--node-control', label: 'Control Nodes'},
  { key: '--node-visual',  label: 'Visual Nodes' },
  { key: '--node-input',   label: 'Input Nodes'  },
];

export function ThemeControl() {
  const [open, setOpen] = useState(false);
  const theme      = usePatchStore((s) => s.patch.theme);
  const setThemeVar = usePatchStore((s) => s.setThemeVar);

  const handleChange = (key: keyof ThemeVars, value: string) => {
    setThemeVar(key, value);
    // Apply immediately to CSS
    document.documentElement.style.setProperty(key, value);
    applyTheme({ [key]: value });
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          background:   open ? 'var(--accent-1)' : 'none',
          border:       '1px solid var(--border)',
          borderRadius: 4,
          color:        open ? '#fff' : 'var(--text-dim)',
          padding:      '2px 10px',
          fontSize:     11,
          cursor:       'pointer',
        }}
      >
        🎨 Theme
      </button>

      {open && (
        <div
          style={{
            position:     'absolute',
            top:          '100%',
            right:        0,
            marginTop:    4,
            background:   'var(--surface)',
            border:       '1px solid var(--border)',
            borderRadius: 6,
            padding:      12,
            zIndex:       1000,
            boxShadow:    '0 8px 32px rgba(0,0,0,0.5)',
            width:        220,
            display:      'flex',
            flexDirection: 'column',
            gap:          8,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
            Theme Colors
          </div>

          {EDITABLE_VARS.map(({ key, label }) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
              <label style={{ fontSize: 11, color: 'var(--text)', flex: 1 }}>{label}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="color"
                  value={theme[key] ?? '#ffffff'}
                  onChange={(e) => handleChange(key, e.target.value)}
                  style={{
                    width:        28,
                    height:       22,
                    border:       '1px solid var(--border)',
                    borderRadius: 3,
                    padding:      1,
                    cursor:       'pointer',
                    background:   'var(--surface-2)',
                  }}
                />
                <span style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--text-dim)', width: 58 }}>
                  {theme[key]}
                </span>
              </div>
            </div>
          ))}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', gap: 6 }}>
            <button
              onClick={() => {
                for (const [k, v] of Object.entries(DEFAULT_THEME)) {
                  handleChange(k as keyof ThemeVars, v as string);
                }
              }}
              style={{ flex: 1, background: 'none', border: '1px solid var(--border)', borderRadius: 3, color: 'var(--text-dim)', fontSize: 11, padding: '3px 0', cursor: 'pointer' }}
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
