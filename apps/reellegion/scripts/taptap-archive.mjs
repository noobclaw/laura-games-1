import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

export const folder = 'reellegion-h5'
export const archive = resolve('build/reellegion-taptap-h5.zip')

export function verifyArchive(path) {
  const names = execFileSync('unzip', ['-Z1', path], { encoding: 'utf8' }).trimEnd().split(/\r?\n/)
  assert.equal(new Set(names).size, names.length, 'duplicate ZIP entry')
  assert.match(folder, /^[a-z0-9-]+$/)
  for (const name of names) {
    assert(name.startsWith(folder + '/'), name)
    assert(
      !name.includes('\\') &&
        !name.split('/').some((part) => ['..', '.', '__MACOSX', '.DS_Store'].includes(part)),
      name,
    )
  }
  assert(names.includes(folder + '/index.html'))
  assert(names.some((n) => n.startsWith(folder + '/assets/') && n.endsWith('.js')))
  execFileSync('unzip', ['-tqq', path])
  return names.filter((n) => !n.endsWith('/')).sort()
}
