# Geekist Stars MCP

Stars is available directly at `https://stars.geekist.co/mcp` and through the combined endpoint at `https://hub.geekist.co/mcp`. Both use the shared Cloudflare Access owner OAuth flow. Add the plain HTTPS URL as an OAuth MCP connection; no Stars-specific token is needed.

The direct endpoint uses native names such as `stars_overview`. The combined endpoint prefixes them with `stars_research__`; the examples below use those qualified names. Tools have typed inputs and descriptions that state their data source and effects.

## Research and catalogue reads

- `stars_research__stars_overview` reports catalogue and research coverage, saved score
  freshness, and discovery availability.
- `stars_research__stars_search_repositories` searches the saved catalogue by text,
  list, topic, language, stars, score, metadata and coverage.
- `stars_research__stars_repository_profile` returns saved metadata, summaries, topics,
  list membership, score history, provenance and discovery references. README
  and evidence bodies are opt-in and bounded.
- `stars_research__stars_explore_topics` lists saved topics or resolves aliases,
  related topics and associated repositories.
- `stars_research__stars_search_discoveries` retrieves saved discovery targets, source
  references and previous research. Evidence bodies are opt-in.

These tools read stored Stars data; they do not refresh GitHub or fill missing
research. Empty or incomplete results report the observed coverage rather than
inventing evidence.

## GitHub fetches and ingestion

- `stars_research__stars_fetch_lists` reads the configured GitHub account's current
  Lists and metadata.
- `stars_research__stars_create_list` creates a new GitHub List for the configured
  account. It defaults to private and does not add the list to the local
  catalogue; ingest later to make it available to WordPress binding.
- `stars_research__stars_fetch_list_repositories` reads repositories from one exact
  GitHub List.
- `stars_research__stars_fetch_starred_repositories` reads the account's starred
  repositories.
- `stars_research__stars_get_unlisted_repositories` lists unlisted repositories already
  present in the local catalogue.
- `stars_research__stars_ingest_all` imports the existing local export
  directory without fetching GitHub.
- `stars_research__stars_ingest_list_repositories` and
  `stars_research__stars_ingest_unlisted_repositories` fetch from GitHub and write
  repository data and memberships to the local SQLite catalogue. Ingestion
  does not delete stale catalogue rows.

Fetch tools only read GitHub. Ingestion tools write local catalogue data. The
host's authenticated `gh` identity is used internally; credentials are not
tool arguments or results.

## Summaries, scores and topics

- `stars_research__stars_summarise_repositories` and
  `stars_research__stars_summarise_repository` use the host's configured model. Both
  default to `dry_run=true`; set it to false to save generated summaries.
- `stars_research__stars_score_repositories` and
  `stars_research__stars_score_repository` default to `dry_run=true`. Applying scores
  saves score history and can update GitHub List membership under the configured
  curation policy.
- `stars_research__stars_enrich_topics` reads repository topics and writes refreshed
  topic metadata, aliases and relationships to the local catalogue.

Model and GitHub credentials stay on the host. Mutating long-running operations
queue on the existing Stars run lock for up to 24 hours. If the SaaS candidate
pipeline or another Stars job owns it, the MCP job stays queued and starts when
that operation releases the lock; it does not fail immediately or overlap.

## Setup operations and job control

- `stars_research__stars_get_prompts` reads fixed Stars prompt configuration;
  `stars_research__stars_get_prompt_state` checks whether it matches its template; and
  `stars_research__stars_update_prompts` regenerates those fixed local prompt files.
- `stars_research__stars_get_model_config` reads the saved model name and endpoint,
  without returning API keys. `stars_research__stars_set_model_config` replaces the
  saved config. Subsequent MCP summary, ranking and connectivity operations use
  saved fields in preference to environment defaults. Omitted fields fall back
  to the environment. Scheduled services keep their existing configuration. An
  endpoint must be HTTP(S), without embedded credentials, and must match the
  operator-configured endpoint when an environment API key exists.
- `stars_research__stars_test_model_connectivity` probes the configured model service.
- `stars_research__stars_operation_status` lists all active jobs and recent
  completed jobs, or retrieves a job by its returned id.
  `stars_research__stars_cancel_operation` requests termination; the job remains
  active until the worker exits. This is not a rollback; changes already
  committed locally or applied to GitHub remain. Failed jobs do not prevent
  other workers or scheduled services from acquiring the lock.

Long-running operations return a job id promptly. Poll status to retrieve the
final bounded result. Repository/list fetch results include at most 25 items
per operation response and report truncation when applicable. Tool input sizes
and batch counts are constrained by the schemas.

## Host path and checks

The research API and operation dispatcher bind only to `127.0.0.1:8788`. The
research queries use the existing SQLite research handlers; action requests
accept a finite operation allowlist and validated JSON fields. They cannot
select a database path, run SQL or shell commands, access arbitrary files, or
provide GitHub/model credentials. The existing Fedora MCP SDK adapter calls
these fixed routes. The shared Rust Gateway bridges stdio to Streamable HTTP;
the combined Gateway forwards it under the `stars_research__` prefix. The raw API remains loopback-only; both public MCP routes require Access authentication.

Public MCP traffic continues through the existing Cloudflare Access owner
OAuth, Worker and Tunnel route. A public unauthenticated MCP request must
receive an HTTP 401 Bearer challenge. Use the existing endpoint in ChatGPT and
refresh its tool catalogue after an update.

Operational checks:

```sh
systemctl --user status geekist-stars-research-api.service stars-research-mcp-gateway.service mcp-geekist-gateway.service
curl --fail http://127.0.0.1:8788/health
curl -i https://hub.geekist.co/mcp
```

The first operation smoke test should inspect active jobs and use a fetch or
dry-run scoring/summary tool. Start ingestion or an apply-mode model operation
only when its stated effects are intended.

The stdio adapter gives local API requests 30 seconds, within the Gateway backend budget. Transport failures, HTTP errors, invalid JSON and oversized responses set the MCP error flag. Long operation work remains asynchronous; poll `stars_operation_status` with its returned operation ID.
