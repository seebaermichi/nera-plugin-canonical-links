# @nera-static/plugin-canonical-links

[![Test](https://github.com/seebaermichi/nera-plugin-canonical-links/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-canonical-links/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-canonical-links)](https://www.npmjs.com/package/@nera-static/plugin-canonical-links)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site generator that adds a `<link rel="canonical">` to every page and `<link rel="alternate" hreflang>` links to its translations, so search engines index each page under one URL and find its other languages.

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

-   A canonical link on every page, an absolute URL on your site's origin and `base_path`
-   `hreflang` alternates for the translations of a page, matched by a shared frontmatter key (`slug` by default)
-   Percent-encoded URLs (`/über uns.html` → `/%C3%BCber%20uns.html`), the same strings as the `<loc>` of [`@nera-static/plugin-sitemap`](https://www.npmjs.com/package/@nera-static/plugin-sitemap)
-   Index pages under their folder URL (`/` instead of `/index.html`) with `short_index_urls: true` in `config/app.yaml`
-   Two small Pug partials for the page `<head>`, or the data (`meta.canonicalLink`, `meta.alternateLinks`) for your own markup
-   Works without configuration once `origin` is set in `config/app.yaml`

## 🚀 Installation

```bash
nera add canonical-links
```

`nera add` installs the package, copies `config/canonical-links.yaml` into your site when it has none, and publishes the templates (see [Template Publishing](#️-template-publishing)). By hand:

```bash
npm install @nera-static/plugin-canonical-links
```

Nera detects the plugin and applies it during `nera build`. Set your site's origin in `config/app.yaml`, because a canonical link is an absolute URL:

```yaml
origin: https://example.com
```

## 🧩 Usage

Include the published view in your layout's `<head>`:

```pug
head
    include /vendor/plugin-canonical-links/index
```

The leading slash makes the path **root-absolute**: it resolves against your views folder (`theme/views/` on a site scaffolded with `nera new`), wherever the including file sits. It needs Nera 4.3.0 or later. On 4.1.x–4.2.x use the relative form, which is relative to the **including file**, here a layout in `theme/views/layouts/`:

```pug
head
    include ../vendor/plugin-canonical-links/index
```

A bare `include vendor/plugin-canonical-links/index` (no leading slash) is **not** the same: from `theme/views/layouts/` it resolves to `theme/views/layouts/vendor/…` and fails the build. On an older site that renders from a root `views/` folder (no `theme/`), drop the `theme/` prefix from the paths in this README.

## ⚙️ Configuration

Every key is optional, and `config/canonical-links.yaml` itself is optional: with `origin` set in `config/app.yaml` you get canonical links without it. You need the file for alternate links (`available_languages`) or a different `page_identifier`. The package ships it with its defaults (`node_modules/@nera-static/plugin-canonical-links/config/canonical-links.yaml`, the file `nera add canonical-links` copies); Nera reads the copy in your site and never merges the two.

```yaml
# The meta key that matches a page to its translations (default: slug).
page_identifier: slug

# Fallback origin for canonical URLs, used only when `origin` in
# config/app.yaml is not set. Without either, no links are generated.
app_origin:
# app_origin: https://your-domain.com

# Languages to emit `<link rel="alternate" hreflang>` for (default: none).
available_languages: []
# available_languages:
#   - en
#   - es
#   - fr
```

| Key | Type | Default | Invalid value |
| --- | --- | --- | --- |
| `page_identifier` | string | `slug` | warning, default used |
| `app_origin` | string | none | warning, ignored |
| `available_languages` | list of strings | `[]` | a single string is a one-item list; entries that are not non-empty strings are dropped with a warning; any other type → warning, default used |

-   **Origin:** `origin` in `config/app.yaml` wins; `app_origin` is used only when it is missing or blank. Surrounding whitespace and trailing slashes are dropped, so `https://example.com/` and `https://example.com` give the same links. `@nera-static/plugin-sitemap`, `@nera-static/plugin-feed` and `@nera-static/validate` read the origin by the same rule. With neither set, the plugin writes no links and prints a warning.
-   **`available_languages`:** the codes are written as `hreflang` as you list them. Leaving the list empty disables alternate links; every page still gets its canonical link.

A key left empty (`app_origin:`) keeps its default. An unknown key prints a warning and is ignored. The config folder is the one `folders.config` in `config/app.yaml` names, `config/` by default.

## Translations

A page links to its translations when they share the value of the `page_identifier` key (`slug` by default) and their language is listed in `available_languages`:

```text
pages/
├── index.md       lang: en, slug: home
├── es/
│   └── index.md   lang: es, slug: home
└── fr/
    └── index.md   lang: fr, slug: home
```

The rules:

-   A page's language is its frontmatter `lang`, else `lang` in `config/app.yaml`. On a site without `lang` a page without it gets no alternates.
-   Translations must carry an **identical** identifier value. A page without the key is never matched, so it gets a canonical link and no alternates.
-   Only pages Nera renders (pages with a `layout`) are alternate targets. When two pages of one language share an identifier, the first one is the target.
-   A page lists one alternate per other language of `available_languages` that has a translation, in the order of that list, and none for its own language.

## URLs and encoding

Every URL is `origin` + `base_path` + the page's `href` (an index page can be named by its folder instead, see [Short URLs for index pages](#short-urls-for-index-pages)). On a site served from a subdirectory (`base_path: /docs/` in `config/app.yaml`) that is `https://example.com/docs/index.html`, the URL the page is deployed under.

The path is percent-encoded: a space, a non-ASCII character or a stray `%` is escaped, while an escape that is already valid (`%20`) and the URL delimiters stay as they are. A page `pages/über uns.md` gets `https://example.com/%C3%BCber%20uns.html`, the same string `@nera-static/plugin-sitemap` writes into its `<loc>`, so search engines see one URL for the page.

## Short URLs for index pages

By default an index page is named with `/index.html`. To name index pages by their folder instead, set the site-wide key in `config/app.yaml` (not in `config/canonical-links.yaml`):

```yaml
short_index_urls: true
```

| Page | Default | `short_index_urls: true` |
| --- | --- | --- |
| `pages/index.md` | `https://example.com/index.html` | `https://example.com/` |
| `pages/de/index.md` | `https://example.com/de/index.html` | `https://example.com/de/` |
| `pages/blog/post.md` | `https://example.com/blog/post.html` | unchanged |

It applies to the canonical link and to the `hreflang` alternates. Only `true` turns it on. The files in `public/` and the links in your pages do not change, and the plugin sets up no redirect: your host has to serve `/de/` from `de/index.html`, as nearly every static host does.

**With `@nera-static/plugin-sitemap`, use its 1.3.0 or later.** The sitemap takes its `hreflang` alternates from this plugin's links, and an older sitemap does not recognise the short URLs, so it loses every alternate of an index page. From 1.3.0 on the sitemap reads the same key and lists the same URLs.

## Plugin order

Plugins run in the order `start:` → alphabetical → `end:`, from `config/plugin-order.yaml`. This plugin sorts alphabetically before plugins that **generate** pages, such as [`@nera-static/plugin-tags`](https://www.npmjs.com/package/@nera-static/plugin-tags), whose tag-overview pages are created after it ran and so get no canonical link. Run it at the end then:

```yaml
# config/plugin-order.yaml
plugin-order:
    - end:
          - plugin-canonical-links
          - plugin-search
```

`config/plugin-order.yaml` is honoured from Nera 4.2.0. Generated pages carry no frontmatter identifier, so they get a canonical link and no alternates.

## 🛠️ Template Publishing

`nera add canonical-links` publishes the templates for you. To publish them by hand, run from the site's root:

```bash
npx nera-canonical-links
```

This copies `index.pug` and its `partials/` (`canonical-link.pug`, `alternate-links.pug`) to `theme/views/vendor/plugin-canonical-links/` (root `views/vendor/…` on a site without a `theme/` folder). Publishing **skips** a folder that already exists, so your edits are never overwritten, and an upgrade that changes a template reaches your site only with `npx nera-canonical-links --force`, which overwrites your copies. Diff them first if you customised them.

## 🎨 Styling

Nothing to style: the templates write only `<link>` elements into the page's `<head>`, without classes.

## 📊 Generated Output

For an English page with Spanish and French translations:

```html
<link href="https://example.com/index.html" rel="canonical" />
<link href="https://example.com/es/index.html" hreflang="es" rel="alternate" />
<link href="https://example.com/fr/index.html" hreflang="fr" rel="alternate" />
```

The shipped `index.pug` includes the two partials, which render the data the plugin writes to every page:

-   `meta.canonicalLink`: `{ href, rel }`, where `rel` is always `'canonical'`;
-   `meta.alternateLinks`: an array of `{ href, hreflang, rel }`, where `rel` is always `'alternate'`.

If you write your own template, guard for two cases, as the shipped partials do:

-   without alternates (no `available_languages`, no translation), `meta.alternateLinks` is an **empty array**, not absent;
-   when **no origin resolves**, both keys are **absent**, and a template that reads `meta.canonicalLink.href` unguarded throws during the build.

The plugin adds nothing to `app`.

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-canonical-links: no origin configured, so no canonical links were generated. Set `origin` in config/app.yaml, or `app_origin` in config/canonical-links.yaml.
⚠️ plugin-canonical-links: config/canonical-links.yaml: invalid page_identifier "", using "slug"
⚠️ plugin-canonical-links: config/canonical-links.yaml: invalid app_origin 42, ignoring it
⚠️ plugin-canonical-links: config/canonical-links.yaml: ignoring available_languages entries that are not non-empty strings
⚠️ plugin-canonical-links: config/canonical-links.yaml: ignoring unknown key "origin"
```

## 🧩 Compatibility

-   **Nera** (`@nera-static/core`): any 4.x for the plugin itself; 4.3.0 or later for the root-absolute `include /vendor/…` in [Usage](#-usage), 4.2.0 or later for `config/plugin-order.yaml`, 4.6.0 or later for the `theme/` folder `nera new` scaffolds.
-   **Node.js**: 22.12.0 or later, like `@nera-static/core`.
-   **`@nera-static/plugin-utils`**: `^1.18.0`, which brings the shared origin, URL and language helpers.
-   **`@nera-static/plugin-sitemap`**: optional. With `short_index_urls: true`, 1.3.0 or later, see [Short URLs for index pages](#short-urls-for-index-pages).

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode. `npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan), the Nera style check. The integration tests build throwaway sites with the real `@nera-static/core` in a temp directory.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the config keys, `meta.canonicalLink`, `meta.alternateLinks` and the template markup as public contract, so changing any of them is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
