// @nera-static/plugin-canonical-links — a canonical link for every page and
// hreflang alternates for its translations.
//
// `getMetaData` reads config/canonical-links.yaml from the site and writes
// `meta.canonicalLink` and `meta.alternateLinks`, which the shipped views
// render into the page head. Without an origin it writes nothing and warns
// once: a canonical link to `undefined/…` is worse than none.
import { createLogger } from '@nera-static/plugin-utils/log'
import { resolveOrigin } from '@nera-static/plugin-utils/urls'
import { loadConfig } from './src/config.js'
import { addLinks } from './src/links.js'

const log = createLogger('plugin-canonical-links')

export function getMetaData({ app = {}, pagesData = [] } = {}) {
    const cwd = process.cwd()
    const config = loadConfig({ cwd, app, warn: log.warn })
    const origin = resolveOrigin({ cwd, app })
    if (!origin) {
        log.warn(
            'no origin configured, so no canonical links were generated. Set `origin` in ' +
                'config/app.yaml, or `app_origin` in config/canonical-links.yaml.',
        )
        return pagesData
    }

    return addLinks(pagesData, { app, config, origin })
}
