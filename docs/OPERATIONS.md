# Operations

Project: M8str0

## Local Operations

- Start: `& 'C:\Program Files\nodejs\npm.cmd' run dev`
- Build: `& 'C:\Program Files\nodejs\npm.cmd' run build`
- Ports: 5173
- Health checks: http://localhost:5173

## Dev Launchpad Actions

- Open Repo opens the project runtime path.
- Open Terminal opens a terminal in the runtime path.
- Run Tests executes the manifest test command when present.
- Run Build executes the manifest build command when present.
- Launch executes the manifest start command.
- Health Check probes the manifest health URLs when present.
- Open Docs opens the canonical docs in this folder.

## Status Semantics

- CURRENT means canonical docs exist and recent validation metadata matches the current Git HEAD when Git is available.
- STALE means docs or validation evidence need attention.
- BROKEN means a manifest, required path, command result, or health check failed.
- UNKNOWN means there is not enough evidence yet.
- ARCHIVED means the project is intentionally inactive.

## Boundary

Do not use Dev Launchpad to rewrite these docs. Update them directly in the project when operational truth changes.
