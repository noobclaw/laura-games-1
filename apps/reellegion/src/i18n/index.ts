import { pg, keys } from '../platform/playgama'
import en from './en.json'
import hant from './zh-Hant.json'
import hans from './zh-Hans.json'
import ja from './ja.json'
import ko from './ko.json'
import de from './de.json'
import fr from './fr.json'
import es from './es.json'
import pt from './pt-BR.json'
import it from './it.json'

export const names = {
  en: 'English',
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
  ja: '日本語',
  ko: '한국어',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  it: 'Italiano',
}
type Locale = keyof typeof names
const tables: Record<Locale, typeof en> = {
  en,
  'zh-Hant': hant,
  'zh-Hans': hans,
  ja,
  ko,
  de,
  fr,
  es,
  'pt-BR': pt,
  it,
}
const tapBuild = import.meta.env.VITE_CHANNEL === 'taptap_h5'
const valid = (id: string | null): id is Locale =>
  tapBuild ? id === 'zh-Hans' : !!id && Object.prototype.hasOwnProperty.call(names, id)
const storageKey = tapBuild ? 'rl.lang.h5' : 'rl.lang'
function initial(): Locale {
  if (__PLAYGAMA__) return 'en'
  if (tapBuild) return 'zh-Hans'
  try {
    const saved = localStorage.getItem(storageKey)
    if (valid(saved)) return saved
  } catch {}
  const code = navigator.language.toLowerCase().replace(/_/g, '-'),
    base = code.split('-')[0]
  if (base === 'zh')
    return !code.includes('hans') && /-(hant|tw|hk|mo)\b/.test(code) ? 'zh-Hant' : 'zh-Hans'
  if (base === 'pt') return 'pt-BR'
  return valid(base) ? base : 'en'
}
export let lang = initial()
export function loadPlatformLanguage() {
  const saved = pg?.read(keys.language) ?? null
  const id = valid(saved) ? saved : pg?.language() ?? 'en'
  lang = valid(id) ? id : 'en'
}
export function language(id: string) {
  if (!valid(id)) return
  document.documentElement.lang = lang = id
  try {
    if (__PLAYGAMA__) pg!.write(keys.language, id)
    else localStorage.setItem(storageKey, id)
  } catch {}
}
export function t(key: string, params: Record<string, string | number> = {}) {
  const value = (tapBuild ? hans : tables[lang])[key as keyof typeof en]
  if (!value) throw Error(lang + ' / ' + key)
  return value.replace(/\{(\w+)\}/g, (_, k) => String(params[k]))
}
