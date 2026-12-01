import { beforeEach, describe, expect, it } from 'vitest'
import { captureConsole, useSiteCwd } from '@nera-static/test-utils'
import * as plugin from '../index.js'

const pageData = (href, extra = {}) => ({ content: '', meta: { layout: 'layout.pug', href, ...extra } })

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
    useSiteCwd()
})

describe('plugin hooks', () => {
    it('exports the hook and nothing else', () => {
        expect(Object.keys(plugin)).toEqual(['getMetaData'])
    })

    it('exports a synchronous hook, as core expects', () => {
        expect(plugin.getMetaData.constructor.name).toBe('Function')
    })

    it('returns an array when called without arguments', () => {
        expect(plugin.getMetaData()).toEqual([])
    })
})

describe('getMetaData', () => {
    it('works without config/canonical-links.yaml (all defaults)', () => {
        const result = plugin.getMetaData({
            app: { origin: 'https://example.com', lang: 'en' },
            pagesData: [pageData('/index.html', { slug: 'home' }), pageData('/de/index.html', { lang: 'de', slug: 'home' })],
        })

        expect(result.map(({ meta }) => [meta.canonicalLink, meta.alternateLinks])).toEqual([
            [{ href: 'https://example.com/index.html', rel: 'canonical' }, []],
            [{ href: 'https://example.com/de/index.html', rel: 'canonical' }, []],
        ])
        expect(warnings()).toEqual([])
    })

    it('warns once and leaves the pages untouched without an origin', () => {
        const pagesData = [pageData('/index.html', { lang: 'en' }), pageData('/es/index.html', { lang: 'es' })]
        const before = structuredClone(pagesData)

        const result = plugin.getMetaData({ app: {}, pagesData })

        // The bug this guards: every page used to get href="undefined/index.html".
        expect(result).toEqual(before)
        expect(JSON.stringify(result)).not.toContain('undefined')
        expect(warnings()).toEqual([
            '⚠️ plugin-canonical-links: no origin configured, so no canonical links were generated. Set ' +
                '`origin` in config/app.yaml, or `app_origin` in config/canonical-links.yaml.',
        ])
    })

    it('treats a blank origin as none', () => {
        const result = plugin.getMetaData({ app: { origin: '   ' }, pagesData: [pageData('/index.html')] })

        expect(result[0].meta.canonicalLink).toBeUndefined()
        expect(warnings()).toHaveLength(1)
    })
})
