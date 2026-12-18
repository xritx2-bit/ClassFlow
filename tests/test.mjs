import {open,run} from './db.mjs'
import assert from 'node:assert/strict'
const db=await open()
const sql=(u,q,...args)=>run(db,u,q,args)
const call=(u,f,a,p)=>sql(u,'select '+f+'($1,$2)',a,JSON.stringify(p))
assert.equal((await sql(1,'select * from subjects')).length,4)
assert.equal((await sql(5,'select * from subjects')).length,1)
assert.equal((await sql(6,'select id from members')).length,0)
await assert.rejects(call(1,'manage','member',{role:'admin'}))
await assert.rejects(call(3,'manage','enroll',{subject:5,id:1}))
await assert.rejects(sql(1,"update members set role='admin'"))
console.log('Identity and tenancy passed')
