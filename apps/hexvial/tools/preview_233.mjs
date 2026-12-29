import fs from 'node:fs'
import {launch,qa,fingerprint} from './browser_233.mjs'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
const cli=spawn('../../.233-agent/233',['preview','dist/g15-hexvial-233.zip','--port','0','--orientation','auto'],{env:{...process.env,ARK_MANIFEST:'../../publish.json'},stdio:['ignore','pipe','inherit']})
const browser=await launch()
const report={...fingerprint(),checks:[]}
try{
  let log=''
  for await(const chunk of cli.stdout){
    log+=chunk
    if(log.includes('preview-mode=')) break
  }
  assert.match(log,/preview=ok/)
  fs.writeFileSync(qa+'preview.log',log)
  const page=await browser.newPage({viewport:{width:1340,height:1270},hasTouch:true})
  await page.goto(log.match(/preview-url=(.*)/)[1])
  const game=page.frameLocator('iframe')
  async function inspect(name){
    await page.locator('#check').click()
    const data=await page.evaluate(()=>window.__233PreviewReport)
    const box=await game.locator('main').evaluate(el=>el.getBoundingClientRect().toJSON())
    console.log(name,data.viewport,'unsafe',data.unsafeControls.length,data.unsafeTexts.length)
    const textY=await game.locator('.coach strong,.coach header b').evaluateAll(els=>els.map(el=>{
      const range=document.createRange()
      range.selectNodeContents(el)
      return [el.textContent,range.getBoundingClientRect().top]
    }))
    report.checks.push({name,data,box,textY})
    await page.locator('.device').screenshot({path:qa+'preview-'+name+'.png'})
  }
  await game.locator('.play').waitFor()
  await inspect('home')
  await game.locator('.play').tap()
  await game.locator('.press').waitFor()
  await inspect('pact')
  await game.locator('.press').tap()
  await game.locator('.mixNow').waitFor()
  await inspect('rack')
  await game.locator('.mixNow').tap()
  await game.locator('.tray .spot').waitFor()
  await inspect('battle')
  await page.locator('[value="landscape"]').check()
  await game.locator('.wide .game').waitFor({timeout:5000})
  await inspect('wide')
  report.passed=report.checks.every(({data})=>!data.horizontalOverflow && !data.unsafeControls.length && !data.unsafeTexts.length && !data.notes.length)
  assert.equal(report.passed,true)
}finally{
  fs.writeFileSync(qa+'preview.json',JSON.stringify(report,null,2))
  cli.kill('SIGINT')
  await browser.close()
}
