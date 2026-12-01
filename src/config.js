// The plugin's config: config/canonical-links.yaml in the site, every key
// optional. The readers of @nera-static/plugin-utils/config merge the file
// over defaults() key by key and warn about an unknown key or a bad value,
// which then keeps its default rather than failing the build.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isText } from '@nera-static/plugin-utils/values'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'canonical-links'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

const DEFAULTS = Object.freeze({
    page_identifier: 'slug',
    app_origin: null,
    available_languages: [],
})

const readPageIdentifier = (value, current, reader) =>
    isText(value) ? value.trim() : reader.bad('page_identifier', value, current)

// Text or nothing: a bad value warns and leaves the key unset, so the origin
// comes from `origin` in config/app.yaml or not at all.
const readAppOrigin = (value, current, reader) =>
    isText(value) ? value.trim() : reader.bad('app_origin', value, current)

// A single string is a one-item list; entries that are not non-empty strings
// are dropped with one warning. The codes stay as written (trimmed), since
// they are compared with each page's `lang`.
function readAvailableLanguages(value, current, reader) {
    const list = typeof value === 'string' ? [value] : value
    if (!Array.isArray(list)) return reader.bad('available_languages', value, current)
    const languages = list.filter(isText).map((lang) => lang.trim())
    if (languages.length !== list.length) {
        reader.warn('ignoring available_languages entries that are not non-empty strings')
    }
    return languages
}

const READERS = {
    page_identifier: readPageIdentifier,
    app_origin: readAppOrigin,
    available_languages: readAvailableLanguages,
}

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/canonical-links.yaml: defaults() with every
 * valid key of `raw` over it. Pure apart from warnings; `normalizeConfig({})`
 * is the full default config.
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {{ page_identifier: string, app_origin: string | null, available_languages: string[] }}
 */
export function normalizeConfig(raw, { warn } = {}) {
    return createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn }).normalize(raw)
}

/**
 * The site's config: config/canonical-links.yaml below `cwd`, in
 * `app.folders.config` when the site moved its config folder. Called inside
 * the hook, not at module scope, so each build (and each test) sees the
 * current file.
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {ReturnType<typeof normalizeConfig>}
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    return normalizeConfig(loadPluginConfig(CONFIG_NAME, { cwd, app }), { warn })
}
