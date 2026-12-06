<div align="center">
  <img src="logo.jpg" alt="Geekist Stars" width="180" />
  <h1>Geekist Stars</h1>
  <p><strong>Your stars are just the beginning.</strong></p>
  <p>Turn the software you discover into a knowledge base you can search, explore and build upon.</p>
  <p>
    <a href="https://github.com/theGeekist/stars/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/theGeekist/stars/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="https://app.codecov.io/gh/theGeekist/stars"><img alt="Coverage" src="https://codecov.io/gh/theGeekist/stars/branch/main/graph/badge.svg" /></a>
    <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-green" /></a>
    <a href="https://bun.sh/"><img alt="Bun" src="https://img.shields.io/badge/runtime-Bun-black?logo=bun" /></a>
    <a href="https://geekist.co/lists/"><img alt="Geeky's Lists" src="https://img.shields.io/badge/see_it_in_use-Geeky's_Lists-FFDE59" /></a>
  </p>
  <p><a href="#get-started">Get started</a> · <a href="#what-you-can-do">What you can do</a> · <a href="#see-it-in-use">See it in use</a> · <a href="docs/reference.md">Technical reference</a></p>
</div>

## The problem with a star

You find an interesting library, give it a star and carry on. Six months later, you remember that something solved precisely the problem you have now. You just cannot remember its name.

GitHub Stars are a useful record of your curiosity. But the more you discover, the harder it becomes to find your way back. And the collection you bookmarked might contain hundreds of other useful projects you have never explored.

Geekist Stars turns that accumulated curiosity into a local, searchable software catalogue. It brings together your GitHub Stars and Lists, repository metadata, summaries, topics, scoring criteria and the resources mentioned in collection READMEs. Discoveries retain their source context, so you can investigate where an idea came from rather than relying on a model's recollection.

## What you can do

- **Rediscover forgotten tools.** Search your own catalogue by topic, language, repository name and other recorded attributes.
- **Compare software against your needs.** Generate summaries and evaluate repositories using criteria you define for each List. Inspect scores and rationales before applying changes.
- **Follow the trail.** Extract links from curated collections and preserve the originating README, commit, section and row context. Discover projects and external resources you never starred.
- **Investigate with evidence.** Select discovered targets for independent evidence retrieval. Keep source observations and previous research results separate from generated summaries.
- **Build on your research.** Use SQLite, the TypeScript library or the local HTTP API as the foundation for your own research tools, assistants and publishing integrations.

## How it works

```mermaid
flowchart TD
    A["Collect<br/>GitHub Stars · Lists · collection READMEs"]
    B["Understand<br/>Metadata · topics · summaries · signals"]
    C["Discover<br/>Resource links · source provenance"]
    D[("Your software knowledge base<br/>SQLite · search · relationships · history")]
    E["Curate<br/>Score and organise"]
    F["Research<br/>Compare and investigate"]
    G["Publish<br/>Optional editorial integration"]
    A --> B
    A --> C
    B --> D
    C --> D
    D --> E
    D --> F
    D --> G
    classDef core fill:#29243d,stroke:#d4b46a,color:#fff
    class D core
```

Stars keeps your direct curation, collection mentions, generated interpretations and retrieved evidence distinct. A link found in an Awesome List does not silently become a star or a member of your own GitHub List.

The catalogue is stored locally. Model-backed steps use Ollama by default, with injectable alternatives. GitHub synchronisation and source retrieval still make network requests; privacy depends on your configured model and consumers.

## See it in use

<table>
  <tr>
    <td align="center"><strong>2,712</strong><br/>Repositories</td>
    <td align="center"><strong>5,070</strong><br/>Discovered resource targets</td>
  </tr>
  <tr>
    <td align="center"><strong>19,737</strong><br/>Topic relationships</td>
    <td align="center"><strong>5,352</strong><br/>Discovery source relationships</td>
  </tr>
</table>

<sub>Snapshot of Geekist's own Stars catalogue on 1 December 2026. These are recorded entities and relationships, not counts of independently verified research or fully enriched repositories.</sub>

### [Geeky's Lists](https://geekist.co/lists/)

Stars powers the software catalogue behind Geeky's Lists, where repository research becomes browsable collections and editorial write-ups.

Explore [SaaS Tools for Builders](https://geekist.co/lists/saas-tools-for-builders/), [AI & Machine Learning](https://geekist.co/lists/ai-machine-learning/) and [Productivity & Utilities](https://geekist.co/lists/productivity-utilities/).

The companion WordPress integration, GK WP Stars, provides the editorial workspace: list pages, repository write-ups, topic filtering, dynamic badges and curated overrides. It is a separate development-stage tool built for Geekist's trusted local authoring environment. WordPress is not required to use Stars, and writing to the catalogue does not publish an article.

## Get started

Stars is open-source, but the package is currently marked private for npm publishing. Use a source checkout. You need [Bun](https://bun.sh/) (the manifest declares 1.1+), a GitHub token for synchronisation and Ollama for the default model-backed stages.

```sh
git clone https://github.com/theGeekist/stars.git
cd stars
bun install
bun run build
bun start help
```

Set `GITHUB_TOKEN` in your shell or a local, uncommitted `.env` file. Use a dedicated `DB_FILE` and `EXPORTS_DIR` for initial experiments.

For a fresh catalogue, export Lists, ingest that List snapshot before computing unlisted Stars (which relies on local membership), then ingest the complete export:

```sh
bun start lists
bun start ingest
bun start unlisted
bun start ingest
```

Inspect each command's result before continuing. On an existing catalogue, use a fresh export directory and validate the complete snapshot before reconciliation; a complete import can remove absent records. The standalone `stars` export uses a different index format and must use a separate directory.

Start the local interface:

```sh
bun run dev
```

The default port is 8788. For example, search the stored catalogue:

```sh
curl 'http://localhost:8788/research/repositories?q=workflow&limit=5'
```

See the [pipeline guide](docs/pipeline.md) for the full workflow and [technical reference](docs/reference.md) for configuration, commands, HTTP endpoints and library APIs.

### Enrich and curate

Run `bun start setup` to generate prompt configuration from your Lists. Review the generated criteria and configure your Ollama model before starting summaries or scoring.

```sh
bun start summarise --all --limit 20
bun start score --all --limit 20 --dry
```

**Scoring without `--dry` can change your GitHub List memberships.** Preview first. A dry run can still fetch and cache source material locally.

### Discover beyond your stars

The discovery command walks the READMEs in a complete curation export and records resource mentions with their source context. Independent evidence fetching is a separate step and currently requires a compatible external safe-fetch program.

See the [collection discovery guide](src/features/discovery/README.md) for commands, provenance and retry behaviour. Discovery is not automatically run by the sequential runner.

## For builders

Stars is a Bun/TypeScript toolset with a SQLite catalogue, public library APIs, a local HTTP interface and independently runnable stages. Its research endpoints expose stored repository profiles, search, topic relationships, discovery observations and retained research.

- [Pipeline and architecture](docs/pipeline.md)
- [Technical reference](docs/reference.md)
- [Command usage](USAGE.md)
- [Public API entry point](src/index.ts)
- [Research API](src/api/research.ts)

The local server includes mutation endpoints. Run it within a trusted environment rather than exposing it directly to the public internet. The current research interface is not a claim that every catalogue item has been researched; coverage grows as stages run.

## Development

See [AGENTS.md](AGENTS.md) for required checks and [CHANGELOG.md](CHANGELOG.md) for historical changes. Contributions, reproducible bugs and ideas are welcome via [GitHub Issues](https://github.com/theGeekist/stars/issues).

MIT licence. See [LICENSE](LICENSE).

<p align="center">
  <strong>Discover something worth keeping.</strong><br/>
  Made by <a href="https://geekist.co/">Geekist</a> · <a href="https://geekist.co/lists/">Explore Geeky's Lists</a>
</p>
