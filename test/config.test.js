import { describe, it, expect, beforeEach } from 'vitest'
import { createLogger } from '@nera-static/plugin-utils/log'
import { captureConsole, tempDir, writeFiles } from '@nera-static/test-utils'
import { CONFIG_FILE, defaults, loadConfig, normalizeConfig } from '../src/config.js'

// The plugin's own logger, so the warnings read exactly as a build prints them.
const { warn } = createLogger('plugin-canonical-links')
const normalize = (raw) => normalizeConfig(raw, { warn })
const prefix = `⚠️ plugin-canonical-links: ${CONFIG_FILE}: `

let warnings

beforeEach(() => {
    warnings = captureConsole('warn')
})

describe('normalizeConfig', () => {
    it('returns the defaults for an empty or missing config', () => {
        expect(normalize({})).toEqual(defaults())
        expect(normalize(null)).toEqual(defaults())
        expect(normalize(undefined)).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('has the documented defaults', () => {
        expect(defaults()).toEqual({
            page_identifier: 'slug',
            app_origin: null,
            available_languages: [],
        })
    })

    it('accepts valid values, trimmed', () => {
        expect(normalize({
            page_identifier: ' translationKey ',
            app_origin: ' https://example.test ',
            available_languages: ['en', ' de '],
        })).toEqual({
            page_identifier: 'translationKey',
            app_origin: 'https://example.test',
            available_languages: ['en', 'de'],
        })
        expect(warnings()).toEqual([])
    })

    it('treats a key present but empty (null) like an absent key', () => {
        expect(normalize({
            page_identifier: null,
            app_origin: null,
            available_languages: null,
        })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('keeps the default page_identifier for a value that is not text', () => {
        for (const value of ['', '  ', 3, ['slug']]) {
            expect(normalize({ page_identifier: value }).page_identifier).toBe('slug')
        }
        expect(warnings()).toHaveLength(4)
        expect(warnings()[0]).toBe(`${prefix}invalid page_identifier "", using "slug"`)
    })

    it('ignores an app_origin that is not text', () => {
        expect(normalize({ app_origin: 42 }).app_origin).toBeNull()
        expect(warnings()).toEqual([`${prefix}invalid app_origin 42, ignoring it`])
    })

    it('reads a single language as a one-item list and drops entries that are not text', () => {
        expect(normalize({ available_languages: 'en' }).available_languages).toEqual(['en'])
        expect(warnings()).toEqual([])
        expect(normalize({ available_languages: ['en', 3, '', null, 'de'] }).available_languages).toEqual(['en', 'de'])
        expect(warnings()).toEqual([
            `${prefix}ignoring available_languages entries that are not non-empty strings`,
        ])
    })

    it('keeps the default languages for a value that is neither text nor a list', () => {
        expect(normalize({ available_languages: { en: true } }).available_languages).toEqual([])
        expect(warnings()).toEqual([`${prefix}invalid available_languages {"en":true}, using []`])
    })

    it('warns about an unknown key and a non-mapping top level', () => {
        expect(normalize({ origin: 'https://example.test' })).toEqual(defaults())
        expect(warnings()).toEqual([`${prefix}ignoring unknown key "origin"`])
        expect(normalize(['x'])).toEqual(defaults())
        expect(warnings()).toHaveLength(2)
    })

    it('hands out a fresh default config on every call', () => {
        defaults().available_languages.push('en')
        expect(defaults().available_languages).toEqual([])
        expect(normalize({}).available_languages).toEqual([])
    })
})

describe('loadConfig', () => {
    it('yields the defaults when the site has no config file', () => {
        expect(loadConfig({ cwd: tempDir('nera-canonical-'), warn })).toEqual(defaults())
        expect(warnings()).toEqual([])
    })

    it('reads config/canonical-links.yaml from the site root', () => {
        const cwd = tempDir('nera-canonical-')
        writeFiles(cwd, { 'config/canonical-links.yaml': 'app_origin: https://example.test\navailable_languages: [en, de]\n' })
        expect(loadConfig({ cwd, warn })).toEqual({
            ...defaults(),
            app_origin: 'https://example.test',
            available_languages: ['en', 'de'],
        })
    })

    it('honours app.folders.config', () => {
        const cwd = tempDir('nera-canonical-')
        writeFiles(cwd, { 'settings/canonical-links.yaml': 'page_identifier: key\n' })
        expect(loadConfig({ cwd, app: { folders: { config: 'settings' } }, warn }).page_identifier).toBe('key')
    })
})
