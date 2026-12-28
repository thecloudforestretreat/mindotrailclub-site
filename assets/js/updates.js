(() => {
  'use strict';
  const es=document.documentElement.lang==='es'
  const t=(en,sp)=>es?sp:en
  const form=document.querySelector('#updates')
  const storage='mtc_updates_touches_v1'
  const consent=()=> {
    try {return !window.mtcQA && !navigator.globalPrivacyControl && localStorage.getItem('mtc_analytics_consent_v1')==='granted' && !new URLSearchParams(location.search).has('qa')}
    catch{return false}
  }
  const params=new URLSearchParams(location.search)
  const origins={
    'google.com':'google','google.com.ec':'google','bing.com':'bing','duckduckgo.com':'duckduckgo','search.yahoo.com':'yahoo',
    'chatgpt.com':'chatgpt','chat.openai.com':'chatgpt','claude.ai':'claude','perplexity.ai':'perplexity','gemini.google.com':'gemini','copilot.microsoft.com':'copilot',
    'instagram.com':'instagram','facebook.com':'facebook','tiktok.com':'tiktok','youtube.com':'youtube','x.com':'x','t.co':'x','wa.me':'whatsapp','whatsapp.com':'whatsapp',
    'mindobirdwatching.com':'mindobirdwatching','experienceecuador.com':'experienceecuador'
  }
  function capture(){
    try {
      if(!consent()){sessionStorage.removeItem(storage);sessionStorage.removeItem('mtc_placement');return {}}
      const saved=JSON.parse(sessionStorage.getItem(storage)||'{}')
      const ref=document.referrer?new URL(document.referrer).hostname:''
      const internal=[location.hostname,'www.mindotrailclub.com','mindotrailclub.com'].includes(ref)
      const matched=Object.keys(origins).sort((a,b)=>b.length-a.length).find(k=>ref===k||ref.endsWith('.'+k))
      const channel=origins[matched]
      const safe=k=>/^[a-z0-9_-]{1,48}$/i.test(params.get(k)||'')&&!/\d{7}/.test(params.get(k))?params.get(k):null
      const utm=safe('utm_source')
      if(!saved.firstSource||utm||(ref&&!internal)){
        sessionStorage.removeItem('mtc_placement')
        const touch={source:utm||channel||(ref?'unknown':'direct'),
          medium:utm?safe('utm_medium')||'unknown':!channel?'unknown':
          ['chatgpt','claude','perplexity','gemini','copilot'].includes(channel)?'ai':
          ['google','bing','duckduckgo','yahoo'].includes(channel)?'organic':
          ['mindobirdwatching','experienceecuador'].includes(channel)?'referral':'social',
          campaign:safe('utm_campaign'),landing:(es?'es_':'en_')+(form?'updates':'home')}
        saved.firstSource ||= touch
        saved.latestSource=touch
      }
      sessionStorage.setItem(storage,JSON.stringify(saved))
      return saved
    } catch{return {}}
  }
  capture()
  window.addEventListener('mtc-consent',capture)
  document.addEventListener('click',e=>{
    const location=e.target.closest('[data-analytics-label="Outing updates"]')?.dataset.analyticsLocation
    if(location && consent())try{sessionStorage.setItem('mtc_placement',location)}catch{}
  },true)
  if(!form)return
  const button=form.querySelector('button'),message=document.querySelector('#message')
  const status=(s,cls='')=>{message.className=cls;message.textContent=s}
  const fail=t('We couldn’t send the email. Please try again.','No pudimos enviar el correo. Vuelve a intentarlo.')
  const challengeError=t('Verification failed. Reload this page and try again.','Falló la verificación. Vuelve a cargar la página e inténtalo de nuevo.')
  const api=async (action,body)=>{
    const r=await fetch('/api/updates/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(24000)})
    return r
  }
  function track(event,originalPlacement,signupLanguage){
    if(!consent()||!window.mtcAnalyticsAllowed?.())return
    let placement='direct'
    try{placement=sessionStorage.getItem('mtc_placement')||placement}catch{}
    if(originalPlacement)placement=originalPlacement
    if(!['hero','header','interest'].includes(placement))placement='direct'
    window.gtag?.('event',event,{page_language:es?'es':'en',signup_language:signupLanguage==='es'||signupLanguage==='en'?signupLanguage:(es?'es':'en'),cta_location:placement})
  }
  function done(s){
    form.replaceChildren(message)
    status(s,'done')
    message.focus()
  }
  const action=location.hash.match(/^#(confirm|unsubscribe)=([0-9a-f]{64})$/)
  window.addEventListener('hashchange',()=>{
    if(/^#(confirm|unsubscribe)=([0-9a-f]{64})$/.test(location.hash))location.reload()
  })
  if(action){
    const confirm=action[1]==='confirm'
    history.replaceState(null,'',location.pathname)
    document.querySelector('#form-title').textContent=confirm?t('Confirm your email','Confirma tu correo'):t('Unsubscribe','Cancelar suscripción')
    document.querySelector('.intro').textContent=confirm?t('Confirm to receive outing emails from Mindo Trail Club.','Confirma para recibir los avisos de Mindo Trail Club.'):t('Stop receiving outing emails from Mindo Trail Club.','Deja de recibir avisos de Mindo Trail Club.')
    form.replaceChildren(button,message)
    status('')
    button.textContent=confirm?t('Confirm updates','Confirmar suscripción'):t('Unsubscribe','Cancelar suscripción')
    button.disabled=false
    form.onsubmit=async e=>{
      e.preventDefault()
      if(button.disabled)return
      button.disabled=true
      try{
        const r=await api(action[1],{token:action[2]})
        if(r.status===410){done(t('This link has expired or was already used. Request a new email if needed.','Este enlace caducó o ya se usó. Si hace falta, solicita otro correo.'));return}
        if(!r.ok)throw Error()
        if(confirm){
          const result=await r.json().catch(()=>null)
          if(result?.ok===true && result.measure===true)track('outing_update_confirmed',result.placement,result.language)
        }
        done(confirm?t('You’re on the list! We’ll email you when the next outing is confirmed.','¡Listo! Te avisaremos por correo cuando se confirme la próxima salida.'):t('You’re unsubscribed.','Cancelaste tu suscripción.'))
      }catch{status(t('Please try again.','Vuelve a intentarlo.'),'error');button.disabled=false}
    }
    return
  }
  let widget,token='',busy=false
  function setup(){
    fetch('/api/updates/config',{cache:'no-store'}).then(async r=>{
      if(!r.ok)throw Error()
      const config=await r.json()
      if(config.reviewOnly){
        for(const el of form.elements)el.disabled=true
        const note=t('Staging preview. Signup is disabled here.','Vista previa. La suscripción está desactivada aquí.')
        status(note)
        const notice=document.createElement('p')
        notice.className='verificationNote'
        notice.textContent=note
        document.querySelector('.intro').after(notice)
        return
      }
      if(config.test)status(t('Preview only. Use an address ending in @example.com. No email leaves this test.','Vista previa. Usa una dirección que termine en @example.com. No se enviarán correos reales.'))
      const script=document.createElement('script')
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.onerror=()=>status(challengeError,'error')
      script.onload=()=>{
        widget=turnstile.render('#challenge',{sitekey:config.siteKey,action:'outing_updates',language:es?'es':'en',size:document.querySelector('#challenge').clientWidth<300?'compact':'flexible',appearance:'always',
          callback:v=>{
            if(config.test && !document.querySelector('.verificationNote')){
              const note=document.createElement('p')
              note.className='verificationNote'
              note.textContent=t('Turnstile test passed','Verificación de prueba de Turnstile completada')
              document.querySelector('#challenge').after(note)
            }
            token=v;button.disabled=busy;if(message.textContent===challengeError&&!busy)status('')},
          'expired-callback':()=>{document.querySelector('.verificationNote')?.remove();token='';button.disabled=true;turnstile.reset(widget)},
          'error-callback':()=>{document.querySelector('.verificationNote')?.remove();token='';button.disabled=true;status(challengeError,'error');return true}})
      }
      document.head.appendChild(script)
    }).catch(()=>status(t('Signup is temporarily unavailable. Please try again later.','La suscripción no está disponible en este momento. Inténtalo más tarde.'),'error'))
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(busy||!token)return
    const phone=form.elements.phone
    const code=form.elements.country.value.replace('+','')
    const digits=phone.value.replace(/[ ()-]/g,'')
    const error=t('Check the country code and phone number. Enter the country code only once.','Revisa el código de país y el número de teléfono. Escribe el código una sola vez.')
    if(!/^[0-9]{6,14}$/.test(digits)||/^0+$/.test(digits)||code.length+digits.length>15){
      phone.setCustomValidity(error)
      phone.reportValidity()
      return
    }
    busy=true
    button.disabled=true
    const f=new FormData(form)
    status(t('Sending…','Enviando…'))
    try{
      const touches=capture()
      try{if(touches.latestSource)touches.latestSource.placement=sessionStorage.getItem('mtc_placement')||'direct'}catch{}
      const r=await api('signup',{email:f.get('email'),first:f.get('first'),last:f.get('last'),country:f.get('country'),phone:f.get('phone'),language:f.get('language'),interests:f.getAll('interests'),consent:f.has('consent'),token,analytics:consent(),...touches})
      if(!r.ok){
        status(r.status===400?t('Check your name, email and phone number.','Revisa tu nombre, correo y teléfono.'):r.status===422?t('Use an @example.com address for this preview.','Usa una dirección @example.com para esta prueba.'):r.status===403?challengeError:fail,'error')
      }else{
        if((await r.json().catch(()=>null))?.ok===true)track('outing_update_request')
        done(t('Check your inbox. Open the email and confirm within 24 hours to receive updates.','Revisa tu correo. Abre el mensaje y confirma tu suscripción en las próximas 24 horas.'))
        return
      }
    }catch{status(fail,'error')}
    busy=false
    token=''
    document.querySelector(".verificationNote")?.remove();turnstile.reset(widget)
  }
  form.addEventListener('input',()=>form.elements.phone.setCustomValidity(''))
  setup()
})()
