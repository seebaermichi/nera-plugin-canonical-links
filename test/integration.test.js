import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { joinUrl } from '@nera-static/plugin-utils/urls'
import { attr, buildSite, makeSite, readPublic, tags } from '@nera-static/test-utils'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin, carries the shipped views under
// views/vendor/plugin-canonical-links/ as `npm run publish-template` puts
// them there, includes them in its layout's head, and `run()` builds it.

const ENTRY = path.resolve(import.meta.dirname, '../index.js')
const VIEWS = path.resolve(import.meta.dirname, '../views')
const VENDOR = 'views/vendor/plugin-canonical-links'

const view = (rel) => fs.readFileSync(path.join(VIEWS, rel), 'utf-8')

const markdown = (frontmatter) => `---\n${frontmatter}\n---\nText.\n`

const LAYOUT = [
    'doctype html',
    'html',
    '  head',
    '    include vendor/plugin-canonical-links/index',
    '  body',
    '    main!= content',
].join('\n')

/**
 * A bilingual site (en at the root without `lang` in the frontmatter, de
 * under /de) on top of `makeSite`'s defaults, with the shipped views
 * included in the layout. `files` adds or overrides site files.
 *
 * @param {Record<string, string | null>} [files]
 * @returns {string} the site root
 */
function makeLinksSite(files = {}) {
    return makeSite({
        plugins: { 'canonical-links': ENTRY },
        files: {
            'views/layout.pug': LAYOUT,
            [`${VENDOR}/index.pug`]: view('index.pug'),
            [`${VENDOR}/partials/canonical-link.pug`]: view('partials/canonical-link.pug'),
            [`${VENDOR}/partials/alternate-links.pug`]: view('partials/alternate-links.pug'),
            'config/canonical-links.yaml': 'available_languages:\n  - en\n  - de\n',
            'pages/index.md': markdown('layout: layout.pug\nslug: home'),
            'pages/de/index.md': markdown('layout: layout.pug\nlang: de\nslug: home'),
            'pages/über uns.md': markdown('layout: layout.pug\nslug: about'),
            'pages/de/über uns.md': markdown('lang: de\nslug: about'),
            ...files,
        },
    })
}

// Each `<link>` of a built page as `{ rel, href, hreflang }`.
const links = (html) => tags(html, 'link').map((attrs) => ({
    rel: attr(attrs, 'rel'),
    href: attr(attrs, 'href'),
    hreflang: attr(attrs, 'hreflang'),
}))

describe('a bilingual site', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeLinksSite()
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('writes the canonical link and the alternate of each translation into the head', () => {
        expect(links(readPublic(root, 'index.html'))).toEqual([
            { rel: 'canonical', href: 'https://example.com/index.html', hreflang: undefined },
            { rel: 'alternate', href: 'https://example.com/de/index.html', hreflang: 'de' },
        ])
        expect(links(readPublic(root, 'de/index.html'))).toEqual([
            { rel: 'canonical', href: 'https://example.com/de/index.html', hreflang: undefined },
            { rel: 'alternate', href: 'https://example.com/index.html', hreflang: 'en' },
        ])
    })

    it('percent-encodes an href with a space and ü exactly as joinUrl, the sitemap <loc>', () => {
        // The German translation has no layout, so core never renders it and
        // it is no alternate target.
        expect(links(readPublic(root, 'über uns.html'))).toEqual([
            { rel: 'canonical', href: joinUrl('https://example.com', '', '/über uns.html'), hreflang: undefined },
        ])
        expect(joinUrl('https://example.com', '', '/über uns.html')).toBe('https://example.com/%C3%BCber%20uns.html')
    })
})

describe('a site under base_path with a whitespace-padded origin', () => {
    let root

    beforeAll(async () => {
        root = makeLinksSite({
            'config/app.yaml': 'name: Demo\nlang: en\norigin: "  https://example.com/  "\nbase_path: /sub\n',
        })
        await buildSite(root)
    }, 60_000)

    it('puts base_path into every URL and trims the origin', () => {
        expect(links(readPublic(root, 'index.html'))).toEqual([
            { rel: 'canonical', href: 'https://example.com/sub/index.html', hreflang: undefined },
            { rel: 'alternate', href: 'https://example.com/sub/de/index.html', hreflang: 'de' },
        ])
        expect(links(readPublic(root, 'über uns.html'))[0].href).toBe('https://example.com/sub/%C3%BCber%20uns.html')
    })
})

describe('a site with short_index_urls: true under base_path', () => {
    let root

    beforeAll(async () => {
        root = makeLinksSite({
            'config/app.yaml': 'name: Demo\nlang: en\norigin: https://example.com\nbase_path: /sub\nshort_index_urls: true\n',
        })
        await buildSite(root)
    }, 60_000)

    it('names index pages by their folder and leaves other pages as they are', () => {
        expect(links(readPublic(root, 'index.html'))).toEqual([
            { rel: 'canonical', href: 'https://example.com/sub/', hreflang: undefined },
            { rel: 'alternate', href: 'https://example.com/sub/de/', hreflang: 'de' },
        ])
        expect(links(readPublic(root, 'de/index.html'))).toEqual([
            { rel: 'canonical', href: 'https://example.com/sub/de/', hreflang: undefined },
            { rel: 'alternate', href: 'https://example.com/sub/', hreflang: 'en' },
        ])
        expect(links(readPublic(root, 'über uns.html'))[0].href).toBe('https://example.com/sub/%C3%BCber%20uns.html')
    })
})

describe('a site without an origin', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeLinksSite({ 'config/app.yaml': 'name: Demo\nlang: en\n' })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('renders no link tags and warns once', () => {
        expect(links(readPublic(root, 'index.html'))).toEqual([])
        expect(warnings).toHaveLength(1)
        expect(warnings[0]).toMatch(/plugin-canonical-links: no origin configured/)
    })
})
