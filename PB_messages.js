/* PB 7.7.1 — Chroniques : finitions des messages */
(function(){
'use strict';
window.PBMessagesVersion='7.7.1';
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function url(s,local){try{s=(s||'').trim();if(!s)return null;if(/^www\./i.test(s))s='https://'+s;else if(!/^(https?:\/\/|\/)/i.test(s))return null;const u=new URL(s,location.origin);return /^https?:$/.test(u.protocol)&&(!local||u.origin===location.origin)?u.href:null;}catch(e){return null;}}
function link(label,href){if(!href)return null;const a=el('a','',label);a.href=href;return a;}
// Icônes de navigation dessinées avec des tracés simples (sans bibliothèque externe).
const iconPaths={
 photo:['M4 3h16v18H4z','M7 15l4-4 3 3 3-2 3 4','M8 7h.01'],
 character:['M12 12c-3-3-6-2-7 1-1 3 2 6 7 6s8-3 7-6c-1-3-4-4-7-1z','M5 10c-3 0-3-5 0-5s3 5 0 5z','M10 8c-3 0-3-5 0-5s3 5 0 5z','M15 8c-3 0-3-5 0-5s3 5 0 5z','M20 10c-3 0-3-5 0-5s3 5 0 5z'],
 player:['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z','M4 21v-2a8 8 0 0 1 16 0v2'],
 access:['M5 12h.01','M12 12h.01','M19 12h.01'],
 quote:['M3 5h8v8H7l-4 5V5z','M14 5h7v8h-3l-4 5V5z'],
 edit:['M4 20l5-1 11-11-4-4L5 15z','M14 6l4 4'],
 delete:['M4 7h16','M9 7V4h6v3','M6 7l1 14h10l1-14','M10 11v6','M14 11v6'],
 ip:['M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z','M12 8v5','M12 16h.01']
};
function icon(key){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width',key==='access'?'3':'1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.classList.add('pm-icon');(iconPaths[key]||[]).forEach(d=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);});return svg;}
function polishActions(details){
 const date=details.querySelector('.post_date'),likes=details.querySelector('.like_button'),actions=details.querySelector('.profile-icons');
 const meta=el('div','pm-meta');if(date)meta.append(date);if(likes)meta.append(likes);details.prepend(meta);
 if(!actions)return;
 const keys={'btn-quote':'quote','btn-edit':'edit','btn-delete':'delete','btn-ip':'ip'};
 [...actions.children].forEach(li=>{
  const a=li.querySelector('a[href]');if(!a)return;
  const href=a.getAttribute('href')?.trim();if(!href||href==='#'){li.hidden=true;return;}
  const key=Object.keys(keys).find(k=>li.classList.contains(k));if(!key)return;
  const label=a.textContent.trim()||a.title;if(!label)return;
  a.title=label;a.setAttribute('aria-label',label);
  const hidden=el('span','pm-visually-hidden');while(a.firstChild)hidden.append(a.firstChild);
  a.append(icon(keys[key]),hidden);
 });
}
function start(){const root=document.querySelector('#pb-topic-view');if(!root)return;
root.dataset.pmScriptVersion='7.7.1';
root.querySelectorAll('.post_row').forEach(post=>{if(post.id==='0'||post.dataset.pmReady)return;try{
 const profile=post.querySelector('.post_profile'),banner=post.querySelector('.pm-banner'),pseudo=profile?.querySelector('.post_pseudo'),rank=profile?.querySelector('.post_rank'),avatar=profile?.querySelector('.post_avatar'),details=post.querySelector('.post_details');if(!profile||!banner||!pseudo||!avatar||!details||!pseudo.textContent.trim())return;
 const fields=new Map();profile.querySelectorAll('.user_field').forEach(f=>{const content=f.querySelector('.field_content');if(content)fields.set(norm(f.querySelector('.field_label')?.textContent),content);});
 const field=(...keys)=>keys.map(k=>fields.get(norm(k))).find(Boolean);const val=(...keys)=>field(...keys)?.textContent.trim()||'';
 const name=pseudo.textContent.trim(),pa=pseudo.querySelector('a[href]'),profileUrl=url(pa?.getAttribute('href'),true),id=profileUrl&&new URL(profileUrl).pathname.match(/^\/u(\d+)/)?.[1];
 const rankText=rank?.textContent.trim()||rank?.querySelector('img')?.alt||'';let age=val('Âge du personnage');if(/^\d+$/.test(age))age+=' lunes';
 const src=url(field('Icône du personnage')?.querySelector('img')?.getAttribute('src'))||url(field('Icône du personnage')?.textContent)||url(avatar.querySelector('img')?.getAttribute('src'));
 const mini=el('div','pm-mini');if(src){const img=el('img');img.src=src;img.alt='';img.onerror=()=>{img.onerror=null;const fallback=url(avatar.querySelector('img')?.getAttribute('src'));if(fallback&&fallback!==src)img.src=fallback;else img.remove();};mini.append(img);}else mini.textContent='✦';
 const title=el('div','pm-name');const nameLink=link(name,profileUrl);title.append(nameLink||el('span','',name));const chips=el('div','pm-chips');if(rankText)chips.append(el('span','pm-chip',rankText));if(age)chips.append(el('span','pm-chip',age));banner.append(mini,title,chips);
 const panel=el('div','pm-frame'),photo=el('div','pm-photo'),overlay=el('div','pm-overlay'),avatarCopy=avatar.querySelector('img')?.cloneNode(true);if(avatarCopy){avatarCopy.removeAttribute('id');avatarCopy.removeAttribute('style');photo.append(avatarCopy);}else photo.append(el('span','pm-placeholder','✦'));
 const carnet=field('Carnet');const carnetUrl=url(carnet?.querySelector('a[href]')?.getAttribute('href')||carnet?.textContent);const mp=profile.querySelector('.post_contact a[href*="privmsg"]');[link('Voir le profil',profileUrl),link('Carnet de bord',carnetUrl),link('Message privé',url(mp?.getAttribute('href'),true))].filter(Boolean).forEach(a=>overlay.append(a));
 const toggle=el('button','pm-access');toggle.append(icon('access'));toggle.title='Afficher les accès rapides';toggle.type='button';toggle.setAttribute('aria-label','Afficher les accès rapides');toggle.setAttribute('aria-expanded','false');toggle.onclick=()=>{const open=photo.classList.toggle('pm-open');toggle.setAttribute('aria-expanded',String(open));};photo.append(overlay,toggle);
 const rp=el('div','pm-panel'),hrp=el('div','pm-panel');rp.append(el('h3','','Le personnage'));hrp.append(el('h3','','Le joueur'));
 function add(parent,label,value){if(!value)return;const row=el('div','pm-field');row.append(el('small','',label),el('div','',value));parent.append(row);}
 add(rp,'Âge',age);add(rp,'Sexe',val('Sexe du personnage'));const clan=el('div','pm-field');clan.hidden=true;clan.append(el('small','','Clan'),el('div','pm-clan-value'));rp.append(clan);add(rp,'Rang',rankText);
 const color=val('Couleur de dialogue');if(color){const row=el('div','pm-field');row.append(el('small','','Couleur de dialogue'));const code=el('button','pm-copy',color);code.type='button';if(/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(color)){const sw=el('span','pm-swatch');sw.style.backgroundColor=color;code.prepend(sw);}code.onclick=async()=>{try{await navigator.clipboard.writeText(color);code.lastChild.textContent='Copié !';setTimeout(()=>{code.lastChild.textContent=color;},1000);}catch(e){window.prompt('Copier la couleur',color);}};row.append(code);rp.append(row);}
 add(hrp,'Pronoms',val('Pronoms du joueur'));add(hrp,'Disponibilité RP',val('Disponibilité RP'));add(hrp,"Date d'inscription",val("Date d'inscription"));add(hrp,'Messages',val('Messages'));add(hrp,'Monnaie',val('Points','Monnaie'));add(hrp,'Crédits avatar',val('Crédits avatar','Crédit Avatar'));
 const accounts=field('Autres comptes');if(accounts&&accounts.textContent.trim()){const box=el('div','pm-field pm-accounts');box.append(el('small','','Autres comptes'));const clone=accounts.cloneNode(true);clone.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));const lines=clone.textContent.trim().split(/\n+/);lines.forEach(s=>{const match=s.match(/https?:\/\/\S+|\/u\d+/);const href=match&&url(match[0],true);box.append(href?link(s.replace(match[0],'').trim()||match[0],href):el('div','',s));});hrp.append(box);}
 // Les champs non ciblés restent consultables ; aucun contenu natif n'est supprimé.
 const known=['icône du personnage','âge du personnage','sexe du personnage','pronoms du joueur','couleur de dialogue','disponibilité rp','crédits avatar','crédit avatar','carnet','autres comptes','messages',"date d'inscription",'points','monnaie'].map(norm);fields.forEach((v,k)=>{if(!known.includes(k)&&v.textContent.trim()){const row=el('div','pm-field');row.append(el('small','',v.closest('.user_field').querySelector('.field_label')?.textContent.trim()),el('div','',v.textContent.trim()));hrp.append(row);}});
 const tabs=el('div','pm-tabs');tabs.setAttribute('role','tablist');const panels=[photo,rp,hrp];['Avatar','Personnage','Joueur'].forEach((label,i)=>{const b=el('button','pm-tab');b.append(icon(['photo','character','player'][i]));b.type='button';b.title=label;b.setAttribute('aria-label',label);b.setAttribute('role','tab');b.setAttribute('aria-selected',String(i===0));const uid='pm-'+post.id+'-'+i;panels[i].id=uid;panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-label',label);b.setAttribute('aria-controls',uid);panels[i].hidden=i!==0;b.onclick=()=>{panels.forEach((p,j)=>p.hidden=j!==i);[...tabs.children].forEach((x,j)=>x.setAttribute('aria-selected',String(j===i)));};tabs.append(b);});panel.append(...panels);const sticky=el('div','pm-sticky');sticky.append(panel,tabs);profile.append(sticky);polishActions(details);banner.hidden=false;post.classList.add('pm-enhanced');post.dataset.pmReady='1';post.dataset.pmVersion='7.7.1';
 const apply=g=>{post.style.setProperty('--pm-clan',g.color);post.style.setProperty('--pm-name-color',g.id?g.color:'var(--pb-warning-bg)');post.style.setProperty('--pm-art',`url("${g.image}")`);post.dataset.pmGroup=g.key;clan.hidden=!g.name;clan.querySelector('.pm-clan-value').textContent=g.name;};
 if(window.PBGroupes?.version==='7.7.1'){const primary=PBGroupes.nativeGroup(pseudo);post.dataset.pmNativeGroup=primary?.id||'';apply(PBGroupes.neutral);PBGroupes.resolve(id,primary).then(r=>{apply(r.group);post.dataset.pmGroupState=r.state;post.dataset.pmMatches=(r.matches||[]).join(',');}).catch(e=>{post.dataset.pmGroupState='unverified';console.warn('PB Groupes',e);});}else {post.dataset.pmGroupState='config-version-mismatch';console.warn('PB 7.7.1 : fichier PB_groupes.js?v=1700 manquant ou remplacé par une autre version.');}
 }catch(e){console.warn('PB Messages',post.id,e);}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
