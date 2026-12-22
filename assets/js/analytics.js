(function(){
 'use strict';
 const ID='G-PM2G0L1TH1',key='mtc_analytics_consent_v1',es=document.documentElement.lang==='es';
 if(!['mindotrailclub.com','www.mindotrailclub.com'].includes(location.hostname))return;
 window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};
 gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 let loaded=false,choice=null;try{choice=localStorage.getItem(key);}catch(_){}
 const qa=new URLSearchParams(location.search).get('qa')==='audience';
 const safeLocation=location.origin+(qa?'/qa/audience/':location.pathname);
 function start(){window['ga-disable-'+ID]=false;gtag('consent','update',{analytics_storage:'granted'});if(loaded)return;loaded=true;gtag('js',new Date());gtag('set',{page_location:safeLocation,page_referrer:document.referrer?new URL(document.referrer).origin:''});
 const cfg={send_page_view:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:safeLocation,page_language:es?'es':'en'};if(qa){cfg.page_path='/qa/audience/';cfg.debug_mode=true;cfg.traffic_type='internal';}
 const q=new URLSearchParams(location.search),campaign={};['source','medium','campaign','term','content'].forEach(k=>{const v=q.get('utm_'+k);if(v&&v.length<=100&&!/[@\r\n]/.test(v))campaign[k]=v;});if(Object.keys(campaign).length)cfg.campaign=campaign;
 gtag('config',ID,cfg);const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);}
 function select(value){choice=value;try{localStorage.setItem(key,value);}catch(_){}document.getElementById('analytics-choice')?.remove();if(value==='granted')start();else{window['ga-disable-'+ID]=true;gtag('consent','update',{analytics_storage:'denied'});document.cookie.split(';').map(c=>c.split('=')[0].trim()).filter(n=>n==='_ga'||n.startsWith('_ga_')).forEach(n=>{['',';domain=.mindotrailclub.com'].forEach(d=>{document.cookie=n+'=;Max-Age=0;path=/'+d;});});}}
 function show(){if(document.getElementById('analytics-choice'))return;const panel=document.createElement('section');panel.id='analytics-choice';panel.className='analyticsChoice';panel.setAttribute('aria-label',es?'Preferencias de analítica':'Analytics preferences');const p=document.createElement('p');p.textContent=es?'¿Nos permites usar Google Analytics para entender las visitas y mejorar el club? Es opcional. No enviamos tus mensajes de WhatsApp a Google.':'May we use Google Analytics to understand visits and improve the club? It is optional. We do not send your WhatsApp messages to Google.';panel.appendChild(p);[['granted',es?'Aceptar analítica':'Allow analytics'],['denied',es?'Continuar sin analítica':'Continue without analytics']].forEach(([v,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>select(v));panel.appendChild(b);});document.body.appendChild(panel);}
 const settings=document.createElement('button');settings.className='analyticsSettings';settings.type='button';settings.textContent=es?'Preferencias de analítica':'Analytics preferences';settings.addEventListener('click',show);document.querySelector('.siteFooter .wrap')?.appendChild(settings);
 if(choice==='granted')start();else if(choice!=='denied')show();
 document.addEventListener('click',e=>{const a=e.target.closest('[data-analytics-event]');if(!a||choice!=='granted')return;let href='';try{const u=new URL(a.href,location.href);href=u.origin+u.pathname;}catch(_){}gtag('event',a.dataset.analyticsEvent,{send_to:ID,page_language:es?'es':'en',page_path:location.pathname,cta_label:a.dataset.analyticsLabel||'',cta_location:a.dataset.analyticsLocation||'',link_url:href});},true);
})();
