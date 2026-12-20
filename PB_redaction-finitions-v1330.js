/* PB 13.3 — Complément autonome. Aucun remplacement de l'éditeur natif. */
(function(){
  'use strict';
  const VERSION='13.3';
  if(location.pathname.replace(/\/$/,'')!=='/post'||window.PBRedactionFinitions)return;
  let state='waiting',attempts=0,timer=null;
  const selector='form.pb-writing13[data-pb-writing-template="13.2"]';
  window.PBRedactionFinitions={
    version:VERSION,
    diagnostic(){
      const form=document.querySelector(selector);
      const button=form?.querySelector('.wr13-smiley-toggle');
      return {version:VERSION,state,attempts,base:form?.dataset.wrReady||null,
        CSS:form?getComputedStyle(form).getPropertyValue('--wr13-finishing-version').trim():null,
        smileys:!!button,expanded:button?.getAttribute('aria-expanded')==='true',
        subject:!!form?.querySelector('.wr13-field-row input[name="subject"]'),
        editor:!!form?.querySelector('#text_editor_textarea')};
    }
  };
  function init(){
    const form=document.querySelector(selector);
    if(!form?.dataset.wrReady||!form.querySelector('.wr13-tools'))return false;
    if(form.querySelector('#pb-mail-compose-marker')||form.classList.contains('pb-mail-compose')){state='excluded';return true}
    if(form.dataset.wrFinishing===VERSION){state='ready';return true}
    const tools=form.querySelector('.wr13-tools');
    const smileys=form.querySelector('#postingbox #smiley-box');
    const rows=[];
    for(const name of ['subject','description']){
      const row=form.querySelector('#postingbox input[name="'+name+'"]')?.closest('dl');
      if(row)rows.push(row);
    }
    for(const row of rows){
      row.classList.add('wr13-field-row');
      if(row.querySelector('select[name="topic_color"]'))row.classList.add('wr13-field-color');
    }
    if(smileys){
      const button=document.createElement('button');
      button.type='button';
      button.className='wr13-smiley-toggle';
      button.setAttribute('aria-controls',smileys.id);
      function setExpanded(open){
        form.classList.toggle('wr13-smileys-collapsed',!open);
        button.setAttribute('aria-expanded',String(open));
        button.textContent=open?'Masquer les smileys':'☺ Smileys';
      }
      button.addEventListener('click',()=>setExpanded(button.getAttribute('aria-expanded')!=='true'));
      const before=tools.querySelector('button');
      tools.insertBefore(button,before||null);
      setExpanded(false);
    }
    form.dataset.wrFinishing=VERSION;
    state='ready';
    return true;
  }
  function tick(){
    attempts++;
    try{
      if(init())return;
      if(attempts<120){timer=setTimeout(tick,250);return}
      state='not-applicable-or-timeout';
    }catch(error){state='error';console.error('[PB Finitions 13.3]',error)}
  }
  // Attendre que le formulaire et les scripts natifs soient chargés.
  if(document.readyState==='complete')tick();
  else window.addEventListener('load',tick,{once:true});
})();
