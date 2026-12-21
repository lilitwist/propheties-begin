/* PB 13.2 — Bureau du rôliste. Éditeur, envoi et dés natifs exclusivement. */
(function(){
'use strict';
const VERSION='13.2';
function init(){
 const form=document.querySelector('form[name="post"][data-pb-writing-template="13.2"]');
 if(!form||form.querySelector('#pb-mail-compose-marker')||form.classList.contains('pb-mail-compose')||location.pathname!=='/post'||form.dataset.wrReady)return;
 const q=s=>form.querySelector(s),field=n=>q('[name="'+n+'"]'),params=new URLSearchParams(location.search);
 const mode=field('mode')?.value||params.get('mode')||'';
 if(!['newtopic','reply','quote','editpost'].includes(mode))return;
 const textarea=q('#text_editor_textarea'),main=q('#postingbox'),container=main?.closest('.container');
 if(!textarea||!main||!container||container.parentNode!==form)return;
 const el=(t,c,txt)=>{const n=document.createElement(t);if(c)n.className=c;if(txt!=null)n.textContent=txt;return n};
 const btn=(txt,fn,c='')=>{const b=el('button',c,txt);b.type='button';b.addEventListener('click',fn);return b};
 const clean=v=>String(v||'').trim(),norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const uid=String(window._userdata?.user_id||'').match(/^[1-9]\d*$/)?.[0]||'';
 const param=n=>clean(field(n)?.value||params.get(n));
 const kind=mode==='newtopic'?'new':mode==='editpost'?'edit':'reply';
 const scope=kind==='new'?param('f'):kind==='edit'?param('p'):param('t')||param('p');
 const scopeKey=kind==='reply'&&!param('t')?'quote-post':kind;
 const storageKey=uid&&scope?'PB13:drafts:'+uid:'',draftId=JSON.stringify([scopeKey,scope]),codeKey=uid?'PB13:codes:'+uid:'';
 const subject=field('subject'),description=field('description');
 let storageOK=!!storageKey,dialogue='',discarded=false,isRestoring=false,last='',groupState='neutral',inlineBound=false;
 function get(k,fallback){if(!k)return fallback;try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback}catch{return fallback}}
 function put(k,v){if(!k)return false;try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
 function editor(){try{const j=window.jQuery;if(j?.fn?.sceditor){const i=j(textarea).sceditor('instance');if(i&&typeof i.val==='function')return i}if(window.sceditor?.instance)return window.sceditor.instance(textarea)||null}catch{}return null}
 function value(){try{const i=editor();if(i)return String(i.val()??'')}catch{}return textarea.value||''}
 function setValue(v){const i=editor();if(i){i.val(v);i.updateOriginal?.()}else textarea.value=v}
 const status=el('span','wr13-status',storageKey?'Brouillon local':'Brouillons indisponibles');
 const count=el('span','','0 mot · 0 caractère');
 function refreshCount(v){let raw=v.replace(/\[\/?[a-z][^\]\n]*\]/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').trim();count.textContent=(raw?raw.split(/\s+/u).length:0)+' mot(s) · '+[...raw].length+' caractère(s)'}
 function diceState(){return [...form.querySelectorAll('.pb-wr-dice select[name^="post_dice_"]')].map((s,i)=>({name:s.name,die:s.value,count:q('.pb-wr-dice input[name="nb_rolls_'+i+'"]')?.value||'1'}))}
 function snapshot(){return {text:value(),subject:subject?.value||'',description:description?.value||'',dice:diceState()}}
 function label(){return clean(subject?.value)||({new:'Nouveau sujet',edit:'Modification du message',reply:'Réponse au sujet'})[kind]+' '+scope}
 function draftData(){let d=get(storageKey,{});return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}
 function save(force=false){if(isRestoring)return;const s=snapshot();refreshCount(s.text);caption.textContent=clean(s.subject);const serial=JSON.stringify(s);if(serial===last&&!force)return;last=serial;if(!storageKey||discarded)return;let d=draftData();if(!s.text.trim()&&!s.subject.trim()&&!s.description.trim())delete d[draftId];else d[draftId]={...s,title:label(),at:Date.now(),href:location.pathname+location.search,id:draftId};storageOK=put(storageKey,d);status.textContent=storageOK?'Brouillon enregistré localement':'Enregistrement local indisponible';renderDrafts()}
 function insert(before,after=''){try{const i=editor();if(i){i.focus?.();if(typeof i.insert==='function'){i.insert(before,after);i.updateOriginal?.()}else throw Error('Insertion non disponible')}else{const a=textarea.selectionStart,b=textarea.selectionEnd;textarea.setRangeText(before+textarea.value.slice(a,b)+after,a,b,'end');textarea.focus()}discarded=false;save()}catch{status.textContent='Insertion indisponible : copier le code manuellement.'}}
 function localURL(raw){try{let u=new URL(raw,location.origin);return u.origin===location.origin?u:null}catch{return null}}
 function image(node,raw){try{if(!raw)return false;const u=new URL(raw,location.origin);if(!/^https?:$/.test(u.protocol)||u.username||u.password)return false;const img=el('img');img.src=u.href;img.alt='';node.replaceChildren(img);return true}catch{return false}}
 const group=window.PBGroupes,neutral=group?.neutral||{image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg',color:'var(--pb-clan-neutral)'};
 const name=clean(window._userdata?.username)||'Personnage';
 form.classList.add('pb-writing13');form.dataset.wrReady=VERSION;
 const header=el('header','wr13-hero'),heading=el('div'),crumb=el('nav','wr13-crumb'),home=el('a','','Accueil');home.href='/';crumb.append(home,document.createTextNode(' › Rédaction'));
 const title=el('h1','',kind==='new'?'Écrire une nouvelle chronique':kind==='edit'?'Modifier le message':'Répondre à une chronique'),caption=el('p','',clean(subject?.value));
 heading.append(crumb,title,caption);header.append(heading);form.prepend(header);
 const tools=el('div','wr13-tools'),smallName=el('div','wr13-mini'),mini=el('div','wr13-mini-photo',name[0]),miniText=el('div');miniText.append(el('strong','',name));smallName.append(mini,miniText);
 const focus=btn('⛶ Concentration',()=>{let on=form.classList.toggle('wr13-focus');focus.textContent=on?'× Quitter la concentration':'⛶ Concentration';focus.setAttribute('aria-pressed',String(on))});
 const previewNative=q('input[name="preview"]');tools.append(smallName,focus);if(previewNative)tools.append(btn('Prévisualiser',()=>previewNative.click()));
 main.prepend(tools);
 const meta=el('div','wr13-meta');meta.append(count,status);(q('#textarea_content')||textarea.parentElement).after(meta);
 const side=el('aside','wr13-side'),card=el('section','wr13-card wr13-character'),art=el('div','wr13-art'),portrait=el('div','wr13-portrait',name[0]),character=el('h2','',name),characterMeta=el('p','wr13-muted','');
 const colorLabel=el('span','','Couleur non renseignée'),swatch=el('i','wr13-swatch'),insertColor=btn('',()=>insert('[color='+dialogue+']','[/color]')),copyColor=btn('Copier la couleur',async()=>{if(!dialogue)return;try{await navigator.clipboard.writeText(dialogue);status.textContent='Couleur copiée'}catch{window.prompt('Couleur de dialogue',dialogue)}});
 insertColor.append(swatch,colorLabel);insertColor.disabled=copyColor.disabled=true;
 card.append(art,portrait,character,characterMeta,insertColor,copyColor);side.append(card);
 const codeCard=el('section','wr13-card'),codeHead=el('div','wr13-card-head'),codeList=el('div','wr13-code-list'),draftCard=el('section','wr13-card'),draftList=el('div','wr13-draft-list');
 function codes(){let data=get(codeKey,[]);return Array.isArray(data)?data:[]}
 const codeDlg=el('dialog','wr13-dialog'),codeTitle=el('h2','','Un code à conserver'),codeName=el('input'),codeText=el('textarea'),codeActions=el('div','wr13-dialog-actions');codeName.placeholder='Nom du code';codeName.setAttribute('aria-label','Nom du code RP');codeName.maxLength=100;codeText.placeholder='HTML ou BBCode';codeText.setAttribute('aria-label','Code RP');codeText.rows=9;let codeIndex=null;
 codeActions.append(btn('Annuler',()=>codeDlg.close()),btn('Enregistrer',()=>{let n=codeName.value.trim(),t=codeText.value;if(!n||!t.trim()){status.textContent='Renseigner le nom et le code.';return}const c=codes(),v={name:n,text:t};if(codeIndex==null)c.push(v);else c[codeIndex]=v;if(!put(codeKey,c)){status.textContent='Enregistrement local indisponible';return}codeDlg.close();renderCodes()}));
 codeDlg.append(codeTitle,codeName,codeText,codeActions);document.body.append(codeDlg);
 function editCode(i){const c=codes(),old=c[i]||{};codeIndex=i;codeName.value=old.name||'';codeText.value=old.text||'';if(typeof codeDlg.showModal==='function')codeDlg.showModal();else status.textContent='Ce navigateur ne prend pas en charge les fenêtres de modification.'}

 const add=btn('+',()=>editCode(null));add.setAttribute('aria-label','Ajouter un code RP');add.disabled=!codeKey;codeHead.append(el('h2','','Mes codes RP'),add);codeCard.append(codeHead,codeList,el('small','wr13-muted','Enregistrés sur cet appareil, par compte.'));
 function renderCodes(){codeList.replaceChildren();let c=codes();if(!c.length)codeList.append(el('p','wr13-muted','Aucun code enregistré.'));c.forEach((v,i)=>{const row=el('div','wr13-code-row'),edit=btn('✎',()=>editCode(i)),del=btn('×',()=>{if(confirm('Supprimer ce code RP ?')){let a=codes();a.splice(i,1);if(put(codeKey,a))renderCodes()}});edit.title='Modifier '+v.name;del.title='Supprimer '+v.name;row.append(btn(v.name,()=>insert(v.text)),edit,del);codeList.append(row)})}
 function restore(d,automatic=false){if(!d||(!automatic&&!confirm('Remplacer le contenu actuel par ce brouillon ?')))return;isRestoring=true;try{if(subject)subject.value=d.subject||'';if(description)description.value=d.description||'';setValue(d.text||'');
  // Réutilise les options natives existantes ; les lignes supplémentaires sont recréées par Forumactif.
  for(const s of form.querySelectorAll('.pb-wr-dice select[name^="post_dice_"]'))s.value='';
  for(const [i,v] of (Array.isArray(d.dice)?d.dice:[]).slice(0,20).entries()){
   let s=q('.pb-wr-dice select[name="post_dice_'+i+'"]');
   if(!s&&i>0&&typeof window.add_dice==='function'&&q('.pb-wr-dice #dice_to_del')){window.add_dice(i,'',1);s=q('.pb-wr-dice select[name="post_dice_'+i+'"]')}
   if(s&&[...s.options].some(o=>o.value===v.die)){s.value=v.die;const n=q('.pb-wr-dice input[name="nb_rolls_'+i+'"]');if(n)n.value=v.count}
  }
 }finally{isRestoring=false;discarded=false;save(true)}}
 function renderDrafts(){draftList.replaceChildren();const d=draftData(),rows=Object.entries(d).sort((a,b)=>b[1].at-a[1].at);if(!rows.length)draftList.append(el('p','wr13-muted','Aucun brouillon enregistré.'));for(const [id,v] of rows){let row=el('div','wr13-draft-row'),b=btn(v.title||'Brouillon',()=>{if(id===draftId)restore(v);else{const u=localURL(v.href);if(u?.pathname==='/post')location.href=u.pathname+u.search}});b.append(el('small','',new Date(v.at).toLocaleString('fr-FR')));row.append(b,btn('×',()=>{if(!confirm('Supprimer ce brouillon local ?'))return;let all=draftData();delete all[id];if(put(storageKey,all)){if(id===draftId){discarded=true;status.textContent='Brouillon local supprimé'}renderDrafts()}}));draftList.append(row)}}
 draftCard.append(el('h2','','Mes brouillons'),draftList);side.append(codeCard,draftCard);const postingButtons=q('.posting-buttons'),diceBlock=q('.pb-wr-dice'),optionsBlock=q('.pb-wr-options');if(diceBlock?.parentNode===form&&optionsBlock?.parentNode===form)form.insertBefore(optionsBlock,diceBlock);if(postingButtons)form.append(postingButtons);form.append(side);
 function applyGroup(g){if(!g)return;try{let u=new URL(g.image,location.origin);if(/^https?:$/.test(u.protocol))form.style.setProperty('--wr13-art','url('+JSON.stringify(u.href)+')')}catch{}if(CSS.supports('color',g.color))form.style.setProperty('--wr13-clan',g.color)}
 applyGroup(neutral);
 const activeAvatar=window._userdata?.avatar; if(typeof activeAvatar==='string'){const d=new DOMParser().parseFromString(activeAvatar,'text/html');const a=d.querySelector('img[src]')?.getAttribute('src');if(a){image(portrait,a);image(mini,a)}}
 (async()=>{if(!uid)return;let primary=null;
  try{const r=await (window.PBRequetes?.get || window.fetch.bind(window))('/u'+uid,{credentials:'same-origin',cache:'no-cache'}),u=localURL(r.url||'/u'+uid);if(!r.ok||!u||u.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]!==uid)throw Error('Profil indisponible');
   const doc=new DOMParser().parseFromString(await r.text(),'text/html'),p=doc.querySelector('#pb-profile-view');if(p){
   const f=(...keys)=>[...p.querySelectorAll('.profile_field')].find(row=>keys.includes(norm(row.querySelector('label')?.textContent)))?.querySelector('field .field_uneditable,field'),rank=clean(p.querySelector('#pb-pf-native-rank')?.textContent),ic=f('iconedupersonnage'),av=p.querySelector('#user_avatar img[src]')?.getAttribute('src');
   image(portrait,av);image(mini,ic?.querySelector('img[src]')?.getAttribute('src')||av);
   dialogue=clean(f('couleurdedialogue')?.textContent);if(/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(dialogue)){colorLabel.textContent=dialogue;swatch.style.backgroundColor=dialogue;insertColor.disabled=copyColor.disabled=false}
   primary=group?.nativeGroup?.(p.querySelector('h1.page-title'));characterMeta.textContent=rank;
   }
  }catch{}
  try{if(group?.resolve){const res=await group.resolve(uid,primary);if(res.group){applyGroup(res.group);groupState=res.state;characterMeta.textContent=[res.group.name,characterMeta.textContent].filter(Boolean).join(' · ')}}}catch{}
 })();
 // Ne déplace ni le textarea, ni l'iframe SCEditor. L'éditeur natif reste l'autorité.
 last=JSON.stringify(snapshot());refreshCount(value());renderCodes();renderDrafts();
 const stored=draftData()[draftId];if(stored&&mode!=='quote'&&kind!=='edit'&&!value().trim()&&(kind==='reply'||!subject?.value?.trim())){restore(stored,true);status.textContent='Brouillon restauré';}else if(stored)status.textContent='Brouillon disponible dans le panneau';
 form.addEventListener('input',()=>{if(discarded)discarded=false;save()});form.addEventListener('change',()=>{if(discarded)discarded=false;save()});
 const timer=setInterval(()=>{if(!form.isConnected){clearInterval(timer);return}const v=JSON.stringify(snapshot());if(v!==last){discarded=false;save()}},1000);
 // Aucun retrait automatique avant confirmation serveur. La prévisualisation ne détruit pas le brouillon.
 form.addEventListener('submit',()=>{if(!discarded)save()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&form.classList.contains('wr13-focus'))focus.click()});
 const dice=q('.pb-wr-dice');if(dice){dice.append(el('small','wr13-muted','Les résultats sont calculés par Forumactif lors de la publication. Choisir « - » pour ne pas lancer de dé.'))}
 window.PBRedaction={version:VERSION,diagnostic:()=>({version:VERSION,mode,template:form.dataset.pbWritingTemplate,ready:form.dataset.wrReady,editor:!!editor(),nativeForm:!!textarea,dice:!!dice,diceRows:diceState().length,group:groupState,localDrafts:storageOK,codes:!!codeKey,scope:!!scope})};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
