/* PB Phase 5.3.2 — Ajout isolé de l'atlas au guidebook existant. */
(function(){
'use strict';
const origin='https://lilitwist.github.io';
const url=origin+'/propheties-begin/atlas-demetaura.html?v=20261221-155437-70788a';
const data=window.PBGuideContent;
if(!data||!Array.isArray(data.sections)){console.error('PB Atlas : contenus du guidebook indisponibles.');return;}
const group=data.sections.find(g=>g.chapters.some(c=>c.key==='Territoires'));
if(!group){console.error('PB Atlas : rubrique Territoires introuvable.');return;}
if(!group.chapters.some(c=>c.key==='Atlas de Demetaura')){
const index=group.chapters.findIndex(c=>c.key==='Territoires');
group.chapters.splice(index+1,0,{key:'Atlas de Demetaura',title:'Atlas de Demetaura',html:'<p>Explorez les territoires et les lieux remarquables de Demetaura.</p><iframe id="pb-atlas-frame" title="Carte interactive de Demetaura" allow="fullscreen" allowfullscreen style="display:block;width:100%;height:900px;border:0;margin-top:12px;border-radius:12px"></iframe>'});
}
function theme(){return document.documentElement.dataset.colorScheme==='dark'?'dark':'light';}
function frame(){return document.getElementById('pb-atlas-frame');}
function sendTheme(){const f=frame();if(f&&f.contentWindow)f.contentWindow.postMessage({type:'pb-atlas-theme',theme:theme()},origin);}
function mount(){const f=frame();if(!f||f.dataset.mounted)return;f.dataset.mounted='1';f.addEventListener('load',sendTheme);f.src=url;}
window.addEventListener('message',function(e){const f=frame();if(!f||e.origin!==origin||e.source!==f.contentWindow||!e.data||e.data.type!=='pb-atlas-height'||!Number.isFinite(e.data.height))return;f.style.height=Math.max(300,Math.min(4000,e.data.height))+'px';});
new MutationObserver(sendTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-color-scheme']});
function start(){const target=document.getElementById('book-content');if(!target)return;new MutationObserver(mount).observe(target,{childList:true,subtree:true});mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
