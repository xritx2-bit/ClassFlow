import {test,expect} from '@playwright/test'
test('mobile student, staff dashboards and responsive navigation',async({browser})=>{
for(const [role,width] of [['Student',375],['Teacher',1280],['Administrator',1440]] as const){
const p=await browser.newPage({viewport:{width,height:920}})
p.on('pageerror',e=>console.log(e.message))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
await p.goto('/')
await p.getByText(role+' ·',{exact:false}).first().click()
await p.waitForTimeout(3500)
console.log((await p.locator('body').innerText()).slice(0,220))
await expect(p.getByText(/Hello,/)).toBeVisible({timeout:15000})
await p.screenshot({path:'../../work/'+role+'.png'})
for(const name of ['Attendance','Tasks','Groups','Timetable','Materials','Official notices','Notifications',...role==='Administrator'?['Administration']:[]]){
if(width<900)await p.getByLabel('Open menu').click()
await p.locator('aside nav button').filter({hasText:name}).click()
await expect(p.locator('.content h1').first()).toHaveText(name)
expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
}
await p.close()
}
})
