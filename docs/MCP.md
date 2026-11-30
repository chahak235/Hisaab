# MCP (Model Context Protocol)

## Status: planned, not built in Round 2
An MCP server would let union / NGO staff ask an AI assistant (Claude, etc.) about workers who shared their records with them, e.g. "Which of my workers are within 10 days of 90?" or "Show conflicting days for Ramesh".

## Planned tools
| Tool | Input | Output | Who |
|---|---|---|---|
| `get_shared_record` | share token | the certifier view JSON | certifier |
| `list_near_90` | union id, threshold | workers close to 90 days (only those who shared) | union staff |
| `verify_chain` | share token | chain status | anyone with the token |
| `explain_day` | share token, date | trust level and why | certifier |

## Rules for the MCP server
- Read-only. No tool can create, edit or delete entries.
- Only records a worker has explicitly shared (valid, unexpired token). No browsing all workers.
- Same role checks as the HTTP API (see AUTH.md); tokens never logged.
- No raw transcripts or exact locations, same as the certifier view.

## How it would plug in
A small stdio server (`mcp/server.js`) calling the existing `/api/certify/*` endpoints, so no new data access paths are created.
