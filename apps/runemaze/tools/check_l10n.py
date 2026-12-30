import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def catalogs():
    a,b=(ROOT/'src/i18n/translations.js').read_text('utf8').split('export const words=')
    return json.loads(a.split('=',1)[1]),json.loads(b)
if __name__=='__main__':
    languages,words=catalogs()
    expected=set('en zh-Hans zh-Hant ja ko de fr es pt-BR it'.split())
    assert set(words)==set(languages)==expected
    keys=set(words['en'])
    for lang,data in words.items():
        assert keys==set(data),(lang,keys^set(data))
        assert all(type(v)==str and v.strip() for v in data.values()),lang
    assert not re.search('[a-zA-Z]',''.join(words['zh-Hans'].values()))
    source='\n'.join(p.read_text('utf8') for p in (ROOT/'src').rglob('*.js'))
    refs=set(re.findall(r"tr\('([\w]+)'\)",source))
    assert not refs-keys,refs-keys
    assert len(keys)>=275
    for id in 'spark solar frost prism arc blade blight beacon railgun caldera tempest cauldron'.split():
        for b in 'AB':assert {id+b,id+b+'fx'}<=keys
    for id in 'wisp banner sapper phantom melt conduct toxic echo meteor surge SPIKED CONDUIT VAULT'.split():
        assert {id,id+'fx'}<=keys
    print(len(words),'languages x',len(keys),'keys, 100% parity')
