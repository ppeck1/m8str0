# Current State

Project: M8str0

Status: Metadata scaffolded for Dev Launchpad on 2026-06-27. Runtime validation is pending until tests, build, launch, and health checks are run from the project manifest.

Runtime path: current

## What This Project Is

Vite development server for M8str0. Root contains current, dist, release, and archive material; runtime path targets current.

## Launchpad Surface

- Start: `& 'C:\Program Files\nodejs\npm.cmd' run dev`
- Build: `& 'C:\Program Files\nodejs\npm.cmd' run build`
- Ports: 5173
- Health checks: http://localhost:5173

## Existing References

- `README.md`
- `current\package.json`

## Maintenance Rule

This file is project-owned source-of-truth metadata. Dev Launchpad may read it and open it, but should not rewrite it.
