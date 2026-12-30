<p align="center"><img src="docs/assets/banner.svg" alt="Layali Vision" width="100%"></p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0--rc.1-b48cff" alt="version 1.0.0-rc.1">
  <img src="https://img.shields.io/badge/license-Apache--2.0-58e6d9" alt="Apache-2.0">
  <img src="https://img.shields.io/badge/node-%3E%3D24-3fce6a" alt="Node 24+">
  <img src="https://img.shields.io/badge/protocol-MCP-ffc83d" alt="MCP">
</p>

<p align="center"><b>English</b> · <a href="README.ar.md">العربية</a></p>

> **Release candidate.** Not yet verified on all platforms. Read [SECURITY.md](SECURITY.md) first.

## Why
AI agents need real tools, and you need to stay in charge. Layali Vision offers a small local toolbox where inputs are checked, file reads stay inside folders you choose, and sensitive actions wait for your approval.

## See it
<p align="center"><img src="docs/assets/maze.svg" alt="Maze made by map.maze with its solution path" width="90%"></p>
<p align="center"><sub>Top-down drawing of real <code>map.maze</code> output (14×8, seed 42). Green: start. Gold: finish. Not a Roblox Studio screenshot.</sub></p>

## Quick start
```bash
npm ci && npm test
export LAYALI_WORKSPACES=/absolute/path/to/project
node dist/cli/main.js list
node dist/cli/main.js invoke map.maze '{"width":10,"height":10,"seed":1}'
```
Turn a map into a Roblox build script: [docs/roblox.md](docs/roblox.md) (Arabic).

## Connect an MCP client
```json
{"mcpServers":{"layali":{"command":"node","args":["/srv/layali/dist/mcp/server.js"],
  "env":{"LAYALI_WORKSPACES":"/srv/project","LAYALI_DATA":"/srv/layali-data"}}}}
```

Keep LAYALI_DATA outside every workspace.

## Tools
| Tool | What it does |
|---|---|
| sample.text_stats | Text file statistics |
| code.search | Find text in a file |
| quality.check_json | Validate a JSON file |
| sound.tone | WAV tone |
| texture.checker | PNG checker texture |
| map.maze | 3D maze (OBJ + JSON) |
| roblox.from_map | Map JSON to Roblox Luau (docs/roblox.md) |
| vision.screenshot | Screenshot, needs approval (docs/vision.md) |

Approve from your own terminal: `node dist/cli/main.js pending`, then `approve <id>` or `deny <id>`.

## How it works
<p align="center"><img src="docs/assets/architecture.svg" alt="Architecture" width="90%"></p>

## Roadmap
- [x] MCP server, CLI, jobs, approvals, audit log
- [x] Maze maps and Roblox export
- [ ] Verified container isolation
- [ ] File editing and running project tests
- [ ] Free-form 3D models

## Limits
See [SECURITY.md](SECURITY.md). Artifacts are never cleaned up. One server per data directory.

## License
[Apache-2.0](LICENSE)
