import { crazyGames } from '../core/channel'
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

const allNames = {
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
export const names = crazyGames ? { en: 'English' } : allNames
type Locale = keyof typeof allNames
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
  crazyGames
    ? id === 'en'
    : tapBuild
      ? id === 'zh-Hans'
      : !!id && Object.prototype.hasOwnProperty.call(names, id)
const storageKey = tapBuild ? 'rl.lang.h5' : 'rl.lang'
function initial(): Locale {
  if (crazyGames) return 'en'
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
export function language(id: string) {
  if (crazyGames || !valid(id)) return
  document.documentElement.lang = lang = id
  try {
    localStorage.setItem(storageKey, id)
  } catch {}
}
export function t(key: string, params: Record<string, string | number> = {}) {
  const value = (crazyGames ? en : tapBuild ? hans : tables[lang])[key as keyof typeof en]
  if (!value) throw Error(lang + ' / ' + key)
  return value.replace(/\{(\w+)\}/g, (_, k) => String(params[k]))
}
