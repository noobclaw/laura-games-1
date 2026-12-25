"""Run Playwright from the installed Node runtime, using the local Chrome channel."""
import os
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
NODE = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node'

if __name__ == '__main__':
    env = os.environ.copy()
    env['NODE_PATH'] = os.pathsep.join(filter(None, (env.get('NODE_PATH'), str(NODE/'node_modules'))))
    subprocess.run([shutil.which('node') or NODE/'bin/node', 'xhs/smoke.cjs'],
                   cwd=ROOT, env=env, check=True)
