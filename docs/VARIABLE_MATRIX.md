# Variable Matrix

Project: M8str0

| Variable | Value | Notes |
| --- | --- | --- |
| project_root | $(System.Collections.Hashtable.Root) | Folder containing .project/launchpad.json. |
| runtime_path | $(if (current) { current } else { "." }) | Path used as the command working directory. |
| group | $(System.Collections.Hashtable.Group) | Dev Launchpad grouping label. |
| type | $(System.Collections.Hashtable.Type) | Launch/status classification hint. |
| tags | $(System.Collections.Hashtable.Tags -join ", ") | Search/filter hints. |
| ports | $ports | Local ports declared for status checks. |
| health_urls | $health | URLs Dev Launchpad may probe. |
| urls | $urls | URLs Dev Launchpad may open. |
| start_command | $(System.Collections.Hashtable.Start) | Launch command. |
| test_command | $(System.Collections.Hashtable.Test) | Validation command, when present. |
| build_command | $(System.Collections.Hashtable.Build) | Build command, when present. |

## Maintenance Rule

Keep this matrix aligned with .project/launchpad.json whenever commands, ports, paths, or docs change.
