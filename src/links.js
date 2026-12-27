// The canonical and alternate links of every page: `meta.canonicalLink`
// (`{ href, rel }`) and `meta.alternateLinks` (`[{ href, hreflang, rel }]`),
// absolute URLs on the site's origin and `base_path`, percent-encoded by
// `joinUrl` so they are the same strings as the sitemap's `<loc>`. With
// `short_index_urls: true` in config/app.yaml an index page is named by its
// folder (`/de/` for `/de/index.html`); pages are still looked up by
// `meta.href`.
import { pageLang } from '@nera-static/plugin-utils/lang'
import { isRenderedPage } from '@nera-static/plugin-utils/pages'
import { joinUrl, normalizeBasePath, publicHref } from '@nera-static/plugin-utils/urls'

// The translations a page can link to: language → identifier → the first
// rendered page with both. A page core never renders (no `layout`) is no
// target, and a page without the identifier is never indexed, so two pages
// that both lack it are not each other's translation.
function indexTranslations(pagesData, { app, identifierKey }) {
    const byLang = new Map()
    for (const { meta = {} } of pagesData) {
        const identifier = meta[identifierKey]
        const lang = pageLang(meta, app, '')
        if (!isRenderedPage(meta) || identifier === undefined || identifier === null || !lang) continue
        if (!byLang.has(lang)) byLang.set(lang, new Map())
        const byIdentifier = byLang.get(lang)
        if (!byIdentifier.has(identifier)) byIdentifier.set(identifier, meta)
    }
    return byLang
}

// One alternate per other language in `available_languages` that has a
// translation, in the config's order. A page without a language (on a site
// without `lang`) or without the identifier gets none.
function getAlternates(meta, { app, config, translations, url }) {
    const identifier = meta[config.page_identifier]
    const lang = pageLang(meta, app, '')
    if (identifier === undefined || identifier === null || !lang) return []

    return config.available_languages
        .filter((hreflang) => hreflang !== lang)
        .flatMap((hreflang) => {
            const target = translations.get(hreflang)?.get(identifier)
            return target ? [{ href: url(target.href), hreflang, rel: 'alternate' }] : []
        })
}

/**
 * `pagesData` with `meta.canonicalLink` and `meta.alternateLinks` on every
 * page; the input is not changed. URLs are `joinUrl(origin, app.basePath,
 * publicHref(meta.href, app))`. A page's language is `pageLang(meta, app, '')`, so a page
 * without `lang` counts as the site's language.
 * @param {Array<{ content: string, meta: object }>} pagesData
 * @param {{ app?: object, config: ReturnType<import('./config.js').normalizeConfig>, origin: string }} options
 *   `origin` from `resolveOrigin`, already trimmed
 * @returns {Array<{ content: string, meta: object }>}
 */
export function addLinks(pagesData, { app = {}, config, origin }) {
    const basePath = normalizeBasePath(app.basePath)
    const url = (href) => joinUrl(origin, basePath, publicHref(href, app))
    const translations = indexTranslations(pagesData, { app, identifierKey: config.page_identifier })

    return pagesData.map(({ content, meta }) => ({
        content,
        meta: {
            ...meta,
            canonicalLink: { href: url(meta.href), rel: 'canonical' },
            alternateLinks: getAlternates(meta, { app, config, translations, url }),
        },
    }))
}
