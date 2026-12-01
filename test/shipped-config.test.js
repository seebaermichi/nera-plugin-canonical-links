import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { loadYaml } from '@nera-static/test-utils'
import { defaults, normalizeConfig } from '../src/config.js'

// `nera add canonical-links` copies this file into a site that has none, so
// every active key must be a built-in default: a sample origin would point
// every canonical link at example.com.
const shipped = path.join(import.meta.dirname, '../config/canonical-links.yaml')

describe('config/canonical-links.yaml', () => {
    it('lists every key with its default', () => {
        expect(loadYaml(shipped)).toEqual(defaults())
    })

    it('reads without a warning', () => {
        const warnings = []
        normalizeConfig(loadYaml(shipped), { warn: (msg) => warnings.push(msg) })
        expect(warnings).toEqual([])
    })
})

describe('package.json files', () => {
    // index.js imports src/, so a tarball without it fails on import.
    it('ships the config, the entry point and src/', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf-8'))
        expect(pkg.files).toEqual(expect.arrayContaining(['config', 'index.js', 'src']))
    })
})
