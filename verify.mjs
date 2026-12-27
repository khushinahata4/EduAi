import app from './dist/server/index.js'
import assert from 'node:assert/strict'
const db=new Map()
const env={BUCKET:{get:k=>db.get(k),delete:k=>db.delete(k),list:()=>({objects:[]}),put(k,body,o){
if(o?.onlyIf?.etagDoesNotMatch==='*'&&db.has(k))return null
db.set(k,{body,json:()=>JSON.parse(body),etag:crypto.randomUUID()});return {}
}}}
const call=(path,name='',token='',method='GET',body)=>app.fetch(new Request('https://example.org/api/'+path,{method,body,headers:{'x-edu':'1','x-account':name,'x-edu-session':token}}),env)
const auth=async(name,mode='signup',password='1'.repeat(64))=>call(mode,'','','POST',JSON.stringify({name,password}))
let a=(await (await auth('first')).json()).token,b=(await (await auth('second')).json()).token
assert.equal((await auth('first')).status,409)
assert.equal((await auth('first','login','0'.repeat(64))).status,401)
assert.equal((await (await call('me')).json()).user,undefined)
for(const path of ['state','pdf/52']){
assert.equal((await call(path,'first',a,'PUT','{}')).status,200)
assert.equal((await call(path)).status,401)
assert.equal((await call(path,'first',b)).status,401)
assert.equal((await call(path,'second',b)).status,404)
assert.equal((await call(path,'second',b,'DELETE')).status,200)
assert.equal(await (await call(path,'first',a)).text(),'{}')
}
await call('logout','first',a,'POST')
assert.equal((await call('state','first',a)).status,401)
let t=(await (await auth('first','login')).json()).token
assert.equal((await call('pdf/52','first',t)).status,200)
console.log('Passed account and file checks')
const ask=payload=>call('ai','first',t,'POST',JSON.stringify(payload))
assert.equal((await call('ai','','','POST','{}')).status,401)
assert.equal((await ask({})).status,503)
env.GEMINI_API_KEY='mock-only'
let count=0
globalThis.fetch=async(url,opt)=>{
 assert.equal(opt.headers['x-goog-api-key'],env.GEMINI_API_KEY)
 assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'))
 count++
 return Response.json({ok:true})
}
assert.equal((await ask({task:'invalid'})).status,400)
assert.equal((await ask({task:'guide',parts:[{inlineData:{data:'JVBERi0='}}]})).status,200)
assert.equal((await ask({task:'answer',parts:[{text:'lesson'}],topic:'why?',context:''})).status,200)
const job={task:'video',topic:'light',context:'optics'}
assert.equal((await ask(job)).status,200)
assert.equal((await ask(job)).status,429)
assert.equal(count,3)
assert.ok(!(await (await call('me','first',t)).text()).includes(env.GEMINI_API_KEY))
console.log('Passed AI checks')
