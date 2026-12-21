/* PB 8.3.3 — Dossier A. Ne touche qu'au template profile_view_body. */
(function(){
'use strict';
const VERSION='8.3.3';
const RP_FORUM_IDS=[]; // Facultatif : IDs f des forums RP, vide = derniers sujets natifs.
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const safeUrl=(s,local=false)=>{try{if(!s||!String(s).trim())return null;const u=new URL(String(s).trim(),location.origin);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u:null}catch{return null}};
const content=row=>row?.querySelector('field .field_uneditable')||row?.querySelector('field');
const value=row=>{const n=content(row);if(!n)return '';if(n.classList.contains('field_uneditable'))return n.textContent.trim()||n.querySelector('img')?.alt||'';const copy=n.cloneNode(true);copy.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid,#opentopics,#alltopics,#allposts').forEach(x=>x.remove());return copy.textContent.trim()||copy.querySelector('img')?.alt||''};
const isEmpty=v=>!v||/^(?:-|—|non renseign[eé]|aucun)$/i.test(v.trim());
function imageUrl(row){const n=content(row);if(!n)return null;const raw=n.querySelector('img[src]')?.getAttribute('src')||value(row);return /^(https?:\/\/|\/)/i.test(raw)?safeUrl(raw):null;}
function link(label,href){const a=el('a','pf-action',label);a.href=href;return a}
function card(label,cls){const s=el('section','pf-card '+cls);s.append(el('h2','',label));return s}
function button(label,fn,cls='pf-action'){const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b}
function copy(text,b){if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>{const old=b.textContent;b.textContent='Copié !';setTimeout(()=>b.textContent=old,1300)}).catch(()=>window.prompt('Copier',text));else window.prompt('Copier',text)}
function recentRows(doc){
 const seen=new Set(),result=[];
 for(const a of doc.querySelectorAll('.topicslist_row .topictitle')){
  const row=a.closest('.topicslist_row'),u=safeUrl(a.getAttribute('href'),true);if(!u||!/^\/t\d+(?:p\d+)?(?:-|$)/.test(u.pathname)||!a.textContent.trim())continue;
  const topic=u.pathname.match(/^\/t(\d+)/)?.[1];if(seen.has(topic))continue;
  const forum=row.querySelector('.topic-author a[href^="/f"]'),fid=forum?.getAttribute('href')?.match(/^\/f(\d+)/)?.[1];
  if(RP_FORUM_IDS.length&&!RP_FORUM_IDS.includes(Number(fid)))continue;
  seen.add(topic);
  const last=row.querySelector('.topicslist-lastpost'),date=[...(last?.childNodes||[])].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
  result.push({title:a.textContent.trim(),url:u.href,forum:forum?.textContent.trim()||'',date});if(result.length===5)break;
 }
 return result;
}
async function loadRecent(root,target,href){
 if(!href){target.textContent='La liste des sujets n’est pas accessible pour ce profil.';root.dataset.pfTopics='unavailable';return;}
 try{
  const u=safeUrl(href,true);if(!u||!/^\/sta\//.test(u.pathname))throw Error('Lien de recherche non reconnu');
  const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok||!safeUrl(r.url||u.href,true))throw Error('Recherche inaccessible');
  const doc=new DOMParser().parseFromString(await r.text(),'text/html'),rows=recentRows(doc);
  target.replaceChildren();
  if(!rows.length){
   const heading=doc.querySelector('#main-content h1,.page-title')?.textContent||'';
   const empty=/\b0\s+r[ée]sultat|aucun (?:r[ée]sultat|sujet|message)/i.test(heading);
   target.textContent=empty?'Aucun sujet pour le moment.':RP_FORUM_IDS.length?'Aucun sujet RP trouvé sur cette page de résultats.':'Aucun sujet récupéré. Utilise le lien natif ci-dessous.';
   root.dataset.pfTopics=empty?'empty':'not-found';return;
  }
  rows.forEach(v=>{const a=el('a','pf-rpitem'),left=el('span',''),title=el('strong','',v.title),meta=el('small','',[v.forum,v.date].filter(Boolean).join(' · '));a.href=v.url;left.append(title);if(meta.textContent)left.append(meta);a.append(left,el('span','pf-arrow','↗'));target.append(a)});
  root.dataset.pfTopics='loaded';
 }catch(e){target.textContent='La liste des sujets ne peut pas être récupérée pour le moment.';root.dataset.pfTopics='unavailable';console.warn('PB Profils — sujets',e)}
}

// Récupération du véritable portrait si Forumactif ne rend pas AVATAR_IMG.
async function recoverAvatar(root,avatar,id,name,postsHref,topicsHref){
 const native=avatar.querySelector('img[src]');if(native){root.dataset.pfAvatar='native';return;}
 root.dataset.pfAvatar='pending';
 function apply(src,method){const u=safeUrl(src);if(!u)return false;const img=el('img');img.src=u.href;img.alt='Avatar de '+name;img.addEventListener('load',()=>{avatar.querySelector('.pf-initials')?.remove();root.dataset.pfAvatar=method},{once:true});img.addEventListener('error',()=>{img.remove();root.dataset.pfAvatar='unavailable'},{once:true});avatar.append(img);return true;}
 function member(a){return a&&safeUrl(a.getAttribute('href'),true)?.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]===String(id);}
 async function read(href){const u=safeUrl(href,true);if(!u)throw Error('Adresse non locale');const r=await (window.PBRequetes?.get || window.fetch.bind(window))(u.href,{credentials:'same-origin',cache:'no-cache'});if(!r.ok||!safeUrl(r.url||u.href,true))throw Error('Page inaccessible');return new DOMParser().parseFromString(await r.text(),'text/html');}
 if(!id){root.dataset.pfAvatar='unavailable';return;}
 // Avatar du compte actif uniquement s'il s'agit bien du profil consulté.
 const me=window._userdata;
 if(me&&String(me.user_id)===String(id)&&typeof me.avatar==='string'){
  const d=new DOMParser().parseFromString(me.avatar,'text/html');
  const src=d.querySelector('img[src]')?.getAttribute('src')||(/^(https?:\/\/|\/)/i.test(me.avatar)?me.avatar:null);
  if(src&&apply(src,'active-account'))return;
 }
 // Forumactif : une liste de membres filtrée, puis les messages du membre.
 try{
  const d=await read('/memberlist?username='+encodeURIComponent(name));
  for(const a of d.querySelectorAll('a[href^="/u"]'))if(member(a)){
   const row=a.closest('tr,.memberlist_row,.memberlist-row,.member-row,.member-card,li');
   const img=a.querySelector('img[src]')||row?.querySelector('.avatar img[src],.member_avatar img[src],.member-avatar img[src],.avatar-mini img[src],img.avatar[src]');
   if(img&&apply(img.getAttribute('src'),'memberlist'))return;
  }
 }catch(e){}
 const visited=new Set();
 for(const search of [postsHref,topicsHref].filter(Boolean)){
  try{
   const d=await read(search),links=[...d.querySelectorAll('a[href^="/t"]')];
   for(const a of links){
    const u=safeUrl(a.getAttribute('href'),true);if(!u||!/^\/t\d+/.test(u.pathname)||visited.has(u.pathname))continue;
    if(visited.size>=4)break;visited.add(u.pathname);
    try{
     const topic=await read(u.href);
     for(const post of topic.querySelectorAll('.post_row')){
      if(![...post.querySelectorAll('.post_pseudo a[href],.post_pseudo[href]')].some(member))continue;
      const img=post.querySelector('.post_avatar img[src]');
      if(img&&apply(img.getAttribute('src'),'message'))return;
     }
    }catch(e){}
   }
  }catch(e){}
 }
 root.dataset.pfAvatar='unavailable';
}


// Tags de comptes associés : liens natifs d'abord, recherche exacte par pseudo ensuite.
const accountKey=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('fr');
const accountName=s=>String(s||'').trim().replace(/^@\s*/,'').replace(/^["“«]|["”»]$/g,'').trim();
function parseAccountNames(text){
 const result=[],seen=new Set();
 // @Pseudo, @"Pseudo avec espaces", plusieurs @ sur une ligne, ou un pseudo par ligne.
 for(const line of String(text||'').split(/[\n\r;,]+/)){
  const tokens=line.split(/(?=\s+@)/).map(v=>accountName(v));
  for(const name of tokens){
   const key=accountKey(name);
   if(!isEmpty(name)&&!seen.has(key)){seen.add(key);result.push(name);}
  }
 }
 return result;
}
const profileId=href=>safeUrl(href,true)?.pathname.match(/^\/u(\d+)(?:$|[/-])/)?.[1]||null;
const accountCache=new Map();
async function findAccount(name){
 const key=accountKey(name);if(accountCache.has(key))return accountCache.get(key);
 const promise=(async()=>{
  try{
   const url=new URL('/memberlist',location.origin);url.searchParams.set('username',name);
   const response=await (window.PBRequetes?.get || window.fetch.bind(window))(url.href,{credentials:'same-origin',cache:'no-cache'});
   if(!response.ok||!safeUrl(response.url||url.href,true))return null;
   const doc=new DOMParser().parseFromString(await response.text(),'text/html'),found=new Set();
   // Ne jamais se rabattre sur un pseudo ressemblant ou un autre membre.
   for(const a of doc.querySelectorAll('a[href]')){
    const id=profileId(a.getAttribute('href'));
    if(id&&accountKey(accountName(a.textContent))===key)found.add(id);
   }
   return found.size===1?'/u'+[...found][0]:null;
  }catch(e){return null}
 })();
 accountCache.set(key,promise);return promise;
}
function installAccountTags(root,row){
 const field=row.querySelector('field');if(!field)return;
 const tags=el('div','pf-account-tags');tags.setAttribute('aria-live','polite');row.append(tags);
 let serial=0,lastSignature;
 async function render(){
  const source=content(row);if(!source)return;
  const raw=source.cloneNode(true);
  raw.querySelectorAll('.field_editable,.ajax-profil_edit,.ajax-profil_valid').forEach(x=>x.remove());
  raw.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));
  raw.querySelectorAll('p,div,li').forEach(x=>x.append('\n'));
  const explicit=new Map();
  raw.querySelectorAll('a[href]').forEach(a=>{
   const id=profileId(a.getAttribute('href')),name=accountName(a.textContent);
   if(id&&name){explicit.set(accountKey(name),{name,url:'/u'+id});a.replaceWith('@'+name+'\n');}
  });
  const names=parseAccountNames(raw.textContent);
  const signature=JSON.stringify([names,[...explicit]]);
  if(signature===lastSignature)return;lastSignature=signature;
  const request=++serial;
  tags.replaceChildren();row.classList.toggle('pf-tags-ready',!!names.length);
  root.dataset.pfAccounts=names.length?'pending':'empty';
  if(!names.length)return;
  const chips=names.map(name=>{const c=el('span','pf-account-tag pf-account-pending','@'+name);tags.append(c);return c;});
  let resolved=0;
  await Promise.all(names.map(async(name,i)=>{
   const href=explicit.get(accountKey(name))?.url||await findAccount(name);
   if(request!==serial)return;
   if(href){const a=el('a','pf-account-tag','@'+name+' ↗');a.href=href;chips[i].replaceWith(a);resolved++;}
   else{chips[i].classList.remove('pf-account-pending');chips[i].classList.add('pf-account-missing');chips[i].title='Pseudo non trouvé exactement dans la liste des membres';}
  }));
  if(request===serial)root.dataset.pfAccounts=resolved===names.length?'linked':resolved?'partial':'not-found';
 }
 new MutationObserver(render).observe(field,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href']});
 render();
}

function start(){
 const root=document.querySelector('#pb-profile-view');if(!root||root.dataset.pfReady)return;
 const native=root.querySelector('#wombat'),title=native?.querySelector('h1.page-title'),old=native?.querySelector('.user_profile'),avatar=old?.querySelector('#user_avatar'),info=old?.querySelector('.profile_infos'),source=info?.querySelector('.profile_content'),rank=info?.querySelector('#pb-pf-native-rank');
 if(!native||!title||!old||!avatar||!info||!source||!rank)return;
 const originalParent=new Map();const move=(node,to)=>{if(!node)return; if(!originalParent.has(node))originalParent.set(node,{parent:node.parentNode,next:node.nextSibling});to.append(node)};
 const all=[...source.querySelectorAll('.profile_field')],get=(...labels)=>labels.map(label=>all.find(row=>norm(label)===norm(row.querySelector('label')?.textContent))).find(Boolean);
 const age=get('Âge du personnage','Âge'),sex=get('Sexe du personnage','Sexe','Genre'),icon=get('Icône du personnage','Icone du personnage'),dialogue=get('Couleur de dialogue'),pronouns=get('Pronoms du joueur','Pronom joueur','Pronom du joueur','Pronoms joueur','Pronoms','Pronom'),availability=get('Disponibilité RP'),joined=get("Date d’inscription","Date d'inscription"),messages=get('Messages','Nombre de messages'),money=get('Poussières d’étoiles',"Poussières d'étoiles",'Monnaie','Points'),accounts=get('Autres comptes'),credits=get('Crédits avatar','Crédit avatar'),carnet=get('Carnet','Carnet de bord'),last=get('Dernière visite'),description=get('Description du personnage','Présentation du personnage','Description RP');
 const name=title.textContent.trim(),id=location.pathname.match(/^\/u(\d+)/)?.[1]||String(root.dataset.pfUser||'').match(/^\d+$/)?.[0];
 const groupConfig=window.PBGroupes,primary=groupConfig?.nativeGroup?.(title)||groupConfig?.nativeGroup?.(source.querySelector('#opentopics'));
 const topicLinks=[...source.querySelectorAll('#opentopics,#alltopics,#allposts')],recentLink=topicLinks.find(n=>n.id==='alltopics')?.getAttribute('href');
 const contact=info.querySelector('.profile_contact'),mp=contact?.querySelector('a[href*="privmsg"]'),status=info.querySelector('#pb-pf-native-status'),admin=native.querySelector('.profile_admin');
 const layout=el('div','pf-layout'),head=el('header','pf-identity'),mini=el('div','pf-mini'),nameBox=el('div','pf-name'),groupLabel=el('small','pf-group'),chips=el('div','pf-chips'),rankChip=el('span','pf-chip'),ageChip=el('span','pf-chip'),actions=el('div','pf-actions');
 const grid=el('div','pf-a'),portrait=el('aside','pf-portrait-card'),portraitFrame=el('div','pf-portrait'),char=card('Le personnage','pf-character'),player=card('Le joueur','pf-player'),activity=card(RP_FORUM_IDS.length?'Derniers RP':'Derniers sujets','pf-wide');
 const charFields=el('div','pf-field-grid'),playerFields=el('div','pf-field-grid'),stats=el('div','pf-stats'),other=el('div','pf-more-fields'),groupField=el('div','pf-field'),rankField=el('div','pf-field'),groupValue=el('strong','', '—'),rankValue=el('div','pf-rank-value'),recent=el('div','pf-recent','Récupération des sujets…'),topicBar=el('div','pf-topic-links');
 const crumb=el('nav','pf-crumb');crumb.setAttribute('aria-label','Fil d’Ariane');crumb.append(link('Accueil','/'),el('span','','›'),link('Membres','/memberlist'),el('span','','›'),el('span','','Profil'));
 layout.append(crumb,head,grid);head.append(mini,nameBox,actions);nameBox.append(chips);chips.append(rankChip,ageChip);
 groupField.append(el('small','','Clan'),groupValue);rankField.append(el('small','','Rang'),rankValue);charFields.append(groupField,rankField);char.append(charFields);player.append(playerFields,stats,other);portrait.append(portraitFrame);activity.append(recent,topicBar);grid.append(portrait,char,player,activity);
 const used=new Set();function put(row,target,cls){if(!row||used.has(row))return;used.add(row);if(cls)row.classList.add(cls);move(row,target)}
 try{
  move(title,nameBox);nameBox.insertBefore(title,chips);
  move(avatar,portraitFrame);if(!avatar.querySelector('img'))avatar.append(el('span','pf-initials',name.split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'✦'));
  move(rank,rankValue);
  put(description,char,'pf-description');if(description)char.insertBefore(description,charFields);put(age,charFields);put(sex,charFields);put(dialogue,char,'pf-dialogue-field');
  put(availability,player,'pf-availability-field');if(availability)player.insertBefore(availability,playerFields);put(pronouns,playerFields);put(joined,playerFields);put(messages,stats,'pf-stat');put(money,stats,'pf-stat');if(!stats.children.length)stats.hidden=true;put(accounts,other,'pf-accounts');put(credits,portrait,'pf-credit');
  if(mp){const u=safeUrl(mp.getAttribute('href'),true);if(u)actions.append(link('✉ MP',u.href))}
  const carnetAction=link('▤ Carnet','#');carnetAction.hidden=true;actions.prepend(carnetAction);
  actions.append(button('↗ Copier le lien',e=>copy(location.origin+location.pathname,e.currentTarget)));
  topicLinks.forEach(a=>{move(a,topicBar);if(a.id==='opentopics')a.textContent='Sujets créés';if(a.id==='alltopics')a.textContent='Tous les sujets';if(a.id==='allposts')a.textContent='Tous les messages';});
  // Les trois liens natifs ne sont plus dans la valeur du compteur. Retirer seulement leurs séparateurs de présentation.
  if(messages&&topicLinks.length){const f=messages.querySelector('field');if(f)[...f.childNodes].filter(n=>(n.nodeType===3&&/^\s*-?\s*$/.test(n.textContent))||(n.nodeType===1&&n.tagName==='BR')).forEach(n=>n.remove())}
  const copyColor=button('⧉ Copier',e=>{const v=value(dialogue);if(v)copy(v,e.currentTarget)},'pf-copy-color');if(dialogue)dialogue.append(copyColor);
  if(admin)move(admin,layout);
  native.prepend(layout);
  function derived(){
   const a=value(age),r=rank.textContent.trim()||rank.querySelector('img')?.alt||'';
   rankChip.textContent=r;rankChip.hidden=!r;ageChip.textContent=/^\d+$/.test(a)?a+' lunes':a;ageChip.hidden=isEmpty(a);
   if(age)age.classList.toggle('pf-age-number',/^\d+$/.test(a));
   const src=imageUrl(icon)||safeUrl(avatar.querySelector('img[src]')?.getAttribute('src'));
   mini.replaceChildren();
   if(src){const img=el('img');img.src=src.href;img.alt='';img.onerror=()=>mini.replaceChildren(el('span','','✦'));mini.append(img)}else mini.append(el('span','','✦'));
   const cv=content(carnet),raw=cv?.querySelector('a[href]')?.getAttribute('href')||value(carnet),normalized=/^www\./i.test(raw)?'https://'+raw:raw,cu=!isEmpty(normalized)&&(/^(https?:\/\/|\/[^/])/i.test(normalized))?safeUrl(normalized):null;
   carnetAction.hidden=!cu;if(cu)carnetAction.href=cu.href;
   if(dialogue){const v=value(dialogue).trim();copyColor.hidden=!/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(v);copyColor.style.setProperty('--pf-dialogue-color',copyColor.hidden?'transparent':v);dialogue.classList.toggle('pf-color-ready',!copyColor.hidden);if(!copyColor.hidden)copyColor.textContent=dialogue.querySelector('.field_editable')?'⧉ Copier':v+' ⧉'}
  }
  derived();
  if(accounts) installAccountTags(root,accounts);
  const observer=new MutationObserver(derived);[age,icon,dialogue,carnet].filter(Boolean).forEach(f=>observer.observe(f.querySelector('field')||f,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['src','href']}));
  const neutral={key:'neutre',color:'var(--pb-clan-neutral)',image:'https://lilitwist.github.io/propheties-begin/images/bandeaux/neutre.svg',name:''};
  function apply(g,state){const u=safeUrl(g.image);root.style.setProperty('--pf-clan',g.color);root.style.setProperty('--pf-art',u?'url("'+u.href.replace(/["\\]/g,'')+'")':'none');groupValue.textContent=g.name||'—';groupLabel.textContent=g.name||'';groupLabel.hidden=!g.name;root.dataset.pfGroup=g.key;root.dataset.pfGroupState=state}
  apply(neutral,'pending');
  if(groupConfig?.resolve)groupConfig.resolve(id,primary).then(res=>apply(res.group,res.state)).catch(()=>apply(neutral,'unverified'));else apply(neutral,'config-missing');
  root.dataset.pfReady=VERSION;root.dataset.pfFields=String(all.length);old.hidden=true;
  loadRecent(root,recent,recentLink);
  recoverAvatar(root,avatar,id,name,topicLinks.find(n=>n.id==='allposts')?.getAttribute('href'),recentLink);
 }catch(e){
  console.warn('PB Profils : retour au profil natif',e);delete root.dataset.pfReady;old.hidden=false;
  [...originalParent.entries()].reverse().forEach(([n,p])=>{if(p.parent)p.parent.insertBefore(n,p.next?.parentNode===p.parent?p.next:null)});layout.remove();
 }
}
window.PBProfils={version:VERSION};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();



/* PB 8.3.3 — édition native permanente, sans survol. */

(function($){
    if (!$) return;
    $(function(){
        var root = document.getElementById('pb-profile-view');
        if (!root || root.dataset.pfEditor) return;
        if (!root.dataset.pfEndpoint) { root.dataset.pfEditor='template-incomplete'; return; }
        var endpoint = root.dataset.pfEndpoint;
        var rows = Array.from(root.querySelectorAll('[id^="field_id"]'));
        var count = 0;
        function makeButton(text, cls, label) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = cls; b.textContent = text;
            b.title = label; b.setAttribute('aria-label', label);
            return b;
        }
        // Lire la valeur courante (et non l'attribut HTML initial).
        // Le format envoyé demeure celui de l'éditeur natif Forumactif.
        function collect(editor) {
            var result = [];
            editor.querySelectorAll('input[name], select[name], textarea[name]').forEach(function(input){
                if (input.disabled || /^(button|submit|reset|file|image)$/i.test(input.type)) return;
                if (/^(radio|checkbox)$/i.test(input.type) && !input.checked) return;
                var val = $(input).val();
                if (Array.isArray(val)) val.forEach(function(v){ result.push([input.name,v]); });
                else if (val != null) result.push([input.name,val]);
            });
            return result;
        }
        rows.forEach(function(row){
            var edit = row.querySelector('.field_editable');
            var display = row.querySelector('.field_uneditable');
            // Seuls les champs rendus éditables par Forumactif reçoivent le bouton.
            if (!edit || !display || !/^-?\d+$/.test(row.id.slice(8))) return;
            if (row.querySelector('.pf-native-edit-controls')) return;
            count++;
            row.classList.add('pf-has-editor');
            var label = row.querySelector('label');
            var name = label ? label.textContent.trim().replace(/:\s*$/,'') : 'ce champ';
            var tools = document.createElement('div');
            tools.className = 'pf-native-edit-controls';
            var open = makeButton('✎','pf-native-edit-open','Modifier : '+name);
            var save = makeButton('Valider','pf-native-edit-save','Enregistrer : '+name);
            var cancel = makeButton('Annuler','pf-native-edit-cancel','Annuler : '+name);
            var message = document.createElement('span');
            message.className = 'pf-native-edit-message';
            message.setAttribute('role','status');
            message.setAttribute('aria-live','polite');
            tools.append(open,save,cancel,message);
            row.append(tools);
            save.hidden = cancel.hidden = message.hidden = true;
            open.setAttribute('aria-expanded','false');
            var snapshot = [], busy = false;
            function say(text, error){
                message.textContent=text; message.hidden=!text;
                message.classList.toggle('pf-edit-error',!!error);
            }
            function setEditing(on) {
                row.classList.toggle('pf-edit-open',on);
                edit.classList.toggle('invisible',!on);
                display.classList.toggle('invisible',on);
                open.hidden=on; save.hidden=cancel.hidden=!on;
                open.setAttribute('aria-expanded',String(on));
            }
            function setBusy(on) {
                busy=on; save.disabled=cancel.disabled=on;
                save.textContent=on?'Enregistrement…':'Valider';
                row.setAttribute('aria-busy',String(on));
            }
            open.addEventListener('click',function(){
                snapshot=Array.from(edit.querySelectorAll('input,select,textarea')).map(function(input){
                    return {input:input,value:$(input).val(),checked:input.checked};
                });
                say('');
                setEditing(true);
                var first=Array.from(edit.querySelectorAll('input,select,textarea')).find(function(input){
                    return !input.disabled && input.type!=='hidden';
                });
                if(first) first.focus();
            });
            cancel.addEventListener('click',function(){
                if(busy) return;
                snapshot.forEach(function(s){
                    $(s.input).val(s.value);
                    if(typeof s.checked==='boolean') s.input.checked=s.checked;
                });
                setEditing(false); say(''); open.focus();
            });
            save.addEventListener('click',function(){
                if(busy) return;
                setBusy(true); say('');
                var id=row.id.slice(8);
                var fields=collect(edit);
                $.ajax({
                    url:endpoint,
                    type:'POST',
                    dataType:'json',
                    data:{
                        id:id,
                        user:root.dataset.pfUser,
                        active:root.dataset.pfActive,
                        content:typeof $.toJSON==='function'?$.toJSON(fields):JSON.stringify(fields),
                        tid:root.dataset.pfTid
                    }
                }).done(function(data){
                    if(!data || typeof data!=='object' || !Object.prototype.hasOwnProperty.call(data,id)){
                        say('Enregistrement non confirmé. Réessaie.',true);
                        return;
                    }
                    // Même mécanisme de mise à jour des valeurs que le script natif.
                    Object.keys(data).forEach(function(key){
                        if(!/^-?\d+$/.test(key)) return;
                        var target=document.getElementById('field_id'+key);
                        if(target && root.contains(target)){
                            var nativeValue=target.querySelector('.field_uneditable');
                            if(nativeValue) $(nativeValue).html(data[key]);
                        }
                    });
                    setEditing(false); say('Enregistré.'); open.focus();
                    setTimeout(function(){if(!row.classList.contains('pf-edit-open') && message.textContent==='Enregistré.')say('');},2300);
                }).fail(function(){
                    say('Impossible d’enregistrer. Réessaie.',true);
                }).always(function(){setBusy(false);});
            });
        });
        root.dataset.pfEditor='8.3.3';
        root.dataset.pfEditableFields=String(count);
    });
})(window.jQuery);


