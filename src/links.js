// The canonical and alternate links of every page: `meta.canonicalLink`
// (`{ href, rel }`) and `meta.alternateLinks` (`[{ href, hreflang, rel }]`),
// absolute URLs on the site's origin and `base_path`.

/**
 * The canonical base URL. `app.origin` from config/app.yaml wins over the
 * plugin's own `app_origin` — the opposite of what the README claimed
 * before 2.1.0.
 * @param {object} app the site's `app`
 * @param {{ app_origin: string | null }} config the normalized plugin config
 * @returns {string | null | undefined} the origin without trailing slashes
 */
export function getOrigin(app, config) {
    const origin = app?.origin || config.app_origin

    // A trailing slash would produce `https://example.com//page.html`, since
    // meta.href already starts with one — a duplicate URL handed to search
    // engines as the authoritative one, which is the thing this plugin exists
    // to prevent.
    return typeof origin === 'string' ? origin.replace(/\/+$/, '') : origin
}

/**
 * The origin plus core's normalized `app.basePath` ('' or '/sub'), so a
 * site served from a subdirectory gets the URLs it is actually deployed
 * under. Core only prefixes root-relative URLs, never an absolute one, so
 * the prefix has to be part of the base here. Without `base_path` this is
 * the origin unchanged.
 * @param {object} app the site's `app`
 * @param {string} origin from `getOrigin`
 * @returns {string}
 */
export function getBaseUrl(app, origin) {
    const basePath = app?.basePath
    return typeof basePath === 'string'
        ? `${origin}${basePath.replace(/\/+$/, '')}`
        : origin
}

function getAlternates(pageMeta, pagesData, config, baseUrl) {
    const pageIdentifier = config.page_identifier
    const multiLangCanonicals = []
    const identifier = pageMeta[pageIdentifier]

    // Without an identifier there is nothing to match translations on.
    // Comparing the raw values would make `undefined === undefined` true, so
    // every page missing the key was declared a translation of the first
    // other-language page that was also missing it — including the pages other
    // plugins generate, which never carry one.
    if (identifier === undefined || identifier === null) {
        return multiLangCanonicals
    }

    config.available_languages.forEach((availableLang) => {
        if (pageMeta.lang && availableLang !== pageMeta.lang) {
            const relCanonical = pagesData.find(
                ({ meta }) =>
                    meta.lang === availableLang &&
                    meta[pageIdentifier] === identifier,
            )

            if (relCanonical) {
                multiLangCanonicals.push({
                    href: `${baseUrl}${relCanonical.meta.href}`,
                    hreflang: availableLang,
                    rel: 'alternate',
                })
            }
        }
    })

    return multiLangCanonicals
}

function getCanonical(meta, baseUrl) {
    return {
        href: `${baseUrl}${meta.href}`,
        rel: 'canonical',
    }
}

/**
 * `pagesData` with `meta.canonicalLink` and `meta.alternateLinks` on every
 * page; the input is not changed.
 * @param {Array<{ content: string, meta: object }>} pagesData
 * @param {{ config: ReturnType<import('./config.js').normalizeConfig>, baseUrl: string }} options
 * @returns {Array<{ content: string, meta: object }>}
 */
export function addLinks(pagesData, { config, baseUrl }) {
    return pagesData.map(({ content, meta }) => ({
        content,
        meta: Object.assign({}, meta, {
            canonicalLink: getCanonical(meta, baseUrl),
            alternateLinks: getAlternates(meta, pagesData, config, baseUrl),
        }),
    }))
}
