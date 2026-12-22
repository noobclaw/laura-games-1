import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { buildChannel } from './channel-build.mjs'
import { archive, folder, verifyArchive } from './taptap-archive.mjs'

const dist = await buildChannel('taptap_h5')
mkdirSync('build', { recursive: true })
const stage = mkdtempSync('build/h5-')
try {
  cpSync(dist, join(stage, folder), {
    recursive: true,
    filter: (file) => !['__MACOSX', '.DS_Store'].includes(basename(file)),
  })
  // Always write a fresh ZIP so removed hashed chunks cannot survive a rebuild.
  execFileSync('zip', ['-Xqr', 'game.zip', folder], { cwd: stage })
  const zip = join(stage, 'game.zip')
  const files = verifyArchive(zip)
  const expected = readdirSync(join(stage, folder), { recursive: true })
    .map((f) => folder + '/' + f)
    .filter((f) => statSync(join(stage, f)).isFile())
    .sort()
  assert.deepEqual(files, expected)
  renameSync(zip, archive)
  console.log(archive, statSync(archive).size, 'bytes,', files.length, 'files, CRC OK')
} finally {
  rmSync(stage, { recursive: true, force: true })
}
