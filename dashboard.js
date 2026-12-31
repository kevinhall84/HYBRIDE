/* HYBRIDE V4 — presentational helpers; no persistence or scoring changes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HybridDashboard=api;})(globalThis,()=>{
'use strict';
function notificationGroups(notifications){
 const all=notifications.filter(n=>!n.read).sort((a,b)=>b.at.localeCompare(a.at)),seen=new Set(),groups=[];
 for(const n of all){if(seen.has(n.id))continue;let group={...n,ids:[n.id]};
  if(n.kind==='xp'&&n.id.startsWith('xp:')&&!n.id.startsWith('xp:correction:')){
   const ids=n.id.slice(3).split(',');const activities=all.filter(a=>a.kind==='activity'&&ids.includes(a.id.slice(9)));
   if(ids.length===1&&activities.length===1&&!seen.has(activities[0].id)){const a=activities[0];group={...group,title:n.title+' · '+a.detail,detail:a.title,ids:[n.id,a.id]};}
  }else if(n.kind==='activity'){
   const xp=all.find(a=>a.kind==='xp'&&a.id.startsWith('xp:')&&a.id.slice(3).split(',').includes(n.id.slice(9))&&a.id.slice(3).split(',').length===1);
   if(xp&&!seen.has(xp.id))group={...n,title:xp.title+' · '+n.detail,detail:n.title,ids:[n.id,xp.id]};
  }
  group.ids.forEach(id=>seen.add(id));groups.push(group);
 }
 return groups;
}
function goalTarget(type,input){
 const v=String(input??'').trim();
 if(type==='run5k'&&/^\d{1,3}:[0-5]\d$/.test(v)){const [m,s]=v.split(':').map(Number);return m*60+s;}
 const n=Number(v);return !v||!Number.isFinite(n)||n<=0||(['reps','run5k'].includes(type)&&!Number.isInteger(n))?NaN:n;
}
function home({state,today,C,S,esc,fmt,shortDate,bar,section,titleBadge,wrappedHome,recoveryBanner,draft}){
 const score=C.calculate(state,today),w=score.current,next=score.next,quests=C.questList(w.week),done=state.quests[w.week]||[],paused=w.paused,streak=S.streak(score),equipped=S.equipped(state,today),rare=S.rareQuest(w.week),last=[...state.weights].sort((a,b)=>b.date.localeCompare(a.date))[0];
 const metrics=[['Musculation',w.muscu,w.targets.strength],['Course',w.run,w.targets.run],['Autres sports',w.other,w.targets.other]];
 const remain=metrics.filter(([_,n,t])=>n<t).map(([label,n,t])=>(t-n)+' '+label.toLowerCase());
 const rankClass='rank-tier-'+score.rank.name.replace('+','').toLowerCase();
 const ranked=next?'<div class="rank-progress"><div class="progress-label"><span>XP vers '+next.name+'</span><strong>'+fmt(score.xp)+' / '+fmt(next.xp)+'</strong></div>'+bar(score.xp,next.xp)+'<div class="progress-label"><span>Semaines validées</span><strong>'+score.validated+' / '+next.weeks+'</strong></div>'+bar(score.validated,next.weeks,'purple')+'</div>':'<p class="muted">Rang maximal acquis.</p>';
 const context=!state.profile.configured?'<button class="primary block" data-tab="profile">Créer mon profil</button>':draft?'<button class="primary block" data-tab="strength">Reprendre '+esc(C.planName(draft.plan,state.profile))+'</button>':paused?'<strong>Campement · récupération</strong><p class="muted">Pause active · aucun malus d’inactivité.</p>':w.valid?'<strong>Semaine validée ✓</strong>':'<strong>'+esc(remain.length?'À faire : '+remain.join(' · '):'À ton rythme')+'</strong>';
 return `<div class="welcome"><div><p class="eyebrow">JOURNAL PERSONNEL</p><h1>Salut, ${esc(state.profile.name)}.</h1>${equipped?titleBadge(equipped):'<button class="title-choose" data-tab="titles">Choisir mon titre →</button>'}</div><span class="tag">${shortDate(w.week)} – ${shortDate(C.addDays(w.week,6))}</span></div>
 <div class="card rank-card ${rankClass} ${score.rank.name==='SS'?'rank-ss':''}"><div class="rank-top"><div><p class="rank-label">RANG ACQUIS · ${esc(score.rank.title.toUpperCase())}</p><div class="xp-total">${fmt(score.xp)} <small>XP</small></div><p class="muted">🔥 ${streak.current} semaine(s) active(s)</p></div><div class="rank-orb"><span class="rank-letter">${score.rank.name}</span></div></div>${ranked}<button class="small-btn block character-link" data-action="character-self">Ma fiche de personnage →</button></div>
 <div class="card today-context ${paused?'camp':''}">${context}</div>
 <div class="quick-actions"><button data-tab="strength"><span>▰</span>Muscu</button><button data-tab="run"><span>↗</span>Course</button><button data-tab="activities"><span>＋</span>Sport</button><button data-tab="weight"><span>◒</span>Poids${last?' <small>'+fmt(last.kg,2)+' kg</small>':''}</button></div>
 <div class="card week-compact"><div class="spaced"><h2>Ma semaine</h2><button class="small-btn" data-action="weekly-report">Bilan</button></div>${metrics.map(([label,n,t])=>`<div class="week-line"><span>${label}</span><div class="segments">${Array.from({length:Math.max(t,1)},(_,i)=>'<span class="'+(i<n?'on':'')+'"></span>').join('')}</div><strong>${t===0?n+' · facultatif':n+'/'+t}</strong></div>`).join('')}<div class="spaced"><span class="muted">+${fmt(w.raw)} XP cette semaine</span><button class="small-btn" data-tab="recovery">Sensations ?</button></div>${state.recovery.some(r=>r.date===today&&(r.pain||r.fatigue>=4||r.soreness>=4))?recoveryBanner(true):''}</div>
 <div class="section">${section('Quêtes de la semaine','<span class="pill">'+done.length+'/3</span>')}${quests.map(q=>`<button class="quest ${done.includes(q.id)?'completed':''}" data-action="quest" data-id="${q.id}" aria-pressed="${done.includes(q.id)}"><span class="check" aria-hidden="true">${done.includes(q.id)?'✓':''}</span><div class="quest-info"><h3>${q.name}</h3><div class="muted">${q.detail} · ${q.time}</div></div><span class="quest-xp">+30 XP</span></button>`).join('')}</div>
 ${rare&&!paused?'<details class="card"><summary>✦ Quête rare · '+esc(rare.name)+'</summary><p>'+esc(rare.detail)+'</p></details>':''}
 <div class="card pause"><div><strong>Campement</strong><p class="muted">${paused?'Pause active':'Activer une pause sans malus'}</p></div><button class="switch" data-action="pause" aria-label="Pause de la semaine" aria-pressed="${paused}"></button></div><button class="small-btn block" data-action="pause-periods">Gérer les périodes</button>
 <div class="section"><button class="small-btn block" data-tab="titles">Mes titres et récompenses →</button>${wrappedHome()}</div>`;
}
return {home,notificationGroups,goalTarget};
});
