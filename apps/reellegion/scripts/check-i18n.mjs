import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { tsImport } from 'tsx/esm/api'
const core = await tsImport('../src/core/index.ts', import.meta.url)
const locales = 'en zh-Hant zh-Hans ja ko de fr es pt-BR it'.split(' ')
const read = (id) => JSON.parse(readFileSync('src/i18n/' + id + '.json', 'utf8'))
const en = read('en'),
  errors = []
const tokens = (s) =>
  s
    .match(/\{\w+\}/g)
    ?.sort()
    .join() || ''
for (const id of locales) {
  const d = read(id)
  for (const [k, v] of Object.entries(en)) {
    if (typeof d[k] !== 'string' || !d[k].trim() || tokens(d[k]) !== tokens(v))
      errors.push(id + ' ' + k)
  }
  for (const k in d) if (!(k in en)) errors.push(id + ' extra ' + k)
}
const check = (k) => {
  if (!en[k]) errors.push('missing source ' + k)
}
for (const id of core.bases) {
  check('manual.' + id)
  check('perk.' + id)
}
for (const id of ['stun','chill','poison','lifesteal']) check('status.' + id)
for (const id of ['ambush','thorns','swarm']) check('wave.' + id)
for (const id of core.traitIds) {
  check('trait.' + id)
  check('bonus.' + id)
}
for (const id of core.shrines)
  for (const suffix of ['', '.0', '.1', '.2']) check('shrine.' + id + suffix)
for (const id in core.units) {
  check('unit.' + id)
  check('skill.' + id)
}
for (const [i] of core.bosses.entries()) check('boss' + i)
for (const [i] of core.blueprints.entries()) check('bp' + i)
for (const [id] of core.metaTree) check('node.' + id)
for (const id of core.achievements) check('feat.' + id)
const items = { ...core.relics, ...core.cores, ...core.decrees }
for (const id in items) check('item.' + id)
for (const stats of [
  ...Object.values(items),
  ...core.metaTree.map((x) => x[2]),
  ...core.blueprints.map((x) => x.passive),
]) {
  for (const id in stats) if (!['secondFree', 'blueprint'].includes(id)) check('stat.' + id)
}
const files = [
  'src/main.ts',
  ...['src/ui', 'src/engine'].flatMap((d) =>
    readdirSync(d, { recursive: true })
      .filter((n) => /\.(ts|css)$/.test(n))
      .map((n) => d + '/' + n),
  ),
]
for (const file of files) {
  const code = readFileSync(file, 'utf8')
  if (file.endsWith('.css')) {
    if (/content:\s*["'][^"']*[a-zA-Z]/.test(code)) errors.push(file + ' CSS content')
    continue
  }
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  function visit(n) {
    if (
      ts.isCallExpression(n) &&
      n.expression.getText() === 't' &&
      ts.isStringLiteralLike(n.arguments[0])
    )
      check(n.arguments[0].text)
    if (ts.isStringLiteralLike(n) || ts.isTemplateLiteralToken(n)) {
      const str = n.text
      let p = n.parent
      while (
        ts.isTemplateSpan(p) ||
        ts.isTemplateExpression(p) ||
        (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.PlusToken) ||
        ts.isConditionalExpression(p) ||
        ts.isParenthesizedExpression(p)
      )
        p = p.parent
      const sink =
        ts.isCallExpression(p) &&
        /^(b|button|text|flash|.*\.(?:fillText|strokeText|label|createTextNode))$/.test(
          p.expression.getText(),
        ) &&
        p.arguments.some(
          (a, i) =>
            a.pos <= n.pos &&
            a.end >= n.end &&
            (i === (['b', 'button'].includes(p.expression.getText()) ? 1 : 0) ||
              (i === 4 && ['b', 'button'].includes(p.expression.getText()))),
        )
      const assignment =
        ts.isBinaryExpression(p) &&
        /\.(textContent|innerText|title|innerHTML|ariaLabel)$/.test(p.left.getText())
      const visible =
        />\s*[^<>]*[A-Za-z]{2}|(?:aria-label|title|placeholder|alt)=["'][A-Za-z]|^[^<>"']*[a-zA-Z]{2}[^<>"']*<\//.test(
          str,
        )
      if (
        visible ||
        ((sink || assignment) && /[a-z]{2}/i.test(str) && !str.includes('<')) ||
        /^[A-Z][a-z]+(?: [a-zA-Z]+)+[!.?]?$/.test(str)
      ) {
        errors.push(
          file +
            ':' +
            (1 + source.getLineAndCharacterOfPosition(n.getStart()).line) +
            ' ' +
            str.slice(0, 60),
        )
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(source)
}
if (errors.length) throw Error(errors.join('\n'))
console.log(
  locales.length +
    ' locales × ' +
    Object.keys(en).length +
    ' keys, ' +
    files.length +
    ' UI files, 0 missing/empty, 0 flagged literals',
)
