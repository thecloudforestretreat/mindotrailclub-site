(function(){
 'use strict';
 const ID='G-PM2G0L1TH1',key='mtc_analytics_consent_v1',es=document.documentElement.lang==='es';
 const live=['mindotrailclub.com','www.mindotrailclub.com'].includes(location.hostname);
 window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};
 gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 let loaded=false,choice=null;try{choice=localStorage.getItem(key);}catch(_){}
 const params=new URLSearchParams(location.search);
 // Keep a QA visit isolated through language changes, navigation and token cleanup.
 let qa=params.has('qa')||/^qa(?:_|$)|_qa(?:_|$)/i.test(params.get('utm_campaign')||'');
 try{
   if(qa)sessionStorage.setItem('mtc_qa_session','1');
   qa=qa||sessionStorage.getItem('mtc_qa_session')==='1';
 }catch(_){}
 window.mtcQA=qa;
 window.mtcAnalyticsAllowed=()=>live&&!qa&&!navigator.globalPrivacyControl&&choice==='granted';
 const safeLocation=location.origin+(qa?'/qa/audience/':location.pathname);
 function start(){if(!live||qa||navigator.globalPrivacyControl)return;window['ga-disable-'+ID]=false;gtag('consent','update',{analytics_storage:'granted'});if(loaded)return;loaded=true;gtag('js',new Date());gtag('set',{page_location:safeLocation,page_referrer:document.referrer.startsWith('https://')?new URL(document.referrer).origin:''});
 const cfg={send_page_view:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:safeLocation,page_language:es?'es':'en'};
 const q=params,campaign={};['source','medium','campaign','content'].forEach(k=>{const v=q.get('utm_'+k);if(v&&/^[a-z0-9_-]{1,48}$/i.test(v)&&!(/\d{7}/.test(v)))campaign[k]=v;});if(campaign.source){cfg.campaign_source=campaign.source;if(campaign.medium)cfg.campaign_medium=campaign.medium;if(campaign.campaign)cfg.campaign_name=campaign.campaign;if(campaign.content)cfg.campaign_content=campaign.content;}
 gtag('config',ID,cfg);const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);}
 function select(value){if(navigator.globalPrivacyControl)value='denied';choice=value;try{localStorage.setItem(key,value);}catch(_){}window.dispatchEvent(new Event('mtc-consent'));document.getElementById('analytics-choice')?.remove();if(value==='granted')start();else{window['ga-disable-'+ID]=true;gtag('consent','update',{analytics_storage:'denied'});document.cookie.split(';').map(c=>c.split('=')[0].trim()).filter(n=>n==='_ga'||n.startsWith('_ga_')).forEach(n=>{['',';domain=.mindotrailclub.com'].forEach(d=>{document.cookie=n+'=;Max-Age=0;path=/'+d;});});}}
 function show(){if(document.getElementById('analytics-choice'))return;const panel=document.createElement('section');panel.id='analytics-choice';panel.className='analyticsChoice';panel.setAttribute('aria-label',es?'Preferencias de analítica':'Analytics preferences');const p=document.createElement('p');p.textContent=es?'¿Nos permites usar Google Analytics para entender las visitas y mejorar el club? Es opcional. No enviamos tus mensajes de WhatsApp a Google.':'May we use Google Analytics to understand visits and improve the club? It is optional. We do not send your WhatsApp messages to Google.';panel.appendChild(p);[['granted',es?'Aceptar analítica':'Allow analytics'],['denied',es?'Continuar sin analítica':'Continue without analytics']].forEach(([v,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>select(v));panel.appendChild(b);});if(document.querySelector('#updates'))document.querySelector('main').after(panel);else document.body.appendChild(panel);}
 const settings=document.createElement('button');settings.className='analyticsSettings';settings.type='button';settings.textContent=es?'Preferencias de analítica':'Analytics preferences';settings.addEventListener('click',show);document.querySelector('.siteFooter .wrap')?.appendChild(settings);
 if(navigator.globalPrivacyControl)select('denied');else if(choice==='granted')start();else if(choice!=='denied')show();
 document.addEventListener('click',e=>{
   const a=e.target.closest('a');
   if(!a||!window.mtcAnalyticsAllowed())return;
   const u=new URL(a.href,location.href);
   const whatsapp=u.hostname==='wa.me';
   const partner=u.hostname==='experienceecuador.com';
   const event=whatsapp?(a.classList.contains('clubShare')?'whatsapp_share_click':'whatsapp_contact_click'):
     partner?'outbound_partner_click':a.dataset.analyticsEvent;
   if(!event)return;
   const placement=a.dataset.analyticsLocation||(a.closest('footer')?'footer':'signup');
   const label=a.dataset.analyticsLabel||(partner?'Experience Ecuador':'WhatsApp');
   // Never include message text, telephone paths, campaign queries or confirmation keys.
   gtag('event',event,{send_to:ID,page_language:es?'es':'en',page_path:location.pathname,
     cta_label:label,cta_location:placement,link_url:whatsapp?u.origin+'/':u.origin+u.pathname});
 },true);
})();
