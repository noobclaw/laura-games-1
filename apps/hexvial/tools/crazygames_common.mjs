import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const local = createRequire(import.meta.url)
const shared = createRequire(resolve(root, '../../../laura-games-1/apps/reellegion/package.json'))
export function dependency(name) {
  try { return local(local.resolve(name)) }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error
    return shared(name)
  }
}
export const sdkUrl = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
