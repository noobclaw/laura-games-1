import dict from './zh.json'
export const lang = 'zh-CN'
export function t(key: string, params: Record<string, string | number> = {}) {
  const value = (dict as Record<string, string>)[key]
  if (!value) throw Error('缺少翻译 ' + key)
  return value.replace(/\{(\w+)\}/g, (_, k) => String(params[k]))
}
