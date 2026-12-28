const labels = {
  en:{walk:'Walks',run:'Trail runs',events:'Club events'},
  es:{walk:'Caminatas',run:'Correr por senderos',events:'Eventos del club'}
}
function escapeHtml(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
}

export function compose(kind, contact, link) {
  const admin=kind==='admin'
  const es=!admin && contact.language==='es'
  const t=(en,sp)=>es?sp:en
  const name=contact.first_name+' '+contact.last_name
  const interests=JSON.parse(contact.interests).map(x=>labels[es?'es':'en'][x]).join(', ')||t('All outings and events','Todas las salidas y eventos')
  let subject,lines,cta
  if(admin){
    subject='Mindo Trail Club · Outing updates confirmed'
    lines=['A subscriber confirmed their email for outing updates.',
      'Name: '+name,'Email: '+contact.email,'Phone: '+contact.country_code+' '+contact.phone_number,
      'Language: '+contact.language.toUpperCase(),'Interests: '+interests,'Reference: '+contact.id]
    cta='Open the club subscriber list'
  }else{
    const greeting=t('Hi '+contact.first_name+',','Hola, '+contact.first_name+'!')
    if(kind==='verify'){
      subject=t('Confirm your Mindo Trail Club updates','Confirma tus avisos de Mindo Trail Club')
      lines=[greeting,t('Please confirm your email within 24 hours to get news about outings and events in Mindo.','Confirma tu correo en las próximas 24 horas para recibir avisos sobre salidas y eventos en Mindo.'),
        t('If you didn’t request these emails, you can ignore this message.','Si no solicitaste estos avisos, puedes ignorar este mensaje.')]
      cta=t('Confirm my email','Confirmar mi correo')
    }else{
      subject=t('You’re on the Mindo Trail Club list','Ya estás en la lista de Mindo Trail Club')
      lines=[greeting,t('Thanks for confirming! We’ll email you when we have an outing or event to share.','¡Gracias por confirmar! Te escribiremos cuando tengamos una salida o un evento para compartir.'),
        t('Your interests: ','Tus intereses: ')+interests,
        t('You can decide whether to join each time we announce a date.','Tú decides si quieres participar cada vez que anunciemos una fecha.')]
      cta=t('Unsubscribe','Cancelar suscripción')
    }
  }
  const sign=t('See you on the trail,','Nos vemos en el sendero,')
  const team=t('The Mindo Trail Club team','El equipo de Mindo Trail Club')
  const site='https://mindotrailclub.com/'+(es?'es/':'')
  const text=lines.join('\n\n')+'\n\n'+cta+'\n'+link+'\n\n'+sign+'\n'+team+'\nMindo, Ecuador\n'+site
  const html=`<!doctype html><html lang="${es?'es':'en'}"><body style="margin:0;background:#f6f3e9;padding:20px 10px">
  <div style="font:16px/1.55 Arial,sans-serif;max-width:520px;margin:auto;padding:26px;background:#fff;border-radius:14px;color:#143c25;border-top:5px solid #164325">
  <strong style="color:#ac4408;font-size:12px;letter-spacing:1.4px">MINDO TRAIL CLUB</strong>
  <h1 style="font-size:24px;line-height:1.16;margin:16px 0">${escapeHtml(subject)}</h1>
  ${lines.map(s=>'<p style="overflow-wrap:anywhere;margin:10px 0">'+escapeHtml(s)+'</p>').join('')}
  <a style="display:inline-block;color:${kind==='welcome'?'#123f25':'white'};background:${kind==='welcome'?'#eef5e4':'#123f25'};padding:12px 17px;border-radius:7px;font-weight:bold;text-decoration:none;margin:12px 0" href="${escapeHtml(link)}">${cta}</a>
  <div style="border-top:1px solid #cfdbcb;margin-top:12px;padding-top:16px;font-size:14px">${sign}
  <table role="presentation" style="margin-top:8px"><tr><td style="padding-right:10px"><img alt="" width="56" height="56" src="https://mindotrailclub.com/assets/images/mindo-trail-club-logo.png"></td>
  <td style="font:14px/1.5 Arial,sans-serif;color:#123f25"><strong>${team}</strong><br>Mindo, Ecuador<br><a style="color:#123f25" href="${site}">mindotrailclub.com</a></td></tr></table></div></div></body></html>`
  return {subject,text,html}
}

export async function sendMail(env,kind,contact,link,id,test){
  const recipient=kind==='admin'?env.UPDATES_ADMIN:contact.email
  if (test && !recipient.endsWith('@example.com'))throw Error('Preview inbox required')
  const {subject,html,text}=compose(kind,contact,link)
  const message={
    sender:{name:'Mindo Trail Club', email:test?'updates@example.com':'info@mindobirdwatching.com'},
    replyTo:{name:'Mindo Trail Club',email:env.UPDATES_ADMIN},
    to:[{email:recipient}],subject,htmlContent:html,textContent:text,
    tags:['mtc-outings',kind],headers:{'X-Mailin-custom':'mtc-message:'+kind+'-'+id}
  }
  const result=await fetch(test?'http://127.0.0.1:8816/mail':'https://api.brevo.com/v3/smtp/email',{
    method:'POST',headers:{'Content-Type':'application/json','api-key':env.BREVO_API_KEY},
    body:JSON.stringify(message),signal:AbortSignal.timeout(8000)
  })
  if(!result.ok || !(await result.json()).messageId)throw Error('Email not accepted')
}

export async function notify(env,id,test){
  const db=env.MTC_SUBSCRIBERS
  const contact=await db.prepare("SELECT * FROM mtc_subscribers WHERE notification_id=? AND status='confirmed'").bind(id).first()
  if(!contact)return
  const base=test?'http://127.0.0.1:8815':'https://mindotrailclub.com'
  const path=contact.language==='es'?'/es/unete/':'/join/'
  const tasks=[['welcome','user_delivery',base+path+'#unsubscribe='+contact.unsubscribe_key],
    ['admin','admin_delivery','https://admin.mindobirdwatching.com/outing-updates/']]
  await Promise.all(tasks.map(async ([kind,field,link])=>{
    if(contact[field]==='accepted')return
    let outcome='failed'
    try{
      await sendMail(env,kind,contact,link,id,test)
      outcome='accepted'
    }catch{console.error('Outing email unavailable',kind)}
    await db.prepare('UPDATE mtc_subscribers SET '+field+'=? WHERE notification_id=? AND status=\'confirmed\'').bind(outcome,id).run()
  }))
}
