from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'src'
text=(root/'i18n/translations.js').read_text('utf8')
rows=text.split(chr(96))[1].strip().splitlines()
keys=set()
for row in rows:
    k,*cells=row.split('|')
    assert k not in keys and len(cells)==10 and all(v.strip() for v in cells),row
    keys.add(k)
used=set()
for f in root.rglob('*.js'):
    used.update(re.findall(r"\bt\('([\w-]+)'\)",f.read_text('utf8')))
for name in ('ITEMS','RELICS'):
    part=(root/'core/game.js').read_text().split('const '+name+' = ')[1].split('.split')[0]
    used.update(''.join(re.findall("'([^']+)'",part)).split())
used.update('skipTut tutDone practiceDone replayTut mixNow hexRule elixirRule freeItems'.split())
for prefix,count in [('b',4),('q',4),('p',4),('e',10),('tip',6)]:
    used.update(prefix+str(i) for i in range(int(prefix=='tip'),count))
for k in ['play','resume','daily','relics','endless','online','tutorial','settings','day','share','language',
          'create','join','match','offline','skin','replace','revive','reroll','demo','win','lose','smug','ouch']:
    used.add(k)
assert not used-keys,used-keys
print(f'PASS 10 languages, {len(keys)} keys each, 100% coverage, 0 missing')
