/* HYBRIDE V4.1 — private character and cosmetic collective presentation. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core'),require('./social'));else root.HybridRPG=factory(root.HybridCore,root.HybridSocial);})(globalThis,(C,S)=>{
'use strict';
const CHAPTERS=[
 ['L’Hiver de fer','❄','La constance traverse les jours froids.'],['Le Serment des cimes','◇','Un pas commun vaut davantage qu’un sprint solitaire.'],
 ['Le Vent des départs','≋','La saison change, le chemin continue.'],['L’Éveil des pistes','✦','Les chemins se rouvrent à votre rythme.'],
 ['La Route des horizons','⌁','De nouveaux horizons se dessinent ensemble.'],['Le Pacte du soleil','☼','La lumière accompagne vos efforts.'],
 ['Les Sentiers ardents','△','La régularité ne craint pas les saisons.'],['La Veille d’été','◈','Avancez ensemble, même à petits pas.'],
 ['La Rentrée des voyageurs','⟡','Après chaque détour, le chemin reprend.'],['Le Cercle des brumes','◎','Les pas partagés dissipent les brumes.'],
 ['Les Veilleurs du seuil','⬡','La persévérance éclaire la saison sombre.'],['La Dernière lumière','✧','Chaque effort compte avant le prochain chapitre.']
];
function chapter(month){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return null;
 const [name,glyph,lore]=CHAPTERS[Number(month.slice(5))-1];return {month,name,glyph,lore};
}
function characterClass(state,today=C.isoDate()){
 const start=C.addDays(today,-59),days=new Set(),disciplines=new Set(),weeks=new Set();let strength=0,run=0,other=0;
 const add=(a,sport)=>{if(a.date<start||a.date>today)return;days.add(a.date);disciplines.add(sport);weeks.add(C.weekOf(a.date));if(sport==='strength')strength++;else if(sport==='run')run++;else other++;};
 for(const w of state.workouts||[])add(w,'strength');for(const r of state.runs||[])add(r,'run');for(const a of state.activities||[])add(a,a.sport);
 const total=strength+run+other;let id='explorer',name='L’Explorateur',glyph='◇';
 if(days.size>=5&&total>=6){
  if(strength>=2&&run>=2&&Math.min(strength,run)/Math.max(strength,run)>=.35&&strength+run>=total*.6){id='hybrid';name='L’Hybride';glyph='⬡';}
  else if(disciplines.size>=3&&other>=total*.4){id='adventurer';name='L’Aventurier';glyph='△';}
  else if(strength>total/2){id='strength';name='L’Avant-garde';glyph='▰';}
  else if(run>total/2){id='run';name='Le Rôdeur';glyph='↗';}
  else if(weeks.size>=4){id='consistent';name='Le Persévérant';glyph='✦';}
 }
 return {id,name,glyph,start,end:today,total,days:days.size,strength,run,other};
}
function ownSheet(state,today=C.isoDate()){
 const score=C.calculate(state,today),title=S.equipped(state,today);
 return {display_name:state.profile.name,rank:score.rank.name,title:title?.name||'',weeks:Object.values(score.weeks).sort((a,b)=>a.week.localeCompare(b.week)).slice(-9).map(w=>({week:w.week,valid:w.valid,paused:w.paused,progress:C.completion(w)})),character:characterClass(state,today),xp:score.xp,validated:score.validated,own:true};
}
function campaign(weeks,today=C.isoDate()){
 const current=C.weekOf(today),map=new Map((Array.isArray(weeks)?weeks:[]).map(w=>[w.week,w]));
 return Array.from({length:9},(_,i)=>{const week=C.addDays(current,(i-8)*7),w=map.get(week);return {week,status:!w?'unknown':w.paused?'camp':w.valid?'complete':week===current?'current':'inactive'};});
}
function chronicles(state,today=C.isoDate()){
 return (state.circleAwards||[]).filter(a=>a.date<=today&&chapter(a.month)).map(a=>({...chapter(a.month),date:a.date,xp:a.xp})).sort((a,b)=>b.month.localeCompare(a.month));
}
function rareEvents(before,after,today=C.isoDate()){
 const old=new Set((before?.notifications||[]).map(n=>n.id)),candidates=(after.notifications||[]).filter(n=>!n.read&&!old.has(n.id)&&/^(title:|circle-award:|phase:)/.test(n.id));
 if(!candidates.length)return [];
 const hidden=new Set(candidates.some(n=>n.id.startsWith('title:'))?S.titles(after,today).filter(t=>t.hidden&&t.unlocked).map(t=>'title:'+t.id):[]),awards=new Set((after.circleAwards||[]).filter(a=>a.date<=today).map(a=>'circle-award:'+a.month));
 return candidates.filter(n=>hidden.has(n.id)||awards.has(n.id)||/^phase:[1-4]$/.test(n.id));
}
function echo(t){
 if(t.hidden&&!t.unlocked)return '';
 if(t.id.startsWith('circle-')||t.id==='pact')return 'Le chemin prend tout son sens quand il est partagé.';
 if(t.id.startsWith('runner')||['cap25','centurion'].includes(t.id))return 'Chaque foulée prolonge le voyage.';
 if(t.id==='iron'||t.id==='breaker'||t.id==='force')return 'La force se construit au fil des efforts.';
 if(t.id==='return')return 'Revenir est déjà une victoire.';
 return 'La constance vaut plus que la précipitation.';
}
return {chapter,characterClass,ownSheet,campaign,chronicles,rareEvents,echo};
});
