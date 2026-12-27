import { beforeEach, describe, expect, it } from 'vitest'
import { joinUrl, publicHref } from '@nera-static/plugin-utils/urls'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import { getMetaData } from '../index.js'
import { defaults } from '../src/config.js'
import { addLinks } from '../src/links.js'

// A page core renders: it has a layout and an href.
const pageData = (href, extra = {}) => ({ content: '', meta: { layout: 'layout.pug', href, ...extra } })

const bilingualPages = () => [
    pageData('/index.html', { lang: 'en', slug: 'home' }),
    pageData('/es/index.html', { lang: 'es', slug: 'home' }),
]

// The site's config/canonical-links.yaml, in a fresh temp cwd per test.
const withConfig = (yaml) => useSiteCwd({ 'config/canonical-links.yaml': yaml })

const BILINGUAL = 'app_origin: https://example.test\navailable_languages:\n  - en\n  - es\n'

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
    useSiteCwd()
})

describe('getMetaData — origin resolution', () => {
    it('uses app.origin when only that is set', () => {
        const result = getMetaData({ app: { origin: 'https://from-app.test' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink).toEqual({ href: 'https://from-app.test/index.html', rel: 'canonical' })
        expect(warnings()).toEqual([])
    })

    it('uses app_origin from config/canonical-links.yaml when only that is set', () => {
        withConfig('app_origin: https://from-config.test\n')

        const result = getMetaData({ app: {}, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://from-config.test/index.html')
    })

    it('prefers app.origin over app_origin when both are set', () => {
        withConfig('app_origin: https://from-config.test\n')

        const result = getMetaData({ app: { origin: 'https://from-app.test' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://from-app.test/index.html')
    })

    // Not https://from-app.test//index.html: meta.href already leads with a slash.
    it('strips trailing slashes from app.origin', () => {
        const result = getMetaData({ app: { origin: 'https://from-app.test/' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://from-app.test/index.html')
    })

    it('strips trailing slashes from app_origin too', () => {
        withConfig('app_origin: https://from-config.test///\n')

        const result = getMetaData({ app: {}, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://from-config.test/index.html')
    })

    it('trims whitespace around the origin', () => {
        const result = getMetaData({ app: { origin: '  https://from-app.test/  ' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://from-app.test/index.html')
    })

    it('reads app_origin from app.folders.config when the site moved its config folder', () => {
        useSiteCwd({ 'site-config/canonical-links.yaml': 'app_origin: https://moved.test\n' })

        const result = getMetaData({ app: { folders: { config: './site-config' } }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://moved.test/index.html')
    })
})

describe('getMetaData — alternates', () => {
    it('links translations that share a page_identifier', () => {
        withConfig(BILINGUAL)

        const result = getMetaData({ app: {}, pagesData: bilingualPages() })

        expect(result[0].meta.alternateLinks).toEqual([
            { href: 'https://example.test/es/index.html', hreflang: 'es', rel: 'alternate' },
        ])
        expect(result[1].meta.alternateLinks).toEqual([
            { href: 'https://example.test/index.html', hreflang: 'en', rel: 'alternate' },
        ])
    })

    // Silent by design, documented in the README since 2.1.0.
    it('emits no alternates when available_languages is absent', () => {
        withConfig('app_origin: https://example.test\n')

        const result = getMetaData({ app: {}, pagesData: bilingualPages() })

        expect(result[0].meta.alternateLinks).toEqual([])
        expect(result[0].meta.canonicalLink).toBeDefined()
    })

    it('honours a custom page_identifier', () => {
        withConfig('app_origin: https://example.test\npage_identifier: translationKey\navailable_languages: [en, de]\n')

        const result = getMetaData({
            app: {},
            pagesData: [
                pageData('/a.html', { lang: 'en', translationKey: 'k' }),
                pageData('/de/a.html', { lang: 'de', translationKey: 'k' }),
            ],
        })

        expect(result[0].meta.alternateLinks).toEqual([
            { href: 'https://example.test/de/a.html', hreflang: 'de', rel: 'alternate' },
        ])
    })

    // Before 2.2.1 the lookup compared `undefined === undefined`, so unrelated
    // pages were cross-linked with hreflang: every generated tag-overview page
    // pointed at the same unrelated page in each other language.
    it('does not treat two pages that both lack the identifier as translations', () => {
        withConfig(BILINGUAL)

        const result = getMetaData({
            app: {},
            pagesData: [pageData('/about.html', { lang: 'en' }), pageData('/es/contacto.html', { lang: 'es' })],
        })

        expect(result[0].meta.alternateLinks).toEqual([])
        expect(result[1].meta.alternateLinks).toEqual([])
        // The canonical link needs no identifier.
        expect(result[0].meta.canonicalLink.href).toBe('https://example.test/about.html')
    })

    it('ignores candidate pages that lack the identifier', () => {
        withConfig(BILINGUAL)

        const result = getMetaData({
            app: {},
            pagesData: [pageData('/a.html', { lang: 'en', slug: 'a' }), pageData('/es/noslug.html', { lang: 'es' })],
        })

        expect(result[0].meta.alternateLinks).toEqual([])
    })

    it('emits no alternates for a page without lang on a site without lang', () => {
        withConfig(BILINGUAL)

        const result = getMetaData({ app: {}, pagesData: [pageData('/x.html', { slug: 'x' }), ...bilingualPages()] })

        expect(result[0].meta.alternateLinks).toEqual([])
    })
})

describe('getMetaData — base_path', () => {
    const CONFIG = 'app_origin: https://example.test/\navailable_languages: [en, es]\n'

    it('puts app.basePath between the origin and meta.href', () => {
        withConfig(CONFIG)

        const result = getMetaData({ app: { basePath: '/docs' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://example.test/docs/index.html')
        expect(result[0].meta.alternateLinks).toEqual([
            { href: 'https://example.test/docs/es/index.html', hreflang: 'es', rel: 'alternate' },
        ])
        expect(result[1].meta.canonicalLink.href).toBe('https://example.test/docs/es/index.html')
        expect(result[1].meta.alternateLinks[0].href).toBe('https://example.test/docs/index.html')
    })

    it('trims a trailing slash on basePath', () => {
        withConfig(CONFIG)

        const result = getMetaData({ app: { basePath: '/docs/' }, pagesData: bilingualPages() })

        expect(result[0].meta.canonicalLink.href).toBe('https://example.test/docs/index.html')
    })

    // A root-served site (core's basePath '') and an app without the key
    // (an older core) give the URLs without a prefix.
    it.each([[{ basePath: '' }], [{}]])('leaves the URLs unprefixed for app %j', (app) => {
        withConfig(CONFIG)

        const result = getMetaData({ app, pagesData: bilingualPages() })

        expect(result.map(({ meta }) => [meta.canonicalLink, meta.alternateLinks])).toEqual([
            [
                { href: 'https://example.test/index.html', rel: 'canonical' },
                [{ href: 'https://example.test/es/index.html', hreflang: 'es', rel: 'alternate' }],
            ],
            [
                { href: 'https://example.test/es/index.html', rel: 'canonical' },
                [{ href: 'https://example.test/index.html', hreflang: 'en', rel: 'alternate' }],
            ],
        ])
    })
})

describe('addLinks', () => {
    const ORIGIN = 'https://example.com'
    const config = (extra = {}) => ({ ...defaults(), available_languages: ['en', 'de'], ...extra })

    it('percent-encodes the path exactly as joinUrl, so the canonical URL equals the sitemap <loc>', () => {
        const pagesData = [
            pageData('/über uns.html', { lang: 'en', slug: 'about' }),
            pageData('/de/über uns.html', { lang: 'de', slug: 'about' }),
        ]

        const [en] = addLinks(pagesData, { app: { basePath: '/sub' }, config: config(), origin: ORIGIN })

        expect(en.meta.canonicalLink.href).toBe('https://example.com/sub/%C3%BCber%20uns.html')
        expect(en.meta.canonicalLink.href).toBe(joinUrl(ORIGIN, '/sub', '/über uns.html'))
        expect(en.meta.alternateLinks[0].href).toBe('https://example.com/sub/de/%C3%BCber%20uns.html')
    })

    describe('with short_index_urls', () => {
        const pagesData = () => [
            pageData('/index.html', { lang: 'en', slug: 'home' }),
            pageData('/de/index.html', { lang: 'de', slug: 'home' }),
            pageData('/blog/2026/index.html', { lang: 'en', slug: 'year' }),
            pageData('/de/blog/2026/index.html', { lang: 'de', slug: 'year' }),
            pageData('/myindex.html', { lang: 'en', slug: 'my' }),
            pageData('/de/myindex.html', { lang: 'de', slug: 'my' }),
            pageData('/blog/post.html', { lang: 'en', slug: 'post' }),
            pageData('/de/blog/post.html', { lang: 'de', slug: 'post' }),
        ]
        const hrefs = (result) => result.map(({ meta }) => [meta.canonicalLink.href, meta.alternateLinks[0].href])

        it('names index pages by their folder in the canonical link and the alternates', () => {
            const result = addLinks(pagesData(), { app: { short_index_urls: true }, config: config(), origin: ORIGIN })

            expect(hrefs(result)).toEqual([
                ['https://example.com/', 'https://example.com/de/'],
                ['https://example.com/de/', 'https://example.com/'],
                ['https://example.com/blog/2026/', 'https://example.com/de/blog/2026/'],
                ['https://example.com/de/blog/2026/', 'https://example.com/blog/2026/'],
                ['https://example.com/myindex.html', 'https://example.com/de/myindex.html'],
                ['https://example.com/de/myindex.html', 'https://example.com/myindex.html'],
                ['https://example.com/blog/post.html', 'https://example.com/de/blog/post.html'],
                ['https://example.com/de/blog/post.html', 'https://example.com/blog/post.html'],
            ])
        })

        it('keeps base_path, and equals the sitemap <loc> for the same page', () => {
            const app = { basePath: '/sub/', short_index_urls: true }
            const result = addLinks(pagesData(), { app, config: config(), origin: ORIGIN })

            expect(hrefs(result).slice(0, 2)).toEqual([
                ['https://example.com/sub/', 'https://example.com/sub/de/'],
                ['https://example.com/sub/de/', 'https://example.com/sub/'],
            ])
            for (const { meta } of result) {
                expect(meta.canonicalLink.href).toBe(joinUrl(ORIGIN, '/sub', publicHref(meta.href, app)))
            }
        })

        it('leaves meta.href as it is', () => {
            const result = addLinks(pagesData(), { app: { short_index_urls: true }, config: config(), origin: ORIGIN })

            expect(result.map(({ meta }) => meta.href)).toEqual(pagesData().map(({ meta }) => meta.href))
        })

        it('is switched on by true alone', () => {
            const without = addLinks(pagesData(), { config: config(), origin: ORIGIN })
            for (const value of [false, 'true', 'yes', 1, null]) {
                const app = { short_index_urls: value }
                expect(addLinks(pagesData(), { app, config: config(), origin: ORIGIN })).toEqual(without)
            }
            expect(without[1].meta.canonicalLink.href).toBe('https://example.com/de/index.html')
        })
    })

    it('keeps valid percent-escapes an href already carries', () => {
        const [result] = addLinks([pageData('/a%20b.html')], { config: config(), origin: ORIGIN })

        expect(result.meta.canonicalLink.href).toBe('https://example.com/a%20b.html')
    })

    it('counts a page without lang as the site language', () => {
        const pagesData = [pageData('/index.html', { slug: 'home' }), pageData('/de/index.html', { lang: 'de', slug: 'home' })]

        const result = addLinks(pagesData, { app: { lang: 'en' }, config: config(), origin: ORIGIN })

        expect(result[0].meta.alternateLinks).toEqual([
            { href: 'https://example.com/de/index.html', hreflang: 'de', rel: 'alternate' },
        ])
        expect(result[1].meta.alternateLinks).toEqual([
            { href: 'https://example.com/index.html', hreflang: 'en', rel: 'alternate' },
        ])
    })

    it('links no translation core never renders (no layout)', () => {
        const pagesData = [
            pageData('/index.html', { lang: 'en', slug: 'home' }),
            { content: '', meta: { href: '/de/index.html', lang: 'de', slug: 'home' } },
        ]

        const result = addLinks(pagesData, { config: config(), origin: ORIGIN })

        expect(result[0].meta.alternateLinks).toEqual([])
        // The unrendered page still gets its own canonical link, as before.
        expect(result[1].meta.canonicalLink.href).toBe('https://example.com/de/index.html')
    })

    it('links the first translation when two pages share a language and identifier', () => {
        const pagesData = [
            pageData('/index.html', { lang: 'en', slug: 'home' }),
            pageData('/de/index.html', { lang: 'de', slug: 'home' }),
            pageData('/de/start.html', { lang: 'de', slug: 'home' }),
        ]

        const [en] = addLinks(pagesData, { config: config(), origin: ORIGIN })

        expect(en.meta.alternateLinks.map(({ href }) => href)).toEqual(['https://example.com/de/index.html'])
    })

    it('lists the alternates in the order of available_languages', () => {
        const pagesData = [
            pageData('/index.html', { lang: 'en', slug: 'home' }),
            pageData('/fr/index.html', { lang: 'fr', slug: 'home' }),
            pageData('/de/index.html', { lang: 'de', slug: 'home' }),
        ]

        const [en] = addLinks(pagesData, { config: config({ available_languages: ['fr', 'en', 'de'] }), origin: ORIGIN })

        expect(en.meta.alternateLinks.map(({ hreflang }) => hreflang)).toEqual(['fr', 'de'])
    })

    it('does not change its input', () => {
        const pagesData = bilingualPages()
        const before = structuredClone(pagesData)

        addLinks(pagesData, { config: config(), origin: ORIGIN })

        expect(pagesData).toEqual(before)
    })
})
