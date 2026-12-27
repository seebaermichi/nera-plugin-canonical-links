# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.4.0] - 2026-12-27

### Added

-   `short_index_urls: true` in `config/app.yaml` names every index page by its folder URL: `https://example.com/` instead of `https://example.com/index.html`, `/de/` instead of `/de/index.html`, in the canonical link and in the `hreflang` alternates. Without the key, or with any value but `true`, the links stay as they are. A site that also uses `@nera-static/plugin-sitemap` needs its 1.3.0 or later with the key: an older sitemap loses the alternates of index pages.

### Changed

-   Requires `@nera-static/plugin-utils` `^1.18.0` (was `^1.10.0`).

## [2.3.0] - 2026-12-01

### Added

-   `config/canonical-links.yaml` is read from the folder `folders.config` in `config/app.yaml` names, `config/` by default. The plugin used to read `config/` only.
-   Config checks: a value of the wrong type (`page_identifier: 3`, `app_origin: 42`, `available_languages: { en: true }`) and an unknown key each print a warning naming `config/canonical-links.yaml`, and the default is used. A single string in `available_languages` counts as a one-item list.

### Changed

-   A page without `lang` in its frontmatter now counts as the site's language (`lang` in `config/app.yaml`), so it gets alternate links and is the target of its translations' alternates. Before, such a page silently got no alternates and was never linked. A site without `lang` behaves as before.
-   The origin comes from the shared rule of `@nera-static/plugin-utils` (`resolveOrigin`), which `@nera-static/plugin-sitemap`, `@nera-static/plugin-feed` and `@nera-static/validate` use too: `origin` in `config/app.yaml`, else `app_origin`, without surrounding whitespace and trailing slashes.
-   Warnings go through the shared Nera logger; the no-origin warning is one line instead of two.
-   The shipped `config/canonical-links.yaml` lists every key with its default (`app_origin:` empty, `available_languages: []`), so a copied file behaves exactly like no file.
-   Requires Node.js 22.12.0 or later, the floor of `@nera-static/core`, and `@nera-static/plugin-utils` `^1.10.0` (was `^1.2.0`).
-   README rewritten to the outline every Nera plugin README follows: the content and rendering details are folded into the sections "Translations", "URLs and encoding", "Plugin order" and "Generated Output", and the config keys, warnings and compatibility are listed in full.
-   Internal: `index.js` holds only the hook, the logic lives in `src/`, the tests use `@nera-static/test-utils`, and `npm run lint` runs `nera-stan`. `npm test` now runs the suite once; `npm run test:watch` watches.

### Fixed

-   Canonical and alternate URLs are percent-encoded. A page `über uns.md` got `https://example.com/über uns.html`, an invalid URL that also differed from the `<loc>` `@nera-static/plugin-sitemap` writes for the same page; it now gets `https://example.com/%C3%BCber%20uns.html`, the same string. Escapes that are already valid (`%20`) are kept, so nothing is encoded twice.
-   Whitespace around `origin` in `config/app.yaml` (`origin: " https://example.com "`) no longer ends up in every canonical URL.
-   A translation without `layout`, which Nera never renders, is no longer an alternate target, so no page links a URL that does not exist.
-   A `lang` with surrounding whitespace (`lang: "de "`) now matches its code in `available_languages`.

## [2.2.4] - 2026-11-19

### Fixed

-   The shipped `config/canonical-links.yaml` no longer sets a sample `app_origin: https://example.com` or `available_languages: [en, es, fr]`. `nera add canonical-links` copies that file into a site that has none, so every canonical link pointed at example.com and every page got hreflang alternates for languages the site may not have. Both are now commented-out examples; the active key (`page_identifier: slug`) is the default. A site that got the file that way should delete those two keys, or set them to its own values.

## [2.2.3] - 2026-10-11

### Fixed

-   canonical and alternate URLs now include the site's `base_path`. They were
    built as `origin + meta.href`, so a site served from a subdirectory
    (`base_path: /docs/`) declared `https://example.com/page.html` canonical
    instead of the deployed `https://example.com/docs/page.html` — a URL that
    does not exist — and disagreed with `@nera-static/plugin-sitemap`. The
    href is now `origin + app.basePath + meta.href`. This changes the
    canonical URL on `base_path` sites only, to the one they are actually
    served under, so it is a bugfix; a site without `base_path` gets
    byte-identical output.

## [2.2.2] - 2026-10-08

### Fixed

-   README: the paths now describe the site layout `nera new` scaffolds —
    templates publish to `theme/views/vendor/plugin-canonical-links/` and the
    relative include assumes a layout in `theme/views/layouts/` — with a note
    for older sites that render from a root `views/` folder.

## [2.2.1] - 2026-07-22

### Fixed

-   pages that do not set the `page_identifier` (`slug` by default) are no
    longer cross-linked to each other as translations. The lookup compared the
    raw values, so `undefined === undefined` matched and every page missing the
    key was declared a language variant of the first other-language page that
    was also missing it. The visible symptom was on pages **generated** by
    another plugin, which never carry frontmatter: on a trilingual site every
    `plugin-tags` overview page pointed at the same unrelated tag page in each
    other language. Such pages now get a canonical link and no alternates
-   a trailing slash on the origin no longer produces a doubled slash.
    `https://example.com/` yielded `https://example.com//page.html` — a
    duplicate URL handed to search engines as the authoritative one
-   README: the Usage snippet used `include vendor/plugin-canonical-links/index`
    with no leading slash. That is relative to the *including file*, so from a
    layout in `views/layouts/` — where Nera layouts live — it resolved to
    `views/layouts/vendor/…` and failed the build with `ENOENT`. Now documents
    the root-absolute `include /vendor/…` form, with the relative form given as
    the fallback for Nera v4.1.x–v4.2.x
-   README: two headings carried corrupted bytes (`U+FFFD`) instead of their
    emoji
-   README: stated Node.js >= 18; the package has required >= 20.0.0 since 2.2.0

### Added

-   README: a `## 📊 Generated Output` section documenting `meta.canonicalLink`
    and `meta.alternateLinks` — their shapes, and the two cases a hand-written
    template must guard for (`alternateLinks` is an empty array when no
    languages are configured; both keys are absent when no origin resolves)
-   README: frontmatter requirements stated as rules — a page without `lang`
    silently gets no alternate links, and translations must share an identical
    identifier value
-   README: a section on **pages generated by other plugins**. Plugin order is
    `start:` → alphabetical → `end:`, so this plugin runs before `plugin-tags`
    and never sees the pages it generates. Documents listing
    `plugin-canonical-links` under `end:` in `config/plugin-order.yaml`
    (Nera v4.2.0+), verified against a real trilingual build
-   README: a `## 🤝 Contributing` section linking to the Nera contributing guide
-   README: the Compatibility block now states the `@nera-static/plugin-utils`
    range and justifies the Nera floor by naming the feature each version adds

### Changed

-   README: notes that the config file is optional when `origin` is set in
    `config/app.yaml`, and that the packaged config is documentation only
-   README: Development shows `npx vitest run`; `npm test` is watch mode

## [2.2.0] - 2026-07-21

### Changed

-   raised minimum Node from 18 to 20; Node 18 reached end-of-life on
    2025-04-30 and the dev toolchain requires Node 20+

## [2.1.0] - 2026-07-19

### Fixed

-   no longer emits `<link rel="canonical" href="undefined/...">` on every page
    when no origin is configured. That markup was worse than none — it told
    search engines the authoritative URL was a broken string, and nothing was
    printed to warn about it. The plugin now warns once and leaves pages
    untouched

### Added

-   `publish-template` command (`npx nera-canonical-links`), so the shipped
    templates can be copied into `views/vendor/` like every other plugin.
    Previously there was no publish path at all and the README worked around it
    by including straight out of `node_modules/`
-   `--force` to re-publish over existing templates, discarding local edits

### Changed

-   `@nera-static/plugin-utils` range widened to `^1.2.0`, which is what makes
    `partials/` publish alongside `index.pug`
-   config is resolved per call rather than at module load
-   README: `app_origin` was documented as overriding `app.origin`. It is the
    other way round — `app.origin` wins. The docs now match the code
-   README: documents that omitting `available_languages` silently disables
    alternate links

### Removed

-   dead `if (!config)` guard — `getConfig` returns `{}`, so it never fired

## [2.0.1] - 2025-07-19

### Added

-   Complete CHANGELOG.md with full version history
-   Enhanced package.json keywords for better discoverability
-   Compatibility section in README.md

### Changed

-   Improved documentation with Nera v4.1.0+ compatibility notes
-   Enhanced keywords for NPM search optimization
-   Better structured development and deployment information

### Fixed

-   Documentation consistency and clarity improvements

## [2.0.0] - 2025-07-19

### Added

-   Support for Nera's enhanced plugin architecture
-   Improved error handling and logging compatibility
-   Full compatibility with Nera's parallel plugin loading

### Changed

-   **BREAKING**: updated for compatibility with Nera v4.1.0+
-   **BREAKING**: requires Node.js >= 18
-   Updated dependencies to latest versions
-   Enhanced test coverage and reliability
-   Improved documentation and development setup
-   Compatible with Nera's new plugin data merging system
-   Optimized for parallel execution performance
-   Enhanced development tooling with Husky and ESLint

## [1.0.0] - 2021-01-25

### Added

-   Canonical link generation for SEO optimization
-   Multi-language alternate link support
-   Configurable page identifier and language detection
-   Pug template integration for head section
-   Flexible origin URL configuration
-   Support for multiple available languages
-   Customizable page identifier field
-   YAML-based configuration system
