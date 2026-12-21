from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'src'
text=(root/'i18n/translations.js').read_text('utf8')
rows=text.split(chr(96))[1].strip().splitlines()
keys=set()
values={}
for row in rows:
    k,*cells=row.split('|')
    assert k not in keys and len(cells)==10 and all(v.strip() for v in cells),row
    keys.add(k)
    values[k]=cells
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
for prefix in ('intro','smug','hit','low','defeat','taunt','q','seal','rule','law'):
    used.update(prefix+str(i) for i in range(4))
used.update('pact oath chooseSeal sealPact skipPact ending grand epilogue unlockedTier secret soulLock noHeal'.split())
for lang in range(10):
    lines=[values[cue+str(i)][lang] for cue in ('intro','smug','hit','low','q','defeat','taunt') for i in range(4)]
    assert len(set(lines))==28 and values['unlockedTier'][lang].count('#')==1,lang
    if lang:
        assert all(values[cue+str(i)][lang]!=values[cue+str(i)][0]
                   for cue in ('intro','smug','hit','low','q','defeat','taunt') for i in range(4))
assert not used-keys,used-keys
print(f'PASS 10 languages, {len(keys)} keys each, 100% coverage, 0 missing')
