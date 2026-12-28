import { sendMail, notify } from '../../outing-mail.mjs'
const headers = {'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex', 'Referrer-Policy':'no-referrer'}
const reply = (status, data = {}) => Response.json({ok:status===200,...data},{status,headers})
const key = () => crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','')
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('')
const production = ['mindotrailclub.com','www.mindotrailclub.com']
const interests = ['walk','run','events']

function source(value) {
  if (!value || typeof value !== 'object') return null
  return Object.fromEntries(['source','medium','campaign','placement','landing'].filter(k =>
    typeof value[k]==='string' && /^[a-z0-9_-]{1,48}$/i.test(value[k]) && !/\d{7}/.test(value[k])
  ).map(k=>[k,value[k]]))
}

async function verify(token, env, host, test) {
  if (typeof token!=='string' || !token || token.length>2048) return false
  const body = new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token})
  const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body,signal:AbortSignal.timeout(9000)
  })
  if (!result.ok) throw Error('Verification unavailable')
  const data = await result.json()
  return data.success===true && (test || (data.hostname===host && data.action==='outing_updates'))
}

async function signup(p,env,url,test,now,allowTracking) {
  const db=env.MTC_SUBSCRIBERS
  const email=typeof p.email==='string'?p.email.trim().toLowerCase():''
  const first=typeof p.first==='string'?p.first.trim():''
  const last=typeof p.last==='string'?p.last.trim():''
  const validName=s=>/\p{L}/u.test(s)&&!/[<>\u0000-\u001f\u007f\u2028\u2029]|https?:|www\.|@/i.test(s)
  const code=typeof p.country==='string'?p.country.trim().replace(/^[+]/,''):''
  const phone=typeof p.phone==='string'&&p.phone.length<=25?p.phone.replace(/[ ()-]/g,''):''
  if(!validName(first)||!validName(last)||first.length>60||last.length>80||
     !/^[1-9][0-9]{0,2}$/.test(code)||!/^\d{6,14}$/.test(phone)||code.length+phone.length>15||/^0+$/.test(phone))return reply(400)
  if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||email.length>254||p.consent!==true||
     !['en','es'].includes(p.language)||
     !Array.isArray(p.interests)||!p.interests.every(x=>interests.includes(x))) return reply(400)
  if(test && !email.endsWith('@example.com'))return reply(422)
  if(!await verify(p.token,env,url.hostname,test))return reply(403)
  const token=key(),hash=await digest(token)
  const preferences={first,last,country:"+"+code,phone,language:p.language,interests:[...new Set(p.interests)],
    analytics:allowTracking,firstSource:allowTracking?source(p.firstSource):null,latestSource:allowTracking?source(p.latestSource):null}
  // A repeat request cannot change active preferences until the recipient confirms.
  const result=await db.prepare(`INSERT INTO mtc_subscribers
    (id,email,created_at,language,status,pending_key,pending_at,pending_data)
    VALUES (?,?,?,?,'pending',?,?,?)
    ON CONFLICT(email) DO UPDATE SET pending_key=excluded.pending_key,pending_at=excluded.pending_at,
      pending_data=excluded.pending_data
    WHERE mtc_subscribers.pending_at IS NULL OR mtc_subscribers.pending_at <= ?`)
    .bind('MTC-'+crypto.randomUUID(),email,now,p.language,hash,now,JSON.stringify(preferences),now-600).run()
  if (result.meta.changes) {
    const path=p.language==='es'?'/es/unete/':'/join/'
    try {
      await sendMail(env,'verify',{email,language:p.language,first_name:first,last_name:last,interests:JSON.stringify(preferences.interests)},url.origin+path+'#confirm='+token,hash,test)
    } catch(error) {
      await db.prepare("UPDATE mtc_subscribers SET pending_key=NULL,pending_at=NULL,pending_data=NULL WHERE pending_key=?").bind(hash).run()
      throw error
    }
  }
  return reply(200)
}

export async function onRequest({request,env}) {
  const url=new URL(request.url), action=url.pathname.split('/').pop()
  const test=['127.0.0.1','localhost'].includes(url.hostname)&&env.LOCAL_QA==='1'
  // Staging is for public layout review only. Never collect customer details there.
  if(url.hostname==='staging.mindotrailclub.com' && url.protocol==='https:' && action==='config' && request.method==='GET')
    return reply(200,{reviewOnly:true})
  if(!test && (!production.includes(url.hostname)||url.protocol!=='https:'))return reply(403)
  if(!env.MTC_SUBSCRIBERS || !env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET ||
    !env.BREVO_API_KEY || (!test && env.UPDATES_ADMIN!=='admin@mindobirdwatching.com') || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.UPDATES_ADMIN||'') || (!test && (env.LOCAL_QA==='1'||/^[123]x0/.test(env.TURNSTILE_SITE_KEY)||/^[123]x0/.test(env.TURNSTILE_SECRET)))) return reply(503)
  if(action==='config' && request.method==='GET')return reply(200,{siteKey:env.TURNSTILE_SITE_KEY,test})
  if(request.method!=='POST')return reply(405)
  if(request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return reply(403)
  if(Number(request.headers.get('Content-Length'))>8192)return reply(413)
  let p
  try{
    const raw=await request.text()
    if(raw.length>8192)return reply(413)
    p=JSON.parse(raw)
    if(!p||typeof p!=='object')return reply(400)
  }catch{return reply(400)}
  const db=env.MTC_SUBSCRIBERS,now=Math.floor(Date.now()/1000)
  try{
    if(action==='signup'){
      if(!test){
        const bucket=Math.floor(now/600)
        const ip=request.headers.get('CF-Connecting-IP')
        if(!ip)return reply(403)
        const bucketId=await digest(env.TURNSTILE_SECRET+'|'+bucket+'|'+ip)
        const used=await db.prepare(`INSERT INTO mtc_limits(bucket_id,window_id,hits) VALUES(?,?,1)
          ON CONFLICT(bucket_id) DO UPDATE SET hits=hits+1 WHERE hits<12`).bind(bucketId,bucket).run()
        if(!used.meta.changes)return reply(429)
      }
      return await signup(p,env,url,test,now,request.headers.get('Sec-GPC')!=='1'&&p.analytics===true)
    }
    if(!['confirm','unsubscribe'].includes(action)||typeof p.token!=='string'||!/^[a-f0-9]{64}$/.test(p.token))return reply(400)
    if(action==='unsubscribe'){
      await db.prepare(`UPDATE mtc_subscribers SET status='unsubscribed', withdrawn_at=?, pending_key=NULL,
        pending_at=NULL,pending_data=NULL,unsubscribe_key=NULL WHERE unsubscribe_key=?`).bind(now,p.token).run()
      return reply(200)
    }
    const hash=await digest(p.token)
    const row=await db.prepare("SELECT pending_data,confirmed_at FROM mtc_subscribers WHERE pending_key=? AND pending_at>?").bind(hash,now-86400).first()
    if(!row)return reply(410)
    const data=JSON.parse(row.pending_data)
    if(!data.last||!data.country||!data.phone)return reply(410)
    const notificationId=crypto.randomUUID()
    const saved=await db.prepare(`UPDATE mtc_subscribers SET status='confirmed',first_name=?,last_name=?,country_code=?,phone_number=?,language=?,interests=?,
      notification_id=?,user_delivery='queued',admin_delivery='queued',
      confirmed_at=?,withdrawn_at=NULL,consent_at=pending_at,consent_version='outing-v2',unsubscribe_key=COALESCE(unsubscribe_key,?),
      first_source=CASE WHEN confirmed_at IS NULL THEN ? ELSE first_source END,latest_source=?,
      pending_key=NULL,pending_at=NULL,pending_data=NULL WHERE pending_key=?`)
      .bind(data.first,data.last,data.country,data.phone,data.language,JSON.stringify(data.interests),notificationId,now,key(),
        data.firstSource?JSON.stringify(data.firstSource):null,data.latestSource?JSON.stringify(data.latestSource):null,hash).run()
    if(!saved.meta.changes)return reply(410)
    // Keep consent durable even when a delivery provider fails.
    await notify(env,notificationId,test).catch(()=>console.error('Outing notification pending'))
    // Do not infer acquisition from the device that opens the email.
    const measure=data.analytics===true && row.confirmed_at===null && request.headers.get('Sec-GPC')!=='1'
    const placement=data.latestSource?.placement
    return reply(200,{measure,language:measure?data.language:null,placement:measure && ['hero','header','interest'].includes(placement)?placement:'direct'})
  }catch{console.error('Outing updates unavailable',action==='signup'?'signup':'subscription');return reply(503)}
}
