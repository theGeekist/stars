# Geekist Stars usage guide

[Project overview](README.md) · [Pipeline guide](docs/pipeline.md) · [Technical reference](docs/reference.md)

## Start with a local catalogue

Install from source (the package is not currently published from this checkout):

```sh
git clone https://github.com/theGeekist/stars.git
cd stars
bun install
bun run build
bun start help
```

Configure `GITHUB_TOKEN`, `DB_FILE` and `EXPORTS_DIR` locally. On a fresh database, import the Lists before computing unlisted Stars, which relies on the local list membership:

```sh
bun start lists
bun start ingest
bun start unlisted
bun start ingest
```

Check every command's results. For existing data, validate a fresh complete export before reconciliation; absent records can be removed. Keep paginated `stars` exports in a separate directory because their `index.json` has a different shape.

## Search and explore

```sh
bun run dev
```

The local server defaults to port 8788. Query your stored catalogue:

```sh
curl 'http://localhost:8788/research/repositories?q=workflow&limit=5'
curl 'http://localhost:8788/research/topics?topic=automation'
```

The local server has mutation endpoints. Keep it inside a trusted environment.

## Summarise and score

Configure Ollama and generate editable prompt configuration with `bun start setup`. Review the criteria for each List before scoring.

```sh
bun start summarise --all --limit 20
bun start score --all --limit 20 --dry
```

To inspect one stored repository:

```sh
bun start summarise --one owner/repo --dry
bun start score --one owner/repo --dry
```

The repository must exist in the catalogue, and scoring needs a saved summary. Replace `owner/repo` with the actual identifier.

Without `--dry`, scoring can persist scores and modify GitHub List memberships. Dry runs can still fetch and cache README content. The `--curation-threshold` flag is available; consult [scoring policy](src/features/scoring/README.md) before changing it. The current CLI does not forward its parsed `--resume` and `--fresh` options to batch ranking.

## Go beyond direct curation

[Collection discovery](src/features/discovery/README.md) extracts resource mentions from a complete curation export and retains the source context. Independent evidence retrieval uses a separate compatible safe-fetch program. Neither operation is part of the existing sequential runner.

## Work without a model

Export, ingestion, stored-data search, topic enrichment and collection discovery do not require model generation. GitHub synchronisation and independent source retrieval still require network access.

Use SQL or the local API to inspect recorded data. For example, with SQLite:

```sql
SELECT name_with_owner, activeness
FROM repo
ORDER BY activeness DESC
LIMIT 10;
```

Activeness, freshness and popularity are heuristic signals, not verified quality assessments.

## Command reference and automation

See [the technical reference](docs/reference.md) for supported CLI commands, configuration, HTTP routes and library APIs. See the [pipeline guide](docs/pipeline.md) before running the sequential orchestrator; inspect its developer-specific path, failure reporting and scoring side effects before scheduling it. Do not schedule a scoring stage expecting a dry run unless you have explicitly configured it to preview changes.
