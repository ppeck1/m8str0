# outdated/

This directory contains artefacts from earlier iterations of M8str0 that pre-date the current
React/TypeScript/Vite rewrite. They are preserved for reference only and are **not** part of the
live codebase.

## Contents

| Path | What it is |
|------|-----------|
| `m8str0-original/` | The original `npm create vite@latest m8str0` scaffold — a prior monolithic version of the instrument. `node_modules/` is still present (could not be fully removed on Windows due to locked native binaries; safe to delete manually). |
| `m8s7r0/` | Early JSON patch files (`m2p1v1.json`, `m8s7r0.json`) from the pre-graph prototype. |
| `*.html` | Full-context HTML conversation exports used to hand off context between Claude sessions during development. Not application code. |
| `*.zip` | Archived source snapshots from early development milestones. |
| `INSTRUMENT_README.md` | Draft README from the pre-graph prototype phase. |
| `PROJECT_SUMMARY.md` | Narrative project summary written mid-development. |
| `m8s7r0_Specs_v.2.0.md` | Original instrument specification document (v2.0). |
| `node-registry*` | Early hand-written node registry drafts (plain text / JS). Replaced by typed `src/nodes/registry.ts`. |

## Usage

Nothing in this folder needs to be run or built. The operational codebase lives in `../current/`.

```
cd ../current
npm install
npm run dev
```
