(()=>{
  'use strict';

  // Consistent, accessible business contact across marketing pages and assessment.
  const phoneHref='tel:+18006179586';
  const phoneText='(800) 617-9586';
  const contactLink=(cls)=>{const a=document.createElement('a');a.className=cls;a.href=phoneHref;a.textContent='Call '+phoneText;a.setAttribute('aria-label','Call ClarityGrid at '+phoneText);return a;};
  const siteHeader=document.querySelector('header.nav-wrap, header.page-nav');
  if(siteHeader&&!siteHeader.querySelector('.cg-header-phone')){
    const anchor=siteHeader.querySelector('.brand-logo, .page-brand');
    const link=contactLink('cg-header-phone');
    if(anchor)anchor.insertAdjacentElement('afterend',link);else siteHeader.appendChild(link);
  }
  const assessment=document.querySelector('#consultation');
  if(assessment&&!assessment.querySelector('.cg-assessment-phone')){
    const line=document.createElement('p');line.className='cg-assessment-contact';line.append('Questions about your assessment? ');line.appendChild(contactLink('cg-assessment-phone'));(assessment.querySelector('.contact-intro')||assessment).appendChild(line);
  }
  const footer=document.querySelector('body > footer, footer');
  if(footer&&!footer.querySelector('a[href="tel:+18006179586"]')){
    const line=document.createElement('p');line.className='cg-footer-contact';line.appendChild(contactLink('cg-footer-phone'));footer.insertBefore(line,footer.firstChild);
  }

  const bookingUrl='https://claritygridaccountingadvisory.zohobookings.com/portal-embed#/5012580000000035009';
  const privacyUrl='/privacy/';
  const consentKey='claritygrid-visitor-tools-consent-v2';
  // Optional GA4: no Google script or event before explicit consent.
  const measurementId='G-565TC1HNTR';
  let analyticsAllowed=false;
  let analyticsLoaded=false;
  const cleanLocation=()=>window.location.origin+window.location.pathname;
  const eventAllowlist=new Set(['assessment_start','assessment_complete','phone_click','email_click','consultation_form_open','consultation_calendar_open','energy_quote_open','energy_intake_open']);
  const track=name=>{
    if(!analyticsAllowed||!analyticsLoaded||!eventAllowlist.has(name))return;
    window.gtag('event',name,{page_location:cleanLocation(),page_referrer:''});
  };
  window.cgAnalyticsTrack=track;
  const loadAnalytics=()=>{
    analyticsAllowed=true;
    window['ga-disable-'+measurementId]=false;
    if(analyticsLoaded)return;
    analyticsLoaded=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    window.gtag('consent','update',{analytics_storage:'granted'});
    window.gtag('js',new Date());
    window.gtag('config',measurementId,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:cleanLocation(),page_referrer:''});
    window.gtag('event','page_view',{page_location:cleanLocation(),page_referrer:''});
    const tag=document.createElement('script');
    tag.async=true;
    tag.src='https://www.googletagmanager.com/gtag/js?id='+measurementId;
    document.head.appendChild(tag);
  };
  const stopAnalytics=()=>{
    analyticsAllowed=false;
    window['ga-disable-'+measurementId]=true;
    if(analyticsLoaded)window.gtag('consent','update',{analytics_storage:'denied'});
    for(const cookie of document.cookie.split(';')){
      const name=cookie.split('=')[0].trim();
      if(!/^_ga(?:_|$)/.test(name))continue;
      for(const domain of ['',window.location.hostname,'.claritygridaccounting.com']){
        document.cookie=name+'=; Max-Age=0; path=/'+(domain?'; domain='+domain:'')+'; Secure; SameSite=Lax';
      }
    }
  };
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[href]');
    if(!link)return;
    const href=link.getAttribute('href')||'';
    if(href.startsWith('tel:'))track('phone_click');
    else if(href.startsWith('mailto:'))track('email_click');
    else if(href.startsWith('https://form.jotform.com/262977568063068'))track('consultation_form_open');
    else if(href.startsWith('https://form.jotform.com/262891329339064'))track('energy_quote_open');
    else if(href.startsWith('https://form.jotform.com/262890751156059'))track('energy_intake_open');
  });

  // Only enabled on the protected preview alias. Use only with the hidden Schedule field and authenticated verifier.
  const previewOrigin='https://cg-verify.claritygrid-accounting.pages.dev';
  const channels={'262977568063068':'consultation_request','262891329339064':'energy_quote_submit','262890751156059':'energy_intake_submit'};
  const active=new Map();
  const eligible=()=>{try{return location.origin===previewOrigin&&analyticsAllowed&&analyticsLoaded&&localStorage.getItem(consentKey)==='accepted'}catch{return false}};
  const request=async({ref,proof,kind},op)=>fetch('/api/conversion',{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({op,ref,proof,kind,consent:op!=='cancel'&&eligible()})});
  // Keep only expiring, opaque verification data in the initiating tab.
  const pendingKey='cg-pending-v1';
  const persist=()=>{
    try{
      const items=Array.from(active.values(),({ref,proof,kind,until})=>({ref,proof,kind,until}));
      if(items.length&&eligible())sessionStorage.setItem(pendingKey,JSON.stringify(items));
      else sessionStorage.removeItem(pendingKey);
    }catch{} // Continue in memory when storage is unavailable.
  };
  const forget=ref=>{const removed=active.delete(ref);persist();return removed};
  const resume=()=>{
    if(!eligible())return discard();
    try{
      const items=JSON.parse(sessionStorage.getItem(pendingKey)||'[]');
      const now=Date.now(),valid=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
      if(Array.isArray(items))for(const item of items){
        const {ref,proof,kind,until}=item||{};
        if(valid(ref)&&valid(proof)&&ref!==proof&&Number.isSafeInteger(until)&&until>now&&until<=now+1800000&&
          (Object.values(channels).includes(kind)||kind==='consultation_booked')&&!active.has(ref)){
          active.set(ref,{ref,proof,kind,until});
        }
      }
    }catch{}
    persist();
    checkConfirmed();
  };
  const discard=()=>{for(const item of active.values())request(item,'cancel').catch(()=>{});active.clear();persist()};
  // Use the visitor's device zone as an editable contact preference only.
  const prefillZone=raw=>{
    try{
      const url=new URL(raw);
      if(url.origin!=='https://form.jotform.com')return raw;
      const key=url.pathname==='/262891329339064'?'consultationTime':url.pathname==='/262890751156059'?'contactTime':null;
      if(!key||url.searchParams.has(key))return raw;
      const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
      const labels={
        'Eastern (ET)':/^(America\/(New_York|Detroit|Indianapolis|Louisville|Kentucky\/.+|Indiana\/(Indianapolis|Marengo|Petersburg|Vevay|Vincennes|Winamac)))$/,
        'Central (CT)':/^America\/(Chicago|Menominee|North_Dakota\/.+|Indiana\/(Knox|Tell_City))$/,
        'Mountain (MT)':/^America\/(Denver|Boise)$/,
        'Arizona (MST year-round)':/^America\/Phoenix$/,
        'Pacific (PT)':/^America\/Los_Angeles$/,
        'Alaska (AKT)':/^America\/(Anchorage|Juneau|Nome|Sitka|Metlakatla|Yakutat)$/,
        'Hawaii (HST)':/^Pacific\/Honolulu$/,
        'Atlantic (Puerto Rico / USVI)':/^America\/(Puerto_Rico|St_Thomas)$/,
        'Guam / Northern Mariana Islands (ChST)':/^Pacific\/(Guam|Saipan)$/,
        'American Samoa (SST)':/^Pacific\/Pago_Pago$/
      };
      const label=Object.keys(labels).find(k=>labels[k].test(zone));
      if(!label)return raw;
      url.searchParams.set(key,label);
      return url.href.replace(/\+/g,'%20');
    }catch{return raw}
  };
  const register=(raw,book=false)=>{
    if(!book)raw=prefillZone(raw);
    if(!eligible()||(book&&raw!==bookingUrl))return raw;
    try{
      const url=new URL(raw);
      const kind=book&&raw===bookingUrl?'consultation_booked':url.origin==='https://form.jotform.com'?channels[url.pathname.slice(1)]:null;
      if(!book&&!Object.values(channels).includes(kind))return raw;
      const id=()=>crypto.randomUUID().replaceAll('-','');
      const item={kind,ref:id(),proof:id(),until:Date.now()+1800000};
      if(book)url.hash='/5012580000000035045?cgRef='+item.ref;
      else url.searchParams.set('cgref',item.ref);
      active.set(item.ref,item);persist();
      request(item,'start').then(r=>{if(!r.ok)forget(item.ref)}).catch(()=>forget(item.ref));
      return url.href.replace(/\+/g,'%20');
    }catch{return raw}
  };
  window.cgFormURL=raw=>register(raw);
  document.addEventListener('click',e=>{
    const link=e.target.closest?.('a[href]');
    if(!link||e.defaultPrevented)return;
    const original=link.getAttribute('href'),updated=register(original,original===bookingUrl);
    if(updated!==original){link.setAttribute('href',updated);setTimeout(()=>link.setAttribute('href',original),0)}
  });
  const checkConfirmed=async()=>{
    if(!active.size)return;
    if(!eligible())return discard();
    if(document.hidden)return;
    for(const x of active.values()){
      if(x.until<=Date.now()){forget(x.ref);continue}
      if(x.busy)continue;
      x.busy=true;
      try{
        const response=await request(x,'claim');
        if(response.status===200&&response.headers.get('X-CG-Receipt')==='verified'&&forget(x.ref)&&eligible()&&x.until>Date.now()){
          window.gtag('event',x.kind,{page_location:cleanLocation(),page_referrer:''});
        }
      }catch{}finally{x.busy=false}
    }
  };
  if(location.origin===previewOrigin){
    setInterval(checkConfirmed,30000);
    document.addEventListener('visibilitychange',checkConfirmed);
    window.addEventListener('storage',e=>{if((e.key===consentKey||!e.key)&&!eligible()){discard();stopAnalytics()}});
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',checkConfirmed);
  }

  let initialized=false;
  let salesIqLoaded=false;

  const loadSalesIQ=()=>{
    if(salesIqLoaded)return;
    salesIqLoaded=true;
    window.$zoho=window.$zoho||{};
    window.$zoho.salesiq=window.$zoho.salesiq||{ready:function(){}};
    const script=document.createElement('script');
    script.id='zsiqscript';
    script.src='https://salesiq.zoho.com/widget?wc=siq1f4216c0bf057189b097378946c7f1729105b21c13ddb3add1f7322f0ae3d95f54d8d3fbe88bf554502fd5cf5857f4ff';
    script.defer=true;
    document.body.appendChild(script);
  };

  const consentBanner=document.createElement('section');
  consentBanner.className='cg-consent';
  consentBanner.setAttribute('role','dialog');
  consentBanner.setAttribute('aria-modal','false');
  consentBanner.setAttribute('aria-labelledby','cg-consent-title');
  consentBanner.hidden=true;
  consentBanner.innerHTML='<div><strong id="cg-consent-title">Your privacy choices</strong><p>With your permission, ClarityGrid uses Google Analytics for website measurement and Zoho SalesIQ for visitor analytics and live chat. The appointment calendar remains available without analytics consent.</p><a href="'+privacyUrl+'">Read the privacy policy</a></div><div class="cg-consent-actions"><button type="button" data-consent="declined">Use necessary only</button><button class="cg-consent-accept" type="button" data-consent="accepted">Allow chat &amp; analytics</button></div>';
  const privacyChoices=document.createElement('button');
  privacyChoices.type='button';
  privacyChoices.className='cg-privacy-choices';
  privacyChoices.textContent='Privacy choices';

  const syncPrivacyState=()=>document.body.classList.toggle('cg-consent-open',!consentBanner.hidden);
  const setConsent=value=>{
    try{localStorage.setItem(consentKey,value);}catch(error){}
    consentBanner.hidden=true;
    privacyChoices.hidden=false;
    syncPrivacyState();
    if(value==='declined'){discard();stopAnalytics()}
    if(value==='declined'&&(salesIqLoaded||analyticsLoaded)){window.location.reload();return;}
    if(value==='accepted'){loadSalesIQ();loadAnalytics();}
    privacyChoices.focus();
  };
  consentBanner.addEventListener('click',event=>{
    const button=event.target.closest('[data-consent]');
    if(button)setConsent(button.dataset.consent);
  });
  privacyChoices.addEventListener('click',()=>{
    consentBanner.hidden=false;
    privacyChoices.hidden=true;
    syncPrivacyState();
    consentBanner.querySelector('button')?.focus();
  });

  const launch=document.createElement('button');
  launch.type='button';
  launch.className='cg-booking-launch';
  launch.setAttribute('aria-haspopup','dialog');
  launch.setAttribute('aria-controls','cg-booking-dialog');
  launch.innerHTML='<span aria-hidden="true">◷</span><span>Schedule consultation</span>';

  const dialog=document.createElement('dialog');
  dialog.id='cg-booking-dialog';
  dialog.className='cg-booking-dialog';
  dialog.setAttribute('aria-labelledby','cg-booking-title');
  dialog.innerHTML='<div class="cg-booking-shell"><header class="cg-booking-head"><div><p class="cg-booking-kicker">ClarityGrid Accounting &amp; Advisory</p><p class="cg-booking-title" id="cg-booking-title">Choose an available appointment</p></div><button class="cg-booking-close" type="button" aria-label="Close appointment scheduler">×</button></header><div class="cg-booking-body"><div class="cg-booking-status" id="cg-booking-status" role="status"><strong>Loading secure appointment calendar…</strong><span>Select a time that works for you.</span></div><div id="inline-container"></div><p class="cg-booking-fallback">Calendar not displaying? <a href="'+bookingUrl+'" target="_blank" rel="noopener noreferrer">Open Zoho Bookings in a new window</a>.</p></div></div>';

  document.body.append(dialog,launch,consentBanner,privacyChoices);
  let savedConsent='';
  try{savedConsent=localStorage.getItem(consentKey)||'';}catch(error){}
  if(savedConsent==='accepted'){loadSalesIQ();loadAnalytics();}
  else if(savedConsent==='declined')privacyChoices.hidden=false;
  else{consentBanner.hidden=false;privacyChoices.hidden=true;}
  syncPrivacyState();
  const close=dialog.querySelector('.cg-booking-close');
  const status=dialog.querySelector('#cg-booking-status');

  const initialize=()=>{
    if(initialized)return;
    const iframe=document.createElement('iframe');
    iframe.src=register(bookingUrl,true);
    iframe.title='Schedule a ClarityGrid consultation';
    iframe.loading='eager';
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    iframe.style.cssText='display:block;width:100%;height:600px;border:0';
    iframe.addEventListener('load',()=>{status.hidden=true;},{once:true});
    iframe.addEventListener('error',()=>{status.innerHTML='<strong>The embedded calendar could not load.</strong><span>Use the secure new-window link below to schedule.</span>';},{once:true});
    dialog.querySelector('#inline-container').appendChild(iframe);
    initialized=true;
  };

  let bookingTrigger=launch;
  const openBooking=event=>{track('consultation_calendar_open');bookingTrigger=event.currentTarget;dialog.showModal();document.body.classList.add('cg-booking-open');initialize();};
  launch.addEventListener('click',openBooking);
  document.querySelectorAll('[data-open-booking]').forEach(button=>button.addEventListener('click',openBooking));
  const assessmentSection=document.querySelector('#consultation');
  if(assessmentSection&&'IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>document.body.classList.toggle('cg-assessment-visible',entries[0].isIntersecting));
    observer.observe(assessmentSection);
  }
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{document.body.classList.remove('cg-booking-open');bookingTrigger.focus();});
})();

