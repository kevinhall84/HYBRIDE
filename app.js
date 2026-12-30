'use strict';
(() => {
const C=window.HybridCore,F=window.HybridFit,P=window.HybridProgress,S=window.HybridSocial,N=window.HybridNotifications,V=window.HybridPerformance,W=window.HybridWrapped,Q=window.HybridCircle,KEY='hybride-journal-v1',DRAFT='hybride-draft-v1';
const main=document.querySelector('#main'),dialog=document.querySelector('#dialog'),toastEl=document.querySelector('#toast');
let today=C.isoDate(),state,tab='home',draft=null,runEdit=null,fitPending=[],toastTimer,storageBlocked=false,offlineReady=false,formDirty=false,recoveryDate=null,friendData=null,friendMessage="",friendLoading=false,friendEpoch=0,activityEdit=null,activityRepeat=null,runRepeat=null,monthKey=null,selectedExercise=null,wrappedKey=null,wrappedSlide=0,circleData=null,wrappedCollective=false;
const fmt=(n,d=0)=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:d});
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const dateText=s=>new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
const shortDate=s=>new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const latest=arr=>[...arr].reverse().sort((a,b)=>b.date.localeCompare(a.date));
const copy=x=>JSON.parse(JSON.stringify(x));
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function toast(msg){toastEl.classList.remove('reward-toast');toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),4000);}
function celebrate(previous,date,message){
 const before=C.calculate(previous,today),after=C.calculate(state,today),delta=after.xp-before.xp;
 const owned=new Set(S.titles(previous,today).filter(t=>t.unlocked).map(t=>t.id)),newTitles=S.titles(state,today).filter(t=>t.unlocked&&!owned.has(t.id));
 const oldEvents=new Set(S.recordEvents(previous).map(e=>e.date+':'+e.id));
 const records=S.recordEvents(state).filter(e=>e.date===date&&!oldEvents.has(e.date+':'+e.id));
 const changes=[...records.map(r=>C.CATALOG[r.id].name+' : '+[r.load?'+'+fmt(r.load,2)+' kg':null,r.reps?'+'+r.reps+' répétition(s)':null].filter(Boolean).join(' · ')),...newTitles.map(t=>'✦ '+t.name)];
 const threshold=before.next?.xp||Math.max(1,after.xp),p1=clamp(before.xp/threshold*100,0,100),p2=clamp(after.xp/threshold*100,0,100);
 const gain=delta>0?'+'+fmt(delta)+' XP':delta<0?fmt(delta)+' XP':'0 XP';
 const content='<p class="eyebrow">'+esc(message)+'</p><strong class="reward-gain">'+gain+'</strong><div class="reward-track" role="progressbar" aria-label="Progression XP" aria-valuenow="'+Math.round(p2)+'" aria-valuemax="100"><span style="--from:'+p1+'%;--to:'+p2+'%"></span></div><p class="muted">'+fmt(after.xp)+' XP au total'+(delta===0?' · aucun XP supplémentaire':'')+'</p>'+changes.map(x=>'<p class="reward-detail">'+esc(x)+'</p>').join('');
 if(C.RANKS.indexOf(after.rank)>C.RANKS.indexOf(before.rank)){
  showDialog('<div class="system-rank '+(after.rank.name==='SS'?'system-ss':'')+'"><p class="eyebrow">FENÊTRE SYSTÈME · RANG SUPÉRIEUR</p><div class="rank-letter">'+esc(after.rank.name)+'</div><h2>Rang '+esc(after.rank.name)+' atteint</h2><p class="rank-title">'+esc(after.rank.title)+'</p>'+content+'<button class="primary block" data-action="dialog-close">Continuer</button></div>');return;
 }
 clearTimeout(toastTimer);toastEl.innerHTML=content;toastEl.classList.add('show','reward-toast');toastTimer=setTimeout(()=>toastEl.classList.remove('show','reward-toast'),6500);
}
const Sync=window.HybridSync;
function initial(journal,uid,legacy){
 state=C.cleanBackup(journal,C.isoDate());today=C.isoDate();monthKey=null;selectedExercise=null;wrappedKey=null;wrappedSlide=0;wrappedCollective=false;circleData=null;tab='home';friendData=null;friendMessage='';friendLoading=false;friendEpoch++;activityEdit=null;activityRepeat=null;runRepeat=null;draft=null;runEdit=null;fitPending=[];storageBlocked=false;recoveryDate=null;
 try{const dk=Sync.draftKey();const saved=localStorage.getItem(dk);const rawDraft=saved; // v1 drafts have no account identity; never reuse for another user
 if(rawDraft){const obj=JSON.parse(rawDraft);if(obj&&C.PLANS[obj.plan]&&obj.rows&&typeof obj.rows==='object'&&C.validDate(obj.date,today)){draft=obj;if(draft.plan==='B'&&!draft.id&&draft.rows.rowone&&!draft.rows.row&&draft.rows.rowone.every(r=>r.reps===''&&r.load==='')){draft.rows.row=draft.rows.rowone;delete draft.rows.rowone;}localStorage.setItem(dk,JSON.stringify(obj));}}
 }catch(e){toast('Brouillon local illisible.');}
 persistRank();ensureWrapped();render();
}
function persist(next,force=false){
 try{
  next=C.cleanBackup(next,today);if(state&&!force&&N)N.collect(state,next,today);next.notifications.push(...W.notificationEntries(next,today));const score=C.calculate(next,today);next.rank=score.rank.name;
  Sync.setLocal(next);state=next;notificationBadge();storageBlocked=false;return true;
 }catch(e){toast(e.message||'Impossible d’enregistrer. Vérifie le stockage local.');return false;}
}
function ensureWrapped(){if(!state)return;const entries=W.notificationEntries(state,today);if(entries.length){const next=copy(state);next.notifications.push(...entries);persist(next,true);}}
function persistRank(){const rank=C.calculate(state,today).rank.name;if(rank!==state.rank)persist({...state,rank});}
function update(fn){const next=copy(state);fn(next);if(persist(next)){render();return true;}return false;}
function saveDraft(){try{const dk=Sync.draftKey();if(!dk)return;if(draft)localStorage.setItem(dk,JSON.stringify(draft));else localStorage.setItem(dk,'null');}catch{}}
function readDraft(){
 if(!draft||!document.querySelector('#strength-form'))return;
 const form=document.querySelector('#strength-form');draft.date=form.elements.date.value;draft.note=form.elements.note.value;draft.startTime=form.elements.startTime?.value||'';
 for(const e of C.planExercises(draft.plan,draft.rows)){
  for(const [i,row] of draft.rows[e.id].entries()){
   row.reps=form.elements[e.id+'-r'+i]?.value??'';row.load=form.elements[e.id+'-l'+i]?.value??'';
  }
 }saveDraft();
}
function navigate(next){readDraft();if(next==='recovery')recoveryDate=today;tab=next;render();window.scrollTo(0,0);if(next==='friends')refreshFriends();}
function bar(value,max,style=''){return '<div class="bar '+style+'" role="progressbar" aria-valuenow="'+Math.round(clamp(value,0,max))+'" aria-valuemax="'+max+'" aria-label="Progression"><span style="width:'+clamp(value/max*100,0,100)+'%"></span></div>';}
function section(title,other=''){return '<div class="section-title"><h2>'+title+'</h2>'+other+'</div>'}
function progressMetric(title,n,target){return '<div class="card week-card"><div class="metric-name">'+title+' <span>'+target+'/sem.</span></div><div class="num">'+n+' <small>/ '+target+'</small></div>'+bar(n,Math.max(1,target))+'<p class="muted" style="margin-top:7px">'+Math.min(n,3)*100+' XP · '+(target===0?'Facultatif':n>=target?'Objectif atteint':(target-n)+' à faire')+'</p></div>';}
function home(){
 const score=C.calculate(state,today),w=score.current,next=score.next,quests=C.questList(w.week),done=state.quests[w.week]||[],currentWeight=latest(state.weights)[0];
 const rankProgress=next?'<div class="rank-progress"><div><div class="progress-label"><span>XP vers le rang '+next.name+'</span><strong>'+fmt(score.xp)+' / '+fmt(next.xp)+'</strong></div>'+bar(score.xp,next.xp)+'</div><div><div class="progress-label"><span>Semaines validées</span><strong>'+score.validated+' / '+next.weeks+'</strong></div>'+bar(score.validated,next.weeks,'purple')+'</div></div>':'<p class="notice">Rang maximal acquis. Continue à construire ta régularité.</p>';
 const paused=state.pauses.includes(w.week),streak=S.streak(score),rare=S.rareQuest(w.week),equipped=S.equipped(state,today);
 return `<div class="welcome"><div><p class="eyebrow">JOURNAL PERSONNEL</p><h1>Salut, ${esc(state.profile.name)}.</h1>${equipped?titleBadge(equipped):'<button class="title-choose" data-tab="titles">Choisir mon titre →</button>'}</div><span class="tag">${shortDate(w.week)} – ${shortDate(C.addDays(w.week,6))}</span></div>
 <div class="card rank-card ${score.rank.name==='SS'?'rank-ss':''}"><div class="rank-top"><div><p class="rank-label">RANG ACQUIS · ${esc(score.rank.title.toUpperCase())}</p><div class="xp-total">${fmt(score.xp)} <small>XP</small></div><p class="muted">${score.validated} semaine${score.validated===1?'':'s'} validée${score.validated===1?'':'s'}</p></div><div class="rank-orb"><span class="rank-letter">${score.rank.name}</span></div></div>${rankProgress}</div><div class="card spaced streak-card"><div><h3>🔥 ${streak.current} semaine${streak.current!==1?'s':''} active${streak.current!==1?'s':''} de suite</h3><p class="muted">Record : ${streak.best} · Les pauses préservent la série.</p></div></div>${rare&&!paused?'<div class="card rare-card"><p class="eyebrow">✦ QUÊTE RARE</p><h2>'+esc(rare.name)+'</h2><p>'+esc(rare.detail)+'</p><p class="notice">'+(S.titles(state,today).find(t=>t.id===rare.id)?.unlocked?'Titre débloqué':'Titre cosmétique · aucun XP supplémentaire')+'</p></div>':''}
 ${!state.profile.configured?'<div class="card"><h2>Bienvenue dans HYBRIDE</h2><p class="notice">Configure ton parcours en quelques clics.</p><button class="primary block" data-tab="profile">Créer mon profil</button></div>':''}${S?'<button class="small-btn block" style="margin-top:8px" data-tab="titles">✦ Mes titres · '+S.titles(state,today).filter(t=>t.unlocked).length+'/'+S.titles(state,today).length+' →</button>':''}${wrappedHome()}<div class="card quick-add"><div class="spaced"><h2>Ajouter une activité</h2><button class="small-btn" data-tab="calendar">Calendrier</button></div><div class="quick-grid"><button class="primary" data-tab="strength">+ Muscu</button><button class="secondary" data-tab="run">+ Course</button><button class="secondary" data-tab="activities">+ Sport</button></div></div><div class="section">${recoveryBanner(true)}</div><div class="section">${section('Cette semaine','<span class="muted">Lun. → dim.</span>')}<div class="week-grid">${progressMetric('Musculation',w.muscu,w.targets.strength)}${progressMetric('Course',w.run,w.targets.run)}${w.targets.other||w.other?progressMetric('Autres sports',w.other,w.targets.other):''}</div>
 <div class="card week-summary"><div><strong>${w.valid?'Semaine validée ✓':w.paused?'Semaine en pause':'Objectifs personnels'}</strong><p class="muted">${w.valid?'Objectif de régularité atteint':'Bonus de validation : +100 XP'}</p></div><span class="gain">+${fmt(w.raw)} XP</span></div>
 <button class="small-btn block" style="margin-top:8px" data-action="weekly-report">Bilan hebdomadaire</button></div>
 <div class="section">${mainQuestCard(false)}</div><div class="section">${section('Quêtes de la semaine','<span class="pill">'+done.length+'/3</span>')}${quests.map(q=>`<button class="quest ${done.includes(q.id)?'completed':''}" data-action="quest" data-id="${q.id}" aria-pressed="${done.includes(q.id)}"><span class="check" aria-hidden="true">${done.includes(q.id)?'✓':''}</span><div class="quest-info"><h3>${q.name}</h3><div class="muted">${q.detail} · ${q.time}</div></div><span class="quest-xp">+30 XP</span></button>`).join('')}</div>
 <div class="section"><div class="card pause"><div><strong>Pause cette semaine</strong><p class="muted">${paused?'Activée : aucun malus d’inactivité.':'Maladie, blessure ou vacances : pas de malus.'}</p></div><button class="switch" data-action="pause" aria-label="Pause de la semaine" aria-pressed="${paused}"></button></div><div class="card spaced"><div><h3>Périodes de pause</h3><span class="muted">${C.pauseGroups(state.pauses).length} période(s) enregistrée(s)</span></div><button class="small-btn" data-action="pause-periods">Gérer →</button></div><div class="card spaced"><div><h3>${state.profile.weightTarget===null?'Suivi du poids':'Objectif '+fmt(state.profile.weightTarget,1)+' kg'}</h3><span class="muted">${currentWeight?fmt(currentWeight.kg,2)+' kg · '+dateText(currentWeight.date):'Aucune pesée enregistrée'}</span></div><button class="small-btn" data-tab="weight">Suivi →</button></div></div>
 ${Sync.lastExport&&C.dayNumber(today)-C.dayNumber(Sync.lastExport()||state.createdWeek)>=30?'<div class="card spaced"><div><h3>Sauvegarde mensuelle</h3><p class="muted">Pense à exporter tes données JSON.</p></div><button class="small-btn" data-action="export">Exporter</button></div>':''}<div class="section">${section('Semaines passées')}<div class="card">${Object.values(score.weeks).filter(x=>x.week!==w.week).sort((a,b)=>b.week.localeCompare(a.week)).slice(0,8).map(x=>`<div class="list-row"><div class="row-meta"><strong>${shortDate(x.week)} – ${shortDate(C.addDays(x.week,6))}</strong><div class="muted">${x.muscu} muscu · ${x.run} course${x.run===1?'':'s'}${x.other?' · '+x.other+' sport(s)':''}${x.valid?' · validée':''}${x.paused?' · pause':''}${x.penalty?' · malus −100':''}</div></div><strong class="${x.xp<0?'warning':''}">${x.xp>0?'+':''}${x.xp} XP</strong></div>`).join('')||'<p class="history-empty">Ton historique hebdomadaire apparaîtra ici.</p>'}</div></div>`;
}
function pausePeriods(){
 const groups=C.pauseGroups(state.pauses);
 showDialog(`<h2>Périodes de pause</h2><p>Une période neutralise seulement le malus des semaines qu’elle touche, même si les dates sont partielles. Les activités et XP restent comptés.</p>
 <form id="pause-form"><label class="field"><span>Début</span><input name="start" type="date" min="${state.createdWeek}" max="${C.addDays(today,730)}" value="${today}" required></label><label class="field"><span>Fin incluse</span><input name="end" type="date" min="${state.createdWeek}" max="${C.addDays(today,730)}" value="${today}" required></label><button class="primary block" type="submit">Ajouter la période</button></form>
 <div class="section"><h3>Semaines mises en pause</h3>${groups.map(g=>`<div class="list-row"><div class="row-meta"><strong>${dateText(g.first)} – ${dateText(C.addDays(g.last,6))}</strong><span class="muted">${Math.round(C.weekDiff(g.last,g.first))+1} semaine(s)</span></div><button class="icon-btn" data-action="remove-pause" data-id="${g.first}" data-end="${g.last}" aria-label="Retirer cette période">×</button></div>`).join('')||'<p class="history-empty">Aucune pause planifiée.</p>'}</div><button class="secondary block" data-action="dialog-close">Fermer</button>`);
}
async function cloudHistory(){
 showDialog('<h2>Sauvegardes automatiques</h2><p>Chargement…</p><button class="secondary block" data-action="dialog-close">Fermer</button>');
 try{
  const rows=await Sync.history();if(!dialog.open)return;
  showDialog(`<h2>Sauvegardes automatiques</h2><p>Versions récentes et dernières sauvegardes quotidiennes, dans la limite de 30 jours et de l’espace prévu. Restaurer une version crée une nouvelle révision.</p>${rows.map(r=>`<div class="list-row"><div class="row-meta"><strong>Révision ${r.revision}</strong><span class="muted">${esc(new Date(r.updated_at).toLocaleString('fr-FR'))}</span></div><button class="small-btn" data-action="history-preview" data-id="${r.revision}">Voir</button></div>`).join('')||'<p class="history-empty">Aucune sauvegarde disponible.</p>'}<button class="secondary block" data-action="dialog-close">Fermer</button>`);
 }catch(e){if(dialog.open)showDialog(`<h2>Sauvegardes</h2><p>${esc(e.message||'Récupération impossible.')}</p><button class="secondary block" data-action="dialog-close">Fermer</button>`);}
}
function restoreJournal(incoming){
 const next=C.preserveAchievements(state,{...incoming,profile:state.profile,goals:state.goals,notifications:state.notifications,garminSeen:state.garminSeen});
 if(persist(next,true)){draft=null;saveDraft();runEdit=null;fitPending=[];render();toast('Sauvegarde restaurée. Synchronisation en cours.');}
}
async function previewHistory(revision){
 try{
  const incoming=await Sync.loadHistory(revision);if(!dialog.open)return;
  showDialog(`<h2>Révision ${revision}</h2><p>${incoming.workouts.length} séance(s) muscu · ${incoming.runs.length} course(s) · ${incoming.weights.length} pesée(s) · ${incoming.recovery.length} bilan(s) récupération.</p><p>Les données actuelles seront remplacées, mais les paliers acquis restent conservés ; le rang est recalculé sur l’historique restauré. Une nouvelle sauvegarde sera créée.</p><div class="footer-buttons"><button class="primary" id="restore-history">Restaurer cette version</button><button class="secondary" id="export-history">Exporter cette version JSON</button><button class="secondary" data-action="history">Retour</button></div>`);
  document.querySelector('#restore-history').addEventListener('click',()=>confirmAction('Restaurer cette révision ?', 'Les activités, quêtes, pesées, bilans et pauses seront remplacés par cette version.',()=>restoreJournal(incoming)),{once:true});
  document.querySelector('#export-history').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(incoming,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='hybride-revision-'+revision+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);});
 }catch(e){toast(e.message||'Sauvegarde indisponible.');}
}
function strength(){
 if(draft)return workoutForm();
 return `<p class="eyebrow">ENTRAÎNEMENT</p><h1>Musculation</h1><p class="page-sub">Tes séances personnelles, à alterner selon tes objectifs. Garde environ 2 répétitions en réserve et ajuste à ta récupération.</p>${recoveryBanner(false)}<div class="plan-cards">${Object.entries(C.PLANS).map(([k,p])=>`<button class="plan" data-action="start" data-plan="${k}"><span class="letter">${k}</span><strong>${p.title}</strong><span class="muted">${C.planExercises(k,{},state.profile).length} exercices</span><span class="start">Démarrer →</span></button>`).join('')}</div><button class="small-btn block" style="margin:12px 0" data-tab="program">Personnaliser mes exercices</button><div class="card section"><h3>Repères d’entraînement</h3><p class="notice">Échauffement progressif 5–8 min. Repos 60–120 s entre les séries, davantage si nécessaire. Au moins un jour de récupération entre A et B si possible. Ne force pas sur une douleur.</p></div><div class="section">${section('Séances enregistrées','<span class="muted">'+state.workouts.length+'</span>')}<div class="card">${latest(state.workouts).map(w=>`<div class="list-row"><div class="row-meta"><strong>Séance ${w.plan} · ${C.PLANS[w.plan].title}</strong><div class="muted">${dateText(w.date)} · ${Object.values(w.exercises).flat().length} séries</div></div><button class="icon-btn" data-action="workout-detail" data-id="${esc(w.id)}" aria-label="Voir séance ${w.plan}">→</button></div>`).join('')||'<p class="history-empty">Aucune séance enregistrée.</p>'}</div></div>`;
}
function previousFor(plan,exercise,date,exclude){return latest(state.workouts.filter(w=>(w.plan===plan||exercise==='row')&&w.id!==exclude&&w.date<=date&&w.exercises[exercise]?.length))[0];}
function startWorkout(plan,existing){
 const p=C.PLANS[plan];draft={plan,date:existing?.date||today,startTime:existing?.startTime||'',note:existing?.note||'',id:existing?.id||null,rows:{}};
 for(const e of C.planExercises(plan,existing?.exercises||{},state.profile)){const old=existing?.exercises[e.id]||[];draft.rows[e.id]=Array.from({length:Math.max(e.sets,old.length)},(_,i)=>({reps:old[i]?.reps?.toString()||'',load:old[i]?.load?.toString()||''}));}
 saveDraft();tab='strength';render();window.scrollTo(0,0);
}
function workoutForm(){
 const p=C.PLANS[draft.plan];
 return `<button class="back" data-action="cancel-workout">← Séances</button><p class="eyebrow">SÉANCE ${draft.plan}</p><h1>${p.title}</h1><p class="page-sub">${p.description}</p>${recoveryBanner(false)}<p class="draft-info">Saisis les séries effectuées. Les valeurs grises sont des repères. Tu peux reprendre les dernières séries en un clic et les corriger ; valide uniquement ce que tu as réellement fait.</p>
 <button class="small-btn block" data-action="repeat-sets" style="margin-bottom:12px">Reprendre les dernières séries</button><form id="strength-form"><label class="field"><span>Date</span><input type="date" name="date" value="${esc(draft.date)}" max="${today}" min="2000-01-01" required></label><label class="field"><span>Heure de début (facultative, rapprochement Garmin)</span><input type="time" name="startTime" value="${esc(draft.startTime||'')}"></label>
 ${C.planExercises(draft.plan,draft.rows).map(e=>{const prev=previousFor(draft.plan,e.id,draft.date,draft.id),sets=prev?.exercises[e.id]||[],history=latest(state.workouts.filter(w=>(w.plan===draft.plan||e.id==='row')&&w.id!==draft.id&&w.date<=draft.date&&w.exercises[e.id]?.length)),hint=['rest','caution'].includes(P.recoveryAdvice(state.recovery.find(r=>r.date===today),state,today).tone)&&!draft.id&&draft.date===today?null:C.strengthSuggestion(e,history);return `<div class="card exercise"><div class="exercise-head"><h3>${e.name}</h3><span class="target">${e.sets} × ${e.reps}</span></div><p class="tip">${e.tip} · Charge : ${e.load}.</p><p class="last">${prev?'Dernière fois ('+shortDate(prev.date)+') : '+sets.map(s=>s.reps+' × '+fmt(s.load,2)+' kg').join(' · '):'Dernière performance : —'}</p>${hint?'<p class="progress-hint"><strong>Prochaine étape</strong> · '+esc(hint.text)+'</p>':''}<div class="sets"><div class="set-row set-label"><span>#</span><span>Répétitions</span><span>Charge (kg)</span></div>${draft.rows[e.id].map((r,i)=>`<div class="set-row"><span class="idx">${i+1}</span><input aria-label="${e.name}, série ${i+1}, répétitions" name="${e.id}-r${i}" type="number" inputmode="numeric" min="1" max="500" step="1" placeholder="${sets[i]?.reps??e.defaultReps}" value="${esc(r.reps)}"><input aria-label="${e.name}, série ${i+1}, charge en kg" name="${e.id}-l${i}" type="number" inputmode="decimal" min="0" max="500" step="any" placeholder="${sets[i]?.load??0}" value="${esc(r.load)}"></div>`).join('')}</div><div class="actions" style="margin-top:10px"><button type="button" class="small-btn" data-action="add-set" data-id="${e.id}" ${draft.rows[e.id].length>=12?'disabled':''}>+ Série</button><button type="button" class="small-btn" data-action="remove-set" data-id="${e.id}" ${draft.rows[e.id].length<=1?'disabled':''}>− Série</button></div></div>`;}).join('')}
 <label class="field"><span>Note (facultative)</span><textarea name="note" maxlength="1000" placeholder="Ressenti, technique, récupération…">${esc(draft.note)}</textarea></label><button class="primary block" type="submit">${draft.id?'Enregistrer les modifications':'Valider la séance'}</button></form>`;
}
function rpeSelect(value=0,name='rpe'){
 return `<select name="${name}" aria-label="Ressenti"><option value="0" ${value===0?'selected':''}>Non renseigné</option>${[1,2,3,4,5,6,7,8,9,10].map(i=>`<option value="${i}" ${i===value?'selected':''}>${i}/10${i===1?' — très facile':i===5?' — modéré':i===10?' — maximal':''}</option>`).join('')}</select>`;
}
function run(){
 const x=runEdit||runRepeat,seconds=x?.duration||0;
 return `<p class="eyebrow">ENDURANCE</p><h1>Course à pied</h1><p class="page-sub">Enregistre une sortie ou importe son fichier FIT depuis Garmin Connect.</p>
 ${recoveryBanner(false)}${!x&&state.runs.length?'<div class="card"><h3>Reprendre une sortie</h3><div class="duration-pills">'+latest(state.runs).slice(0,3).map(r=>'<button class="small-btn" data-action="repeat-run" data-id="'+esc(r.id)+'">'+fmt(r.distance,2)+' km · '+C.fmtDuration(r.duration)+'</button>').join('')+'</div></div>':''}<div class="card"><h2>${runEdit?'Modifier la sortie':runRepeat?'Reprendre une ancienne sortie':'Saisie manuelle'}</h2>${runRepeat?'<p class="notice">Valeurs reprises. Vérifie la distance et la durée réellement parcourues avant de valider.</p>':''}<form id="run-form"><label class="field"><span>Date</span><input type="date" name="date" required min="2000-01-01" max="${today}" value="${x?.date||today}"></label>
 <label class="field"><span>Distance (km)</span><input name="distance" type="number" min=".001" max="1000" inputmode="decimal" step="any" required placeholder="5,00" value="${x?.distance??''}"></label>
 <span class="field-label">Durée</span><div class="duration-grid"><label class="field"><span>Heures</span><input type="number" name="hours" min="0" max="168" inputmode="numeric" value="${Math.floor(seconds/3600)||''}" placeholder="0"></label><label class="field"><span>Minutes</span><input type="number" name="minutes" min="0" max="59" inputmode="numeric" value="${Math.floor(seconds%3600/60)||''}" placeholder="30"></label><label class="field"><span>Secondes</span><input type="number" name="seconds" min="0" max="59" inputmode="numeric" value="${seconds%60||''}" placeholder="0"></label></div>
 <details ${x?.startTime||x?.newRoute?'open':''}><summary>Détails facultatifs</summary><label class="field"><span>Heure de départ réelle</span><input type="time" name="startTime" value="${esc(x?.startTime||'')}"></label><label class="checkline"><input type="checkbox" name="newRoute" ${x?.newRoute?'checked':''}> Nouveau parcours découvert</label></details><label class="field"><span>Ressenti (effort perçu)</span>${rpeSelect(x?.rpe||0)}</label><label class="field"><span>Note (facultative)</span><textarea name="note" maxlength="1000" placeholder="Terrain, fatigue, sensations…">${esc(x?.note||'')}</textarea></label><button class="primary block" type="submit">${runEdit?'Enregistrer les modifications':'Valider la course'}</button>${x?'<button class="small-btn block" type="button" data-action="cancel-run" style="margin-top:8px">Annuler</button>':''}</form></div>
 <div class="card"><h2>Importer un FIT Garmin</h2><p class="notice">Seules les sessions de course sont importées, à partir de la date, de la distance et du temps actif. Décompresse le ZIP Garmin si nécessaire.</p><label class="file-action">Choisir un fichier .FIT<input type="file" id="fit-file" accept=".fit,application/octet-stream"></label>
 ${fitPending.length?`<form id="fit-form" style="margin-top:16px"><h3>Vérifier l’import</h3>${fitPending.map((r,i)=>`<div class="list-row"><div class="row-meta"><strong>${fmt(r.distance,3)} km · ${C.fmtDuration(r.duration)}</strong><p class="muted">${dateText(r.date)} · ${C.fmtPace(r.duration,r.distance)}</p><label class="field" style="margin:8px 0 0"><span>Ressenti</span>${rpeSelect(0,'rpe'+i)}</label></div></div>`).join('')}<button class="primary block" type="submit">Importer ${fitPending.length} sortie${fitPending.length===1?'':'s'}</button><button class="small-btn block" type="button" style="margin-top:8px" data-action="cancel-fit">Annuler</button></form>`:''}</div>
 <div class="section">${section('Historique','<span class="muted">'+state.runs.length+' sorties</span>')}<div class="card">${latest(state.runs).map(r=>`<div class="list-row"><div class="row-meta"><strong>${fmt(r.distance,3)} km · ${C.fmtDuration(r.duration)}</strong><div class="muted">${dateText(r.date)} · ${C.fmtPace(r.duration,r.distance)} · ${r.source==='garmin'?'Garmin':r.source==='fit'?'FIT':'manuel'}${r.rpe?' · RPE '+r.rpe+'/10':''}</div></div><button class="small-btn" data-action="repeat-run" data-id="${esc(r.id)}">Reprendre</button><button class="icon-btn" data-action="run-detail" data-id="${esc(r.id)}" aria-label="Voir la course">→</button></div>`).join('')||'<p class="history-empty">Aucune course enregistrée.</p>'}</div></div>`;
}
function chart(weights){
 if(!weights.length)return '<div class="empty-chart">Ajoute une première pesée pour afficher la courbe.</div>';
 const data=[...weights].sort((a,b)=>a.date.localeCompare(b.date)),W=330,H=190,L=35,R=12,T=16,B=36;
 const target=state.profile.weightTarget,values=[...data.map(x=>x.kg),...(target===null?[]:[target])],dmin=C.dayNumber(data[0].date),dmax=Math.max(dmin+1,C.dayNumber(data.at(-1).date)),lo=Math.floor(Math.min(...values)-1),hi=Math.ceil(Math.max(...values)+1);
 const X=d=>L+(C.dayNumber(d)-dmin)/(dmax-dmin)*(W-L-R),Y=y=>T+(hi-y)/(hi-lo)*(H-T-B);
 const pts=data.map(x=>X(x.date).toFixed(2)+','+Y(x.kg).toFixed(2)).join(' ');
 const grid=[lo,lo+(hi-lo)/2,hi],trend=C.rollingWeights(data,today),trendPts=trend.map(x=>X(x.date).toFixed(2)+','+Y(x.kg).toFixed(2)).join(' ');
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution du poids">${grid.map(v=>`<line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#313b52"/><text x="0" y="${Y(v)+4}">${fmt(v,1)}</text>`).join('')}${target===null?'':`<line x1="${L}" y1="${Y(target)}" x2="${W-R}" y2="${Y(target)}" stroke="#b7a3ff" stroke-width="1.5" stroke-dasharray="5 5"/><text x="${W-R}" y="${Y(target)-6}" text-anchor="end" style="fill:#b7a3ff">${fmt(target,1)} kg</text>`}<polyline points="${pts}" fill="none" stroke="#a9f7d7" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>${trend.length?`<polyline points="${trendPts}" fill="none" stroke="#a9f7d7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`:''}${data.length<=80?data.map(x=>`<circle cx="${X(x.date)}" cy="${Y(x.kg)}" r="3" fill="#a9f7d7"><title>${dateText(x.date)} : ${fmt(x.kg,2)} kg</title></circle>`).join(''):''}<text x="${L}" y="${H-10}">${shortDate(data[0].date)}</text>${data.length>1?`<text x="${W-R}" y="${H-10}" text-anchor="end">${shortDate(data.at(-1).date)}</text>`:''}</svg>`;
}
function weight(){
 const weights=latest(state.weights),last=weights[0],wb=C.weightProgress(state,today),baseline=wb.baseline,target=state.profile.weightTarget,progress=baseline===null||wb.average===null||target===null?0:baseline===target?100:clamp((wb.average-baseline)/(target-baseline)*100,0,100);
 return `<p class="eyebrow">OBJECTIF PERSONNEL</p><h1>Poids <span class="pill">Privé</span></h1><p class="page-sub">Suis la tendance à long terme, pas les fluctuations quotidiennes.</p><div class="card"><div class="spaced"><div><span class="muted">Dernière mesure</span><div class="weight-now">${last?fmt(last.kg,2):'—'} <small>kg</small></div></div><div style="text-align:right"><span class="muted">Objectif</span><h2 style="margin:6px 0 0">${target===null?'Aucun':fmt(target,1)+' kg'}</h2>${target!==null&&wb.average!==null?'<span class="muted">'+fmt(Math.abs(target-wb.average),2)+' kg d’écart en moyenne</span>':''}</div></div>${target!==null&&wb.average!==null?bar(progress,100):''}<div class="trend-card"><span class="muted">Moyenne des 7 derniers jours · ${wb.count} mesure(s)</span><strong>${wb.average===null?'Données insuffisantes (3 minimum)':fmt(wb.average,2)+' kg'}</strong></div>${chart(weights)}<p class="muted">Ligne fine : pesées · ligne épaisse : moyenne glissante (3 mesures minimum).</p><div class="stat-grid"><div><span class="muted">Départ</span><strong>${baseline===null?'—':fmt(baseline,2)+' kg'}</strong></div><div><span class="muted">Bonus confirmé</span><strong>+${wb.xp} XP</strong></div></div>${state.profile.legacyWeightBonus?'<p class="notice">Ton bonus historique de prise de poids jusqu’à 65 kg est conservé, selon les moyennes hebdomadaires déjà en place.</p>':'<p class="notice">Le suivi du poids est facultatif, privé, et ne donne aucun XP.</p>'}</div>
 <div class="card"><h2>Ajouter une pesée</h2><form id="weight-form"><label class="field"><span>Date</span><input type="date" name="date" min="2000-01-01" max="${today}" value="${today}" required></label><label class="field"><span>Poids (kg)</span><input type="number" name="kg" min="20" max="300" step="any" inputmode="decimal" placeholder="${last?fmt(last.kg,1):'60,0'}" required></label><button class="primary block" type="submit">Enregistrer la pesée</button><p class="settings-note">Une seule mesure par jour : une nouvelle saisie à la même date remplace la précédente.</p></form></div><div class="section">${section('Historique')}<div class="card">${weights.map(x=>`<div class="list-row"><div class="row-meta"><strong>${fmt(x.kg,2)} kg</strong><span class="muted">${dateText(x.date)}</span></div><button class="icon-btn" data-action="delete-weight" data-id="${esc(x.id)}" aria-label="Supprimer la pesée">×</button></div>`).join('')||'<p class="history-empty">Aucune pesée enregistrée.</p>'}</div></div>`;
}
function profile(){
 const p=state.profile,week=C.weekOf(today),effective=p.configured?C.addDays(week,7):week,g=C.goalsAt(state,effective);
 return `<button class="back" data-tab="home">← Accueil</button><h1>Mon profil sportif</h1><p class="page-sub">Configure une fois, modifie quand tu veux. Seul ton pseudo est nécessaire.</p>
 <form id="profile-form"><div class="card"><label class="field"><span>Pseudo</span><input name="name" required maxlength="40" value="${esc(p.name)}"></label><label class="field"><span>Objectif personnel (facultatif)</span><input name="goal" maxlength="200" value="${esc(p.goal)}" placeholder="Être plus régulier, progresser en force…"></label>
 <h3>Mes sports</h3><div class="choice-grid">${Object.entries(C.SPORTS).map(([id,name])=>`<label class="choice"><input type="checkbox" name="sport" value="${id}" ${p.sports.includes(id)?'checked':''}>${name}</label>`).join('')}</div>
 <h3 style="margin-top:16px">Mon matériel</h3><div class="choice-grid">${Object.entries(C.EQUIPMENT).map(([id,name])=>`<label class="choice"><input type="checkbox" name="equipment" value="${id}" ${p.equipment.includes(id)?'checked':''}>${name}</label>`).join('')}</div></div>
 <div class="card"><h2>Objectifs par semaine</h2><p class="notice">0 = facultatif. Modifie-les selon ton rythme, sans obligation de remplir toutes les catégories.</p><div class="goal-fields">${[['strength','Muscu'],['run','Course'],['other','Autres sports']].map(([k,label])=>`<label class="field"><span>${label}</span><input name="${k}" type="number" min="0" max="7" step="1" value="${g[k]}" required inputmode="numeric"></label>`).join('')}</div><p class="notice">${p.configured?'Les nouvelles cibles s’appliqueront à partir du lundi '+shortDate(effective)+'. Les semaines précédentes restent intactes.':'Ces cibles démarrent cette semaine.'}</p>
 <details><summary>Objectif de poids (facultatif)</summary><label class="field"><span>Cible personnelle (kg)</span><input name="weightTarget" type="number" min="20" max="300" step="0.1" value="${p.weightTarget??''}" placeholder="Aucune"></label><p class="muted">Donnée privée. Aucun objectif de poids nécessaire.</p></details></div>
 <div class="card"><h2>Partage dans le cercle privé</h2><label class="check-field"><input type="checkbox" name="sharing" ${p.sharing?'checked':''}> Partager mon pseudo, mon rang, mon titre et mes objectifs hebdomadaires atteints avec tous les membres HYBRIDE invités, présents et futurs</label><p class="notice">Le journal, les charges, les notes, le poids et la récupération restent privés. Ton consentement est facultatif. Désactiver le partage retire le résumé au prochain enregistrement synchronisé.</p><label class="check-field"><input type="checkbox" name="feedSharing" ${p.feedSharing?'checked':''}> Partager aussi les jours et disciplines de mes activités dans le fil du cercle (14 jours)</label><p class="notice">Aucun détail de séance, heure, distance, cardio, poids ou note n’est partagé dans le fil.</p><label class="check-field"><input type="checkbox" name="circleSharing" ${p.circleSharing?'checked':''}> Participer aux quêtes, titres et Wrapped collectifs</label><p class="notice">Le cercle reçoit seulement des totaux sportifs agrégés (depuis ton activation) et tes exploits publics si le fil est activé. Tu peux te retirer à tout moment ; tes récompenses acquises restent à toi, tes données sortent des futurs bilans collectifs.</p></div>
 <button class="primary block" type="submit">Enregistrer mon profil</button></form><button class="small-btn block" style="margin-top:10px" data-tab="program">Personnaliser mon programme muscu →</button>`;
}
function program(){
 const p=state.profile,allowed=new Set(['body',...p.equipment]);
 return `<button class="back" data-tab="strength">← Musculation</button><h1>Mes séances A et B</h1><p class="page-sub">Choisis un modèle ou adapte les exercices. Les anciennes performances ne seront pas modifiées.</p><div class="card"><h2>Modèles</h2><div class="quick-grid">${[['home','Haltères'],['body','Sans matériel'],['gym','Salle']].map(([k,n])=>`<button class="secondary" data-action="program-template" data-id="${k}">${n}</button>`).join('')}</div><p class="notice">Les modèles suivent ton matériel renseigné. Sans équipement de tirage, les mouvements de dos au sol ne remplacent pas un vrai rowing.</p><button class="small-btn block" data-tab="profile">Modifier mon matériel</button></div><form id="program-form">${['A','B'].map(k=>`<div class="card"><h2>Séance ${k} · ${p.plans[k].length} exercice(s)</h2><div class="choice-grid exercise-options">${Object.values(C.CATALOG).filter(e=>e.id!=='rowone').map(e=>`<label class="choice ${allowed.has(C.equipmentFor(e))?'':'unavailable'}"><input type="checkbox" name="plan${k}" value="${e.id}" ${p.plans[k].includes(e.id)?'checked':''}>${e.name}<small>${C.EQUIPMENT[C.equipmentFor(e)]||''}</small></label>`).join('')}</div></div>`).join('')}<button class="primary block" type="submit">Enregistrer les deux séances</button></form>`;
}
function activities(){
 const p=state.profile,x=activityEdit||activityRepeat,sort=[...new Set([...p.sports,...Object.keys(C.SPORTS)])];
 return `<button class="back" data-tab="home">← Accueil</button><h1>Autres sports</h1><p class="page-sub">Deux informations suffisent : sport et durée.</p>${!x&&state.activities.length?'<div class="card"><h3>Reprendre une activité récente</h3><div class="duration-pills">'+latest(state.activities).filter((a,i,arr)=>arr.findIndex(b=>b.sport===a.sport&&b.minutes===a.minutes)===i).slice(0,3).map(a=>'<button class="small-btn" data-action="repeat-activity" data-id="'+esc(a.id)+'">'+C.SPORTS[a.sport]+' · '+a.minutes+' min</button>').join('')+'</div></div>':''}<div class="card">${activityRepeat?'<p class="notice">Modèle repris pour aujourd’hui. Ajuste si nécessaire puis valide.</p>':''}<form id="activity-form"><label class="field"><span>Activité</span><select name="sport" required>${sort.map(id=>`<option value="${id}" ${x?.sport===id?'selected':''}>${C.SPORTS[id]}</option>`).join('')}</select></label>
 <label class="field"><span>Durée (minutes)</span><input name="minutes" type="number" inputmode="numeric" min="1" max="10080" required placeholder="45" value="${x?.minutes??''}"></label>
 <div class="duration-pills">${[20,30,45,60,90,120].map(n=>`<button class="small-btn" type="button" data-action="duration" data-id="${n}">${n} min</button>`).join('')}</div><details ${x&&x.date!==today?'open':''}><summary>Date · ${shortDate(x?.date||today)}</summary><label class="field"><span>Date</span><input name="date" type="date" value="${x?.date||today}" max="${today}" required></label></details>
 <button class="primary block" type="submit">${activityEdit?'Modifier':'Enregistrer'}</button>${x?'<button class="secondary block" type="button" data-action="cancel-activity">Annuler</button>':''}</form></div>
 <div class="card"><h2>Historique</h2>${latest(state.activities).map(a=>`<div class="list-row"><div class="row-meta"><strong>${C.SPORTS[a.sport]} · ${a.minutes} min</strong><span class="muted">${dateText(a.date)} ${a.garminId?'· Garmin':''}</span>${metricDetails(a)}</div><button class="small-btn" data-action="repeat-activity" data-id="${esc(a.id)}">Reprendre</button><button class="small-btn" data-action="edit-activity" data-id="${esc(a.id)}">Modifier</button><button class="icon-btn" data-action="delete-activity" data-id="${esc(a.id)}" aria-label="Supprimer">×</button></div>`).join('')||'<p class="muted">Tes prochains sports apparaîtront ici.</p>'}</div>`;
}
function metricDetails(x){
 const m=x.metrics;if(!m)return '';const vals=[m.avgHr&&'FC moy. '+m.avgHr+' bpm',m.maxHr&&'FC max. '+m.maxHr+' bpm',m.elevation!=null&&'D+ '+fmt(m.elevation,0)+' m',m.cadence&&'Cadence '+fmt(m.cadence,0)+' pas/min',x.sport&&m.distance>0&&fmt(m.distance,2)+' km'].filter(Boolean);
 return vals.length?'<p class="notice garmin-metrics">Garmin · '+esc(vals.join(' · '))+'</p>':'';
}
const sportName=k=>k==='run'?'Course':k==='strength'?'Musculation':C.SPORTS[k]||'Sport';
function monthMove(k,delta){const d=new Date(k+'-01T12:00:00');d.setMonth(d.getMonth()+delta);return C.isoDate(d).slice(0,7);}
function monthHead(k){return '<div class="spaced"><button class="small-btn" data-action="month-move" data-id="-1" aria-label="Mois précédent">←</button><strong>'+esc(new Date(k+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))+'</strong><button class="small-btn" data-action="month-move" data-id="1" '+(k>=today.slice(0,7)?'disabled':'')+' aria-label="Mois suivant">→</button></div>';}
function calendar(){
 const k=monthKey||today.slice(0,7),m=V.month(state,k,today),first=k+'-01',offset=(new Date(first+'T12:00:00').getDay()+6)%7,days=new Date(Number(k.slice(0,4)),Number(k.slice(5,7)),0).getDate();
 const cells=Array.from({length:offset+days},(_,i)=>{if(i<offset)return '<span></span>';const n=i-offset+1,d=k+'-'+String(n).padStart(2,'0'),events=m.events.filter(a=>a.date===d);return '<button class="cal-day '+(d===today?'cal-today':'')+'" data-action="calendar-day" data-id="'+d+'" aria-label="'+dateText(d)+', '+events.length+' activité(s)"><strong>'+n+'</strong><span class="cal-dots">'+[...new Set(events.map(a=>a.sport))].map(k=>'<i class="cal-dot '+(k==='strength'?'cal-strength':k==='run'?'cal-run':'cal-other')+'"></i>').join('')+'</span></button>';}).join('');
 return '<button class="back" data-tab="progression">← Progression</button><h1>Calendrier sportif</h1><div class="card">'+monthHead(k)+'<div class="cal-grid">'+['L','M','M','J','V','S','D'].map(d=>'<span class="muted cal-label">'+d+'</span>').join('')+cells+'</div><p class="notice"><span class="cal-dot cal-strength"></span> Muscu · <span class="cal-dot cal-run"></span> Course · <span class="cal-dot cal-other"></span> Autres sports</p><p>'+m.days+' jours actifs · '+m.events.length+' activités</p></div><button class="secondary block" data-tab="monthlyReport">Bilan du mois →</button>';
}
function calendarDay(d){const events=V.events(state).filter(a=>a.date===d);showDialog('<h2>'+dateText(d)+'</h2>'+ (events.map(a=>'<div class="list-row"><div><strong>'+esc(sportName(a.sport))+'</strong><p class="muted">'+(a.kind==='run'?fmt(a.distance,2)+' km · '+C.fmtDuration(a.duration):a.kind==='workout'?'Séance '+a.plan:a.minutes+' min')+'</p>'+metricDetails(a)+'</div>'+ (a.kind==='activity'?'':'<button class="small-btn" data-action="'+(a.kind==='run'?'run-detail':'workout-detail')+'" data-id="'+esc(a.id)+'">Voir</button>')+'</div>').join('')||'<p class="notice">Aucune activité enregistrée.</p>')+'<button class="secondary block" data-action="dialog-close">Fermer</button>');}
function lineChart(data,key,label){
 if(!data.length)return '<p class="notice">Aucune série enregistrée.</p>';const max=Math.max(1,...data.map(a=>a[key])),coords=data.map((a,i)=>[35+(data.length===1?150:i/(data.length-1)*265),120-a[key]/max*90]);return '<div class="exercise-chart"><h3>'+label+'</h3><svg viewBox="0 0 320 150" role="img" aria-label="'+label+' de '+fmt(data[0][key],2)+' à '+fmt(data.at(-1)[key],2)+'"><path d="M35 15 V120 H300" fill="none" stroke="currentColor" opacity=".3"/><text x="0" y="24" fill="currentColor" font-size="10">'+fmt(max,1)+'</text><text x="8" y="123" fill="currentColor" font-size="10">0</text><polyline fill="none" stroke="#62e6c1" stroke-width="2.5" points="'+coords.map(p=>p.join(',')).join(' ')+'"/>'+coords.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" fill="#62e6c1"><title>'+shortDate(data[i].date)+' : '+fmt(data[i][key],2)+'</title></circle>').join('')+'<text x="35" y="140" fill="currentColor" font-size="10">'+shortDate(data[0].date)+'</text><text x="300" y="140" text-anchor="end" fill="currentColor" font-size="10">'+shortDate(data.at(-1).date)+'</text></svg><p class="muted">Dernière valeur : '+fmt(data.at(-1)[key],2)+'</p></div>';
}
function exerciseProgress(){
 const existing=Object.keys(C.CATALOG).filter(k=>V.exercise(state,k,today).length),id=selectedExercise&&existing.includes(selectedExercise)?selectedExercise:existing[0],data=id?V.exercise(state,id,today).slice(-40):[];
 return '<button class="back" data-tab="progression">← Progression</button><h1>Progression musculation</h1><div class="card">'+(id?'<label class="field"><span>Exercice</span><select id="exercise-select">'+existing.map(k=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+esc(C.CATALOG[k].name)+'</option>').join('')+'</select></label>'+lineChart(data,'load','Charge maximale (kg)')+lineChart(data,'reps','Répétitions maximales')+'<p class="notice">Les 40 derniers jours de pratique au maximum. Chaque point représente la meilleure valeur saisie ce jour-là ; charge et répétitions peuvent provenir de séries différentes.</p>':'<p class="notice">Enregistre une séance détaillée pour afficher tes graphiques.</p>')+'</div>';
}
function personalGoals(){
 const labels={distance:'Distance en une sortie (km)',run5k:'Temps de 5 km (secondes)',load:'Charge par série (kg)',reps:'Répétitions par série'};
 return '<button class="back" data-tab="progression">← Progression</button><h1>Objectifs datés</h1><p class="page-sub">Privés, facultatifs, sans bonus XP ni pénalité.</p>'+state.personalGoals.map(g=>{const p=V.goal(state,g,today);return '<div class="card"><div class="spaced"><h3>'+esc(g.label)+'</h3><span class="pill">'+(p.done?'Atteint':p.expired?'Échéance passée':'En cours')+'</span></div><p class="muted">'+esc(labels[g.type])+(g.exercise?' · '+esc(C.CATALOG[g.exercise].name):'')+' · '+dateText(g.due)+'</p>'+bar(p.progress,1)+'<p>'+ (p.value===null?'Aucun chrono comparable':g.type==='run5k'?C.fmtDuration(p.value):fmt(p.value,2))+' / '+(g.type==='run5k'?C.fmtDuration(g.target):fmt(g.target,2))+'</p><button class="small-btn" data-action="goal-delete" data-id="'+esc(g.id)+'">Retirer</button></div>';}).join('')+'<div class="card"><h2>Nouvel objectif</h2><form id="personal-goal-form"><label class="field"><span>Nom</span><input name="label" required maxlength="100" placeholder="Mon prochain 10 km"></label><label class="field"><span>Type</span><select name="type" id="goal-type">'+Object.entries(labels).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label><label class="field" id="goal-exercise" hidden><span>Exercice</span><select name="exercise">'+Object.values(C.CATALOG).map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select></label><label class="field"><span>Valeur cible</span><input name="target" type="number" step="any" min="0.001" required inputmode="decimal"></label><label class="field"><span>Échéance</span><input type="date" name="due" min="'+today+'" max="'+C.addDays(today,3653)+'" required value="'+C.addDays(today,30)+'"></label><button class="primary block">Ajouter</button></form></div>';
}
function monthlyReport(){const k=monthKey||today.slice(0,7),m=V.month(state,k,today),prev=V.month(state,monthMove(k,-1),today);
 return '<button class="back" data-tab="progression">← Progression</button><h1>Bilan mensuel</h1><div class="card">'+monthHead(k)+'<div class="week-grid">'+[['Jours actifs',m.days,prev.days],['Musculation',m.strength,prev.strength],['Course',m.run,prev.run],['Autres sports',m.other,prev.other],['Kilomètres courus',fmt(m.km,2),fmt(prev.km,2)],['Disciplines',m.sports.length,prev.sports.length]].map(([label,n,p])=>'<div class="card week-card"><p class="muted">'+label+'</p><div class="num">'+n+'</div><p class="muted">Mois précédent : '+p+'</p></div>').join('')+'</div><p class="notice">'+fmt(m.minutes/60,1)+' h renseignées (musculation sans durée exclue). Pas de classement ni d’objectif imposé.</p></div><button class="secondary block" data-tab="calendar">Voir calendrier</button>';
}
function collectiveCard(data){
 const c=data?.collective||circleData;
 if(!state.profile.circleSharing)return '<div class="card quest-main"><p class="eyebrow">QUÊTE DU CERCLE</p><h2>Ensemble, plus loin</h2><p>Active les quêtes, titres et bilans communs dans ton profil. Aucun effort supplémentaire imposé.</p><button class="primary block" data-tab="profile">Participer au cercle</button></div>';
 if(!c?.enabled)return '<div class="card"><h2>Quête collective</h2><p class="notice">En attente de synchronisation du cercle.</p></div>';
 const q=c.quest||{},total=c.total||{},rarity=q.xp===300?'Épique':q.xp===200?'Rare':'Commune',periods=Q.periods(c,today);
 return '<div class="card quest-main collective-quest"><div class="spaced"><p class="eyebrow">✦ QUÊTE COLLECTIVE · '+esc(W.label(q.month||today.slice(0,7)))+'</p><span class="pill">'+rarity+'</span></div><h2>'+(['Un pas ensemble','Le pacte du mois','L’Épreuve du cercle'][Math.max(0,Math.min(2,(q.xp||100)/100-1))])+'</h2><p>Validez vos objectifs personnels pendant '+fmt(q.target||0)+' semaines communes de ce mois. Deux membres actifs minimum. L’objectif du mois reste fixe ; une pause ne crée aucun malus collectif.</p><div class="spaced"><strong>'+fmt(q.done||0)+' / '+fmt(q.target||0)+'</strong><span class="pill">+'+fmt(q.xp||0)+' XP / membre éligible</span></div>'+bar(q.done||0,Math.max(1,q.target||0))+'<p class="notice">'+(c.members<2?'Il faut au moins deux participants.':'Récompense automatique à la clôture du mois. Aucune séance ajoutée nécessaire.')+'</p><div class="circle-totals"><div><strong>'+fmt(total.weeks||0)+'</strong><small>Semaines ensemble</small></div><div><strong>'+fmt(total.activities||0)+'</strong><small>Activités</small></div><div><strong>'+fmt(total.quests||0)+'</strong><small>Quêtes</small></div></div><button class="small-btn block" data-tab="titles">Titres collectifs →</button>'+ (periods.months.length||periods.years.length?'<button class="secondary block" data-tab="wrappedArchive">✦ Wrapped du cercle</button>':'')+'</div>';
}
function reactionButtons(e,own){
 if(e.owner===own)return (e.reactions||[]).length?'<div class="reaction-row">'+e.reactions.map(r=>'<span class="reaction-pill">'+esc(r.emoji)+' '+fmt(r.count)+'</span>').join('')+'</div>':'';
 return '<div class="reaction-row">'+Q.emojis.map(emoji=>{const r=(e.reactions||[]).find(x=>x.emoji===emoji);return '<button class="reaction-pill '+(r?.mine?'selected':'')+'" aria-pressed="'+!!r?.mine+'" aria-label="Réagir '+esc(emoji)+'" data-action="react" data-id="'+esc(e.event)+'" data-owner="'+esc(e.owner)+'" data-emoji="'+esc(emoji)+'" data-mine="'+!!r?.mine+'">'+esc(emoji)+(r?.count?' '+fmt(r.count):'')+'</button>';}).join('')+'</div>';
}
function collectiveFeed(data){
 const c=data?.collective||circleData,shares=data?.shares||[],own=data?.account;
 if(!state.profile.circleSharing||!c?.enabled)return null;
 const events=(c.events||[]).filter(e=>e.day>=C.addDays(today,-13)&&e.day<=today);
 return events.map(e=>{
  const person=shares.find(x=>x.user_id===e.owner),label=e.kind==='activity'?sportName(e.code)+(e.n>1?' · '+e.n+' activités':''):e.kind==='rank'?'Rang '+e.code+' atteint':e.kind==='title'?'Titre · '+(S.titleById(e.code)?.name||'Nouveau titre'):e.kind==='quest'?'Quête collective réussie · '+W.label(e.code):'Exploit';
  if(!person)return '';
  return '<div class="feed-event"><div class="list-row"><div><strong>'+esc(person.display_name)+'</strong>'+sharedTitle(person.title)+'<p class="muted">'+esc(label)+' · '+shortDate(e.day)+'</p></div></div>'+reactionButtons(e,own)+'</div>';
 }).join('');
}
function community(data,week){
 const shares=data?.shares||[],own=data?.account,cheers=data?.cheers||[],co=V.cooperative(shares,week),feed=shares.flatMap(s=>(Array.isArray(s.feed)?s.feed:[]).filter(a=>a.date>=C.addDays(today,-13)&&a.date<=today).map(a=>({...a,person:s}))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40);
 return collectiveCard(data)+'<div class="card"><h2>Défi coopératif de la semaine</h2><p>Chacun avance à son rythme : au moins une activité prévue pour chaque membre actif, puis ses propres objectifs.</p><p><strong>'+co.active+'/'+co.participants+'</strong> membres actifs · '+co.validated+' objectifs validés</p>'+bar(co.active,Math.max(1,co.participants))+'<p class="notice">Pas de bonus XP. Pauses neutralisées.</p></div><div class="card"><h2>Encouragements</h2><p class="notice">Un encouragement par ami et par semaine · '+cheers.filter(c=>c.recipient===own).length+' reçu(s) cette semaine.</p>'+shares.filter(s=>s.user_id!==own).map(s=>'<div class="list-row"><strong>'+esc(s.display_name)+'</strong><button class="small-btn" data-action="cheer" data-id="'+esc(s.user_id)+'" '+(!state.profile.sharing||cheers.some(c=>c.sender===own&&c.recipient===s.user_id)?'disabled':'')+'>'+(cheers.some(c=>c.sender===own&&c.recipient===s.user_id)?'Envoyé ✓':'Encourager 👏')+'</button></div>').join('')+'</div><div class="card"><h2>Fil d’activité</h2><p class="notice">Uniquement les disciplines et jours partagés volontairement, sur 14 jours.</p>'+ ((collectiveFeed(data)||'')+feed.filter(a=>!(data?.collective?.events||[]).some(e=>e.owner===a.person.user_id&&e.kind==='activity'&&e.day===a.date&&e.code===a.sport)).map(a=>'<div class="list-row"><div><strong>'+esc(a.person.display_name)+'</strong>'+sharedTitle(a.person.title)+'<p class="muted">'+esc(sportName(a.sport))+' · '+shortDate(a.date)+(a.count>1?' · '+a.count+' activités':'')+'</p></div></div>').join('')||'<p class="muted">Aucune activité partagée.</p>')+'<button class="small-btn block" data-tab="profile">Gérer mon partage</button></div>';
}
function wrappedHome(){
 const p=W.periods(state,today),key=p.months[0],annual=p.years[0];if(!key&&!annual)return '';
 return '<div class="card wrapped-teaser"><div><p class="eyebrow">HYBRIDE WRAPPED</p><h2>Ton histoire sportive</h2><p class="muted">Les bilans de tes efforts, mois après mois.</p></div><div class="footer-buttons">'+(key?'<button class="primary" data-action="wrapped-open" data-id="'+key+'">Découvrir '+esc(W.label(key))+' →</button>':'')+(annual&&today.slice(5,7)==='01'?'<button class="secondary" data-action="wrapped-open" data-id="'+annual+'">Ton année '+annual+' →</button>':'')+'<button class="small-btn" data-tab="wrappedArchive">Tous mes Wrapped</button>'+ (state.profile.circleSharing&&Q.periods(circleData,today).months[0]?'<button class="small-btn" data-action="circle-wrapped-open" data-id="'+Q.periods(circleData,today).months[0]+'">✦ Wrapped collectif</button>':'')+'</div></div>';
}
function wrappedArchive(){
 const p=W.periods(state,today);
 const cp=Q.periods(circleData,today);const rows=keys=>keys.map(k=>'<button class="wrapped-period" data-action="wrapped-open" data-id="'+k+'"><span>'+esc(W.label(k))+'</span><span aria-hidden="true">→</span></button>').join('');
 return '<button class="back" data-tab="progression">← Progression</button><h1>HYBRIDE Wrapped</h1><p class="page-sub">Tes aventures sportives, sans comparaison ni pression.</p><div class="card wrapped-archive"><p class="eyebrow">ANNUEL</p><h2>Une année, ton histoire</h2>'+(rows(p.years)||'<p class="notice">Ton premier bilan annuel sera disponible le 1er janvier suivant ton premier entraînement enregistré.</p>')+'</div><div class="card"><h2>Chaque mois</h2>'+(rows(p.months)||'<p class="notice">Ton premier bilan mensuel arrivera le mois suivant ton premier entraînement.</p>')+'</div><p class="notice">Bilans privés calculés à partir du journal actuel. Les modifications d’activités peuvent faire évoluer un ancien bilan. Rien n’est envoyé dans le cercle.</p>'+ (state.profile.circleSharing?'<div class="card"><p class="eyebrow">WRAPPED COLLECTIF</p><h2>Notre histoire</h2>'+([['Annuel',cp.years],['Mensuel',cp.months]].map(([label,keys])=>'<h3>'+label+'</h3>'+(keys.map(k=>'<button class="wrapped-period" data-action="circle-wrapped-open" data-id="'+esc(k)+'"><span>'+esc(W.label(k))+'</span><span>→</span></button>').join('')||'<p class="notice">Pas encore de bilan collectif disponible.</p>')).join(''))+'<p class="notice">Totaux agrégés depuis l’activation des participants actuels ; aucun détail personnel.</p></div>':'');
}
function wrappedCards(r){
 const signed=n=>(n>0?'+':'')+fmt(n);
 const favorite=r.disciplines.length?(r.disciplines.length>1&&r.disciplines[0][1]===r.disciplines[1][1]?'Plusieurs disciplines':sportName(r.disciplines[0][0])):'À ton rythme';
 const recorded=fmt(r.minutes/60,1)+' h renseignées'+(r.known<r.count?' · '+r.known+'/'+r.count+' activités avec durée':'');
 const title=r.newTitles[0],rank=r.rankBefore===r.rankAfter?'Rang '+r.rankAfter:'Rang '+r.rankBefore+' → '+r.rankAfter;
 const common=[
  {label:'EN MOUVEMENT',value:fmt(r.count),sub:'activité(s) enregistrée(s)',detail:r.days+' jours actifs · '+recorded,theme:'mint'},
  {label:'TES DISCIPLINES',value:favorite,sub:r.disciplines.length+' discipline(s)',detail:r.strength+' muscu · '+r.run+' course · '+r.other+' autres sports',theme:'blue'},
  {label:'TA RÉGULARITÉ',value:r.validated+'/'+r.weeks,sub:'semaines terminées validées',detail:'Meilleure série dans la période : '+r.bestStreak+' semaine(s) active(s), pauses neutralisées.',theme:'gold'},
  {label:'TES VICTOIRES',value:fmt(r.records),sub:'amélioration(s) de records',detail:r.strengthRecords+' muscu · '+r.runningRecords+' course · '+r.newTitles.length+' titre(s) atteint(s)',theme:'purple'},
  {label:'TA PROGRESSION',value:signed(r.xp)+' XP',sub:'variation nette sur la période',detail:rank+' · Reconstitué selon le journal actuel.',theme:'gold'}
 ];
 if(!r.annual)return common;
 return [{label:'TON ANNÉE SPORTIVE',value:r.identity,sub:r.key,detail:r.partial?'Une année à partir des activités enregistrées dans HYBRIDE.':'Une année à construire ton propre parcours.',theme:'gold'},...common,
 {label:'LA ROUTE PARCOURUE',value:fmt(r.km,1)+' km',sub:'de course à pied',detail:r.longest===null?'Aucune course renseignée.':'Plus longue sortie : '+fmt(r.longest,2)+' km.',theme:'blue'},
 {label:'TON MOIS MARQUANT',value:r.bestMonth?W.label(r.bestMonth[0]):'À ton rythme',sub:r.bestMonth?r.bestMonth[1]+' activité(s)':'Pas d’activité enregistrée',detail:'Chaque période fait partie de ton parcours.',theme:'mint'},
 {label:'TON TITRE DE L’ANNÉE',value:title?title.name:'Encore à découvrir',sub:title?S.RARITIES[title.rarity].label:'Aucun nouveau titre reconstitué',detail:r.newTitles.length+' titre(s) atteint(s) dans la période'+(r.newTitles.some(t=>t.id==='pact')?' · Pacte des athlètes accompli !':'.'),theme:'purple'},
 {label:'TON RÉCAPITULATIF',value:r.identity,sub:r.count+' activités · '+r.days+' jours actifs',detail:'Une carte à garder ou à partager, sans données personnelles sensibles.',theme:'gold'}];
}
function openWrapped(key){
 const p=W.periods(state,today);if(![...p.months,...p.years].includes(key)){closeDialog();toast('Bilan indisponible pour cette période.');return;}
 const unread=state.notifications.some(n=>n.id==='wrapped:'+key&&!n.read);if(unread){const next=copy(state);for(const n of next.notifications)if(n.id==='wrapped:'+key)n.read=true;persist(next,true);}
 wrappedCollective=false;wrappedKey=key;wrappedSlide=0;renderWrapped();
}
async function openCircleWrapped(key){
 if(!state.profile.circleSharing){toast('Active ta participation au cercle.');return;}
 try{if(!Q.report(circleData,key,today)){const account=Sync.account();const c=await Sync.circle(true);if(account!==Sync.account()||!state?.profile.circleSharing)return;circleData=c;}
 if(!Q.report(circleData,key,today)){toast('Bilan collectif indisponible.');return;}
 if(state.notifications.some(n=>n.id==='circle-wrapped:'+key&&!n.read)){const next=copy(state);for(const n of next.notifications)if(n.id==='circle-wrapped:'+key)n.read=true;persist(next,true);}
 wrappedCollective=true;wrappedKey=key;wrappedSlide=0;renderWrapped();
 }catch(e){toast('Connexion requise pour le bilan collectif.');}
}
function collectiveWrappedCards(r){
 const cards=[
 {label:'NOTRE HISTOIRE',value:fmt(r.activities),sub:'activités ensemble',detail:'Chacun à son rythme · '+W.label(r.key),theme:'teal'},
 {label:'NOS DISCIPLINES',value:fmt(r.disciplines.length),sub:'sports pratiqués',detail:r.disciplines.map(([k,n])=>sportName(k)+' · '+n).join(' / ')||'À découvrir',theme:'purple'},
 {label:'L’UNION FAIT LA FORCE',value:fmt(r.shared_weeks),sub:'semaines validées ensemble',detail:'Objectifs personnels · pauses neutralisées',theme:'teal'},
 {label:'XP SPORTIFS',value:fmt(r.sport_xp+r.bonus_xp),sub:'XP sportifs et collectifs',detail:fmt(r.bonus_xp)+' XP de quêtes · aucun bonus privé',theme:'gold'},
 {label:'NOS EXPLOITS',value:fmt(r.quests),sub:'quêtes collectives réussies',detail:fmt(r.titles)+' titres collectifs débloqués · '+fmt(r.reactions)+' réactions',theme:'purple'}
 ];
 if(r.annual)cards.push(
 {label:'NOTRE MOIS PHARE',value:r.bestMonth?W.label(r.bestMonth):'—',sub:'le plus d’activités',detail:'Sans classement individuel',theme:'teal'},
 {label:'NOS TITRES',value:fmt(r.titles),sub:'titres collectifs acquis',detail:'Des récompenses qui racontent notre histoire',theme:'gold'},
 {label:'NOS ENCOURAGEMENTS',value:fmt(r.reactions),sub:'réactions aux exploits',detail:'Ensemble, même à distance.',theme:'purple'},
 {label:'NOTRE BONUS',value:'+'+fmt(r.bonus_xp)+' XP',sub:'récompenses de quêtes',detail:'Secondaires par rapport aux entraînements',theme:'gold'},
 {label:'LA SUITE',value:'HYBRIDE',sub:'Une nouvelle année ensemble',detail:r.partial?'Bilan partiel depuis l’activation du cercle.':'Un parcours commun, des objectifs personnels.',theme:'teal'});
 return cards;
}
function renderWrapped(){
 const r=wrappedCollective?Q.report(circleData,wrappedKey,today):W.report(state,wrappedKey,today);if(!r)return;const cards=wrappedCollective?collectiveWrappedCards(r):wrappedCards(r);wrappedSlide=clamp(wrappedSlide,0,cards.length-1);const c=cards[wrappedSlide];
 showDialog('<div class="wrapped-story"><div class="spaced"><p class="eyebrow">HYBRIDE · '+(wrappedCollective?'COLLECTIF · ':'')+(r.annual?'ANNUEL':'MENSUEL')+'</p><button class="small-btn" data-action="dialog-close" aria-label="Fermer le Wrapped">×</button></div><p class="wrapped-period-label">'+esc(W.label(r.key))+'</p><div class="wrapped-segments" aria-label="Carte '+(wrappedSlide+1)+' sur '+cards.length+'">'+cards.map((_,i)=>'<span class="'+(i<=wrappedSlide?'on':'')+'"></span>').join('')+'</div><div class="wrapped-slide wrapped-'+c.theme+'"><div class="wrapped-orbit" aria-hidden="true"><i></i><i></i><i></i><img src="./icons/emblem-blue.svg" alt="" width="76" height="76"></div><p class="eyebrow">'+esc(c.label)+'</p><h2 class="wrapped-value">'+esc(c.value)+'</h2><p class="wrapped-sub">'+esc(c.sub)+'</p><p class="wrapped-detail">'+esc(c.detail)+'</p></div><div class="actions"><button class="secondary" data-action="wrapped-prev" '+(wrappedSlide===0?'disabled':'')+'>← Précédent</button><button class="primary" data-action="wrapped-next" '+(wrappedSlide===cards.length-1?'disabled':'')+'>Suivant →</button></div><button class="small-btn block wrapped-share" data-action="wrapped-share" data-id="'+r.key+'">Partager / enregistrer '+(wrappedCollective?'notre':'ma')+' carte PNG</button>'+(!wrappedCollective&&wrappedSlide===cards.length-1&&Q.report(circleData,r.key,today)?'<button class="primary block" data-action="circle-wrapped-open" data-id="'+r.key+'">Découvrir le Wrapped du cercle →</button>':'')+'<p class="notice">'+(wrappedCollective?'Totaux agrégés depuis le consentement des membres actuels. Aucun détail privé.':'Bilan reconstitué · pas de poids, notes, cardio ou données d’amis sur la carte.')+'</p></div>');
}
async function shareWrapped(key){
 const collective=wrappedCollective;const r=collective?Q.report(circleData,key,today):W.report(state,key,today);if(!r)return;const account=Sync.account?.();
 try{
  const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');if(!g)throw Error('Canvas indisponible');
  const gradient=g.createLinearGradient(0,0,1080,1350);gradient.addColorStop(0,'#101421');gradient.addColorStop(.5,'#24324c');gradient.addColorStop(1,'#15322d');g.fillStyle=gradient;g.fillRect(0,0,1080,1350);
  g.strokeStyle='#688e8a';g.lineWidth=2;for(let i=0;i<5;i++){g.beginPath();g.ellipse(540,370,145+i*25,58+i*12,i*.62,0,Math.PI*2);g.stroke();}
  const text=(v,x,y,size,color='#f5f7fb',weight=700,align='center')=>{g.fillStyle=color;g.textAlign=align;g.font=weight+' '+size+'px system-ui, sans-serif';g.fillText(String(v),x,y,960);};
  text('H Y B R I D E',540,105,38,'#a9f7d7');text((collective?'CERCLE · ':'WRAPPED · ')+W.label(key).toUpperCase(),540,175,42,'#e3cf9e');const emblem=new Image();emblem.src='./icons/emblem-blue.svg';await emblem.decode();g.drawImage(emblem,440,270,200,200);text(collective?'Ensemble, plus loin':r.annual?r.identity:'Mon mois en mouvement',540,610,64);
  const stats=collective?[[fmt(r.activities),'ACTIVITÉS'],[fmt(r.shared_weeks),'SEMAINES ENSEMBLE'],[fmt(r.quests),'QUÊTES'],[fmt(r.bonus_xp),'XP COLLECTIFS']]:[[fmt(r.count),'ACTIVITÉS'],[fmt(r.days),'JOURS ACTIFS'],[fmt(r.km,1)+' km','COURSE'],[fmt(r.records),'RECORDS']];
  stats.forEach(([v,l],i)=>{const x=310+(i%2)*460,y=775+Math.floor(i/2)*210;text(v,x,y,66);text(l,x,y+55,28,'#a9f7d7',600);});
  text(collective?'Notre parcours, chacun à son rythme.':'Mon parcours, à mon rythme.',540,1280,32,'#d7e5df',500);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Image non disponible');if(account!==Sync.account?.())return;
  const filename='hybride-wrapped-'+(collective?'cercle-':'')+key+'.png';let file;try{file=new File([blob],filename,{type:'image/png'});}catch{}
  // Sharing after canvas encoding may lose the activation on some browsers; download remains available.
  if(file&&navigator.share&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'HYBRIDE Wrapped'});return;}catch(e){if(e.name==='AbortError')return;}}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Carte PNG prête à partager.');
 }catch(e){toast('Impossible de créer la carte sur cet appareil.');}
}
function titleBadge(t){if(!t)return '';const rarity=S.RARITIES[t.rarity]?t.rarity:'common';return '<span class="title-badge rarity-'+rarity+'" title="'+S.RARITIES[rarity].label+'">✦ '+esc(t.name)+'</span>';}
function sharedTitle(name){return name?titleBadge(S.titleByName(name)||{name,rarity:'common'}):'';}
function titles(){
 if(!S)return '';
 const ts=S.titles(state,today),unlocked=ts.filter(t=>t.unlocked).length;
 return `<button class="back" data-tab="progression">← Progression</button><h1>Titres & récompenses</h1><p class="page-sub">${unlocked}/${ts.length} titres débloqués · Récompenses cosmétiques, sans bonus de classement. Équipe un titre pour l’afficher sous ton pseudo et dans le cercle.</p><div class="rarity-legend">${Object.entries(S.RARITIES).map(([k,v])=>'<span class="rarity-'+k+'">✦ '+v.label+'</span>').join('')}</div><div class="title-grid">${ts.map(t=>`<div class="card trophy ${t.unlocked?'earned':''} ${t.hidden&&!t.unlocked?'':'rarity-'+t.rarity} ${state.profile.equipped===t.id&&t.unlocked?'title-equipped':''}"><span class="trophy-icon" aria-hidden="true">${t.unlocked?'✦':'◇'}</span><h3>${esc(t.hidden&&!t.unlocked?'???':t.name)}</h3>${t.hidden&&!t.unlocked?'':'<span class="rarity-label">'+S.RARITIES[t.rarity].label+'</span>'}<p class="muted">${esc(t.hidden&&!t.unlocked?'Titre secret':t.detail)}</p>${t.hidden&&!t.unlocked?'':bar(t.count,t.target)+'<p class="muted">'+fmt(Math.min(t.count,t.target),2)+' / '+t.target+'</p>'}${t.unlocked?`<button class="${state.profile.equipped===t.id?'secondary':'small-btn'} block" data-action="equip-title" data-id="${t.id}">${state.profile.equipped===t.id?'Équipé · retirer':'Équiper'}</button>`:'<p class="muted">À débloquer</p>'}</div>`).join('')}</div>`;
}
function friends(){
 const week=C.weekOf(today),data=friendData,own=data?.account||Sync.account?.()||'',shares=data?.shares||[];
 const ranked=shares.map(s=>({...s,w:s.weeks.find(w=>w.week===week)})).sort((a,b)=>(S.mixedScore(b.w)??-1)-(S.mixedScore(a.w)??-1));
 const owner=shares.find(s=>s.user_id===own),pacts=owner?shares.filter(s=>s.user_id!==own).map(partner=>({partner,...S.pact(owner.weeks,partner.weeks,today)})).sort((a,b)=>b.count-a.count):[],pact=pacts[0];
 let place=0,previous=null;
 return `<h1>Le cercle HYBRIDE</h1><p class="page-sub">Tous les comptes invités appartiennent au cercle. Aucun code ni demande d’ami : les membres qui activent le partage apparaissent automatiquement.</p>
 <div class="card"><div class="spaced"><h2>Partage privé</h2><span class="pill">${state.profile.sharing?'Activé':'Désactivé'}</span></div><p class="notice">Partage facultatif avec les membres invités. Aucun poids, sommeil, charge ou note n’est partagé.</p><button class="secondary block" data-tab="profile">Gérer mon partage</button></div>
 <div class="card"><div class="spaced"><h2>Classement · cette semaine</h2><button class="small-btn" data-action="refresh-friends" ${friendLoading?'disabled':''}>Actualiser</button></div>${friendMessage?`<p class="notice warning">${esc(friendMessage)}</p>`:''}
 ${ranked.map((s,i)=>{const w=s.w,p=w?.progress,score=S.mixedScore(w);if(score!=null&&score!==previous){place=i+1;previous=score;}return `<div class="friend-line"><div class="friend-avatar">${esc(s.display_name.slice(0,1).toUpperCase())}</div><div class="friend-info"><div class="spaced"><strong>${score==null?'':place+'. '}${esc(s.display_name)}${s.user_id===own?' (toi)':''}</strong><span class="pill">Rang ${esc(s.rank)}</span></div>${sharedTitle(s.title)}<div class="spaced"><span class="muted">${w?.paused?'En pause':p==null?'Pas de cible partagée':'Objectifs : '+p+' %'}</span><strong>${score==null?'—':score+' pts'}</strong></div>${score==null?'':bar(score,100)}${w?`<p class="muted">Muscu ${w.strength}/${w.targets.strength} · Course ${w.run}/${w.targets.run} · Sport ${w.other}/${w.targets.other}</p>`:''}<p class="muted">Synchro : ${esc(new Date(s.updated_at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}))}</p></div></div>`;}).join('')||'<p class="muted">Aucun résumé partagé pour le moment.</p>'}
 <p class="notice">Même score = même place. 70 points pour la part des objectifs atteints, 30 points pour les séances (4 maximum). Les pauses ne sont pas classées. Ce score ne mesure ni le niveau ni la qualité de l’entraînement.</p></div>
 ${pact?`<div class="card quest-main"><p class="eyebrow">QUÊTE COOPÉRATIVE</p><h2>Le pacte des athlètes</h2><p class="muted">Avec ${esc(pact.partner.display_name)}</p><p>Validez chacun vos objectifs pendant 4 semaines actives communes. Les semaines de pause sont ignorées ; seules les semaines terminées sont comptées (sur les 8 dernières semaines disponibles).</p><div class="spaced"><strong>${pact.count}/4</strong><span class="pill">${pact.complete?'Accomplie':'En cours'}</span></div>${bar(pact.count,4)}${pact.complete&&!state.profile.coopUnlocked?'<button class="primary block" data-action="claim-pact" style="margin-top:12px">Réclamer « Frérots d’effort »</button>':state.profile.coopUnlocked?'<p class="notice">✦ Titre acquis : Frérots d’effort</p>':''}</div>`:''}
 ${community(data,week)}<div class="card"><h2>Membres du cercle</h2><p class="notice">L’accès est réservé aux comptes approuvés par le propriétaire HYBRIDE. Les membres gardent le choix de partager leur progression.</p><p class="muted">${shares.length} profil(s) partagé(s)</p></div>`;
}
async function refreshFriends(){
 if(!Sync.friends||friendLoading||tab!=='friends')return;
 const epoch=friendEpoch;friendLoading=true;friendMessage='';if(!formDirty)render();
 try{const data=await Sync.friends();if(epoch!==friendEpoch)return;friendData=data;if(data.collective)circleData=data.collective;}
 catch(e){if(epoch===friendEpoch){friendData=null;friendMessage=e.message||'Espace amis indisponible.';}}
 finally{if(epoch===friendEpoch){friendLoading=false;if(tab==='friends'&&!formDirty)render();}}
}
function settings(){
 const score=C.calculate(state,today);
 return `<button class="back" data-tab="home">← Accueil</button><p class="eyebrow">SYSTÈME</p><h1>Réglages</h1><p class="page-sub">Ton journal est privé et synchronisé avec tes appareils connectés.</p>
 <div class="card"><h2>Mon profil sportif</h2><div class="footer-buttons"><button class="primary" data-tab="profile">Modifier mon profil et mes objectifs</button><button class="secondary" data-tab="program">Mes séances personnalisées</button><button class="secondary" data-tab="titles">Mes titres et récompenses</button></div></div><div class="card"><h2>Compte & synchronisation</h2><p class="notice">La progression est sauvegardée localement puis synchronisée. Les brouillons non validés restent sur cet appareil.</p><div class="footer-buttons"><button class="primary block" data-action="sync-now">Synchroniser maintenant</button><button class="secondary block" data-action="sync-archive">Exporter les dernières versions en conflit</button><button class="secondary block" data-action="reauth">Reconnecter le compte</button><button class="secondary block" data-action="logout">Se déconnecter</button></div></div><div class="card"><h2>Sauvegardes automatiques</h2><p class="notice">Les révisions précédentes sont conservées dans Supabase, dans la limite de rétention prévue.</p><button class="primary block" data-action="history">Consulter l’historique</button></div><div class="card"><h2>Sauvegarde JSON</h2><p class="notice">Exporte régulièrement tes données, notamment avant une réinstallation ou un changement d’iPhone. Les données validées sont aussi sauvegardées dans Supabase lorsque la connexion est disponible.</p><div class="footer-buttons"><button class="primary block" data-action="export">Exporter la sauvegarde</button><label class="file-action">Restaurer une sauvegarde<input type="file" id="json-file" accept=".json,application/json"></label></div><p class="settings-note">La restauration remplace les journaux après confirmation, avec recalcul du rang à partir des activités conservées.</p><p class="online-status">${offlineReady?'✓ Application hors ligne préparée.':'Le mode hors ligne requiert une première ouverture en HTTPS.'}</p>${storageBlocked?'<p class="notice warning">Stockage indisponible : vérifie que Safari autorise le stockage, ou restaure une sauvegarde.</p>':''}</div>
 <div class="card"><h2>Règles XP</h2><div class="rules"><p><strong>Muscu, course et autres sports :</strong> 100 XP par activité, au maximum 3 par catégorie et par semaine.</p><p><strong>Semaine validée :</strong> Tes objectifs personnels atteints = +100 XP. Les semaines non consécutives se cumulent.</p><p><strong>Quêtes :</strong> 30 XP chacune, 3 nouvelles chaque lundi (aucun doublon de la semaine précédente).</p><p><strong>Inactivité :</strong> −100 XP pour une semaine terminée sans activité sportive, à partir de la semaine d’installation. La pause neutralise ce malus. Le total ne descend jamais sous 0 ; le rang justifié par l’historique est conservé.</p><p><strong>Collectif :</strong> 100 à 300 XP par quête mensuelle, une fois maximum. Les semaines validées restent obligatoires pour les rangs.</p><p><strong>Poids :</strong> Suivi facultatif et privé. Les bonus historiques V2 restent conservés.</p></div></div>
 <div class="card"><h2>Rangs</h2><table class="rank-table"><thead><tr><th>Rang</th><th>XP</th><th>Semaines validées</th></tr></thead><tbody>${C.RANKS.map(r=>`<tr class="${r.name===score.rank.name?'current':''}"><td>${r.name}${r.name===score.rank.name?' ✓':''}<small class="rank-table-title">${esc(r.title)}</small></td><td>${fmt(r.xp)}</td><td>${r.weeks}</td></tr>`).join('')}</tbody></table><p class="notice">Les deux conditions sont nécessaires. Un rang justifié par l’historique ne redescend pas à cause de l’inactivité. Une correction des données peut le modifier.</p></div>
 <div class="card"><h2>Garmin · connexion personnelle</h2><p class="notice">Les nouvelles activités sont récupérées toutes les 5 minutes de 5 h 30 à 23 h 30 (heure de Paris), lorsque la connexion est activée. La synchronisation manuelle reste disponible. Aucune reprise historique. Les résumés de musculation ne contiennent pas de séries inventées.</p><p id="garmin-status" role="status" class="notice">Vérifie ton état de connexion.</p><div class="footer-buttons"><button class="primary block" data-action="garmin-enable">Activer Garmin</button><button class="secondary block" data-action="garmin-sync">Synchroniser Garmin maintenant</button><button class="small-btn block" data-action="garmin-status">Vérifier l’état</button><button class="small-btn block" data-action="garmin-disable">Désactiver Garmin</button></div></div><div class="card"><h2>À propos</h2><p class="notice">HYBRIDE · V3.8.5. Comptes privés Supabase, aucune publicité. Le code est statique ; les fichiers FIT sont traités localement, seules les activités validées sont synchronisées.</p><p class="notice">Sur iPhone : ouvrir avec Safari, Partager → Sur l’écran d’accueil. Après installation, ouvrir l’app une première fois avec une connexion.</p></div>`;
}
function notificationBadge(){
 const button=document.querySelector('#notification-btn'),count=state?.notifications?.filter(n=>!n.read).length||0;
 if(button){button.setAttribute('aria-label','Notifications · '+count+' non lue(s)');button.querySelector('.notification-count').textContent=count>99?'99+':count||'';button.querySelector('.notification-count').hidden=!count;}
}
function inbox(){
 const items=[...(state.notifications||[])].filter(n=>!n.read).sort((a,b)=>b.at.localeCompare(a.at));
 const icons={activity:'↗',xp:'⚡',title:'✦',record:'↟',week:'✓',rank:'◇',info:'ⓘ'};
 showDialog('<h2>Notifications</h2><p class="muted">'+items.length+' non lue(s)</p>'+(items.length?'<button class="small-btn block" data-action="notifications-read-all">Tout marquer comme lu</button>':'<p class="notice">Tu es à jour !</p>')+'<div class="inbox-list">'+items.map(n=>'<button class="inbox-row" data-action="notification-read" data-id="'+esc(n.id)+'"><span class="inbox-icon">'+icons[n.kind]+'</span><span class="inbox-text"><strong>'+esc(n.title)+'</strong><span class="muted">'+esc(n.detail)+'</span><small>'+esc(new Date(n.at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}))+'</small></span><span aria-hidden="true">✓</span></button>').join('')+'</div><button class="secondary block" data-action="dialog-close">Fermer</button>');
}
function render(){
 notificationBadge();
 today=C.isoDate();const page={home,strength,run,weight,progression,recovery,settings,profile,program,activities,friends,titles,calendar,exerciseProgress,personalGoals,monthlyReport,wrappedArchive}[tab]||home;
 main.innerHTML=page();formDirty=false;document.querySelectorAll('.nav button').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
}
function showDialog(html){dialog.innerHTML=html;if(!dialog.open)dialog.showModal();}
function closeDialog(){if(dialog.open)dialog.close();dialog.innerHTML='';}
function confirmAction(title,message,action){
 showDialog(`<h2>${esc(title)}</h2><p>${esc(message)}</p><div class="actions"><button class="secondary" data-action="dialog-close">Annuler</button><button class="danger" id="confirm-btn">Confirmer</button></div>`);document.querySelector('#confirm-btn').addEventListener('click',()=>{closeDialog();action();},{once:true});
}
function workoutDetail(x){
 showDialog(`<h2>Séance ${x.plan} · ${dateText(x.date)}</h2>${C.planExercises(x.plan,x.exercises).filter(e=>x.exercises[e.id]?.length).map(e=>`<div class="list-row"><div class="row-meta"><strong>${e.name}</strong><span class="muted">${x.exercises[e.id].map(s=>s.reps+' × '+fmt(s.load,2)+' kg').join(' · ')}</span></div></div>`).join('')}${metricDetails(x)}${x.note?'<p style="white-space:pre-wrap;margin-top:12px">'+esc(x.note)+'</p>':''}<div class="footer-buttons" style="margin-top:15px"><button class="primary" data-action="edit-workout" data-id="${esc(x.id)}">Modifier</button><button class="danger" data-action="delete-workout" data-id="${esc(x.id)}">Supprimer</button><button class="secondary" data-action="dialog-close">Fermer</button></div>`);
}
function runDetail(x){
 showDialog(`<h2>${fmt(x.distance,3)} km · ${dateText(x.date)}</h2><p>${C.fmtDuration(x.duration)} · ${C.fmtPace(x.duration,x.distance)}<br>Ressenti : ${x.rpe?x.rpe+'/10':'non renseigné'} · ${x.source==='garmin'?'Garmin':x.source==='fit'?'FIT':'Saisie manuelle'}</p>${metricDetails(x)}${x.note?'<p style="white-space:pre-wrap">'+esc(x.note)+'</p>':''}<div class="footer-buttons"><button class="primary" data-action="edit-run" data-id="${esc(x.id)}">Modifier</button><button class="danger" data-action="delete-run" data-id="${esc(x.id)}">Supprimer</button><button class="secondary" data-action="dialog-close">Fermer</button></div>`);
}
function recoveryBanner(link){
 const entry=state.recovery.find(r=>r.date===today),a=P.recoveryAdvice(entry,state,today);
 return `<div class="card readiness ${a.tone}"><div class="readiness-title"><div><p class="eyebrow">RÉCUPÉRATION</p><h3>${a.label}</h3></div>${link?'<button class="small-btn" data-tab="recovery">'+(entry?'Voir le bilan':'Faire le bilan')+'</button>':''}</div><p class="muted">${a.text}</p>${!link&&!entry?'<button class="small-btn block" data-tab="recovery">Renseigner mes sensations</button>':''}</div>`;
}
const ratingOptions=(val,labels)=>'<option value="" disabled '+(val==null?'selected':'')+'>Choisir…</option>'+labels.map((l,i)=>`<option value="${i+1}" ${val===i+1?'selected':''}>${i+1} · ${l}</option>`).join('');
function recovery(){
 const d=recoveryDate||today,entry=state.recovery.find(x=>x.date===d);
 const week=P.recoveryWeek(state,C.weekOf(today),today);
 return `<button class="back" data-tab="home">← Accueil</button><h1>Récupération</h1><p class="page-sub">Un bilan subjectif, pas un diagnostic ni une autorisation médicale. Le bilan ne modifie pas tes XP. Utilise la pause si nécessaire.</p>${recoveryBanner(false)}
 <div class="card"><h2>${entry?'Modifier le bilan':'Bilan du jour'}</h2><form id="recovery-form">
 <label class="field"><span>Date</span><input type="date" name="date" value="${d}" max="${today}" min="2000-01-01" required></label>
 <div class="field-grid"><label class="field"><span>Fatigue</span><select name="fatigue" required>${ratingOptions(entry?.fatigue,['Très frais','Faible','Modérée','Forte','Épuisé'])}</select></label><label class="field"><span>Courbatures</span><select name="soreness" required>${ratingOptions(entry?.soreness,['Aucune','Légères','Modérées','Fortes','Très fortes'])}</select></label></div>
 <label class="field"><span>Motivation</span><select name="motivation" required>${ratingOptions(entry?.motivation,['Très basse','Basse','Moyenne','Bonne','Très bonne'])}</select></label>
 <label class="field"><span>Sommeil (heures, facultatif)</span><input name="sleep" type="number" min="0" max="24" step="0.5" inputmode="decimal" placeholder="Non renseigné" value="${entry?.sleep??''}"></label>
 <label class="check-field"><input type="checkbox" name="pain" value="yes" ${entry?.pain?'checked':''}> Douleur inhabituelle ou gênante</label>
 <label class="field"><span>Note (facultative)</span><textarea name="note" maxlength="500" placeholder="Sensations, stress, sommeil…">${esc(entry?.note||'')}</textarea></label>
 <button class="primary block" type="submit">Enregistrer le bilan</button></form></div>
 <div class="card"><h2>Cette semaine</h2><div class="stat-grid"><div><span class="muted">Bilans</span><strong>${week.count}/7</strong></div><div><span class="muted">Sommeil moyen</span><strong>${week.averageSleep===null?'—':fmt(week.averageSleep,1)+' h'}</strong><span class="muted">${week.sleepCount} mesure(s)</span></div></div></div>
 <div class="card"><h2>Historique</h2>${latest(state.recovery).map(r=>`<div class="list-row"><div class="row-meta"><strong>${dateText(r.date)}</strong><span class="muted">Fatigue ${r.fatigue}/5 · Courbatures ${r.soreness}/5 · Motivation ${r.motivation}/5${r.sleep===null?'':' · '+fmt(r.sleep,1)+' h'}${r.pain?' · douleur signalée':''}</span></div><button class="small-btn" data-action="edit-recovery" data-id="${r.date}">Modifier</button><button class="icon-btn" data-action="delete-recovery" data-id="${r.date}" aria-label="Supprimer le bilan du ${r.date}">×</button></div>`).join('')||'<p class="history-empty">Aucun bilan enregistré.</p>'}</div>`;
}
function mainQuestCard(full){
 const q=P.mainQuest(state,today),p=q.active;
 return `<div class="card quest-main"><p class="eyebrow">QUÊTE PRINCIPALE</p><h2>Devenir un athlète hybride équilibré</h2><div class="spaced"><strong>${q.complete?'Parcours initial accompli':p.name}</strong><span class="pill">${q.complete?'Terminé':p.percent+' %'}</span></div>${bar(p.percent,100)}
 ${full?`<p class="notice">Objectifs cumulatifs, calculés sur tes activités et quêtes réellement enregistrées. Les paliers n’ajoutent aucun XP et ne nécessitent pas de semaines consécutives.</p><div class="milestones">${q.phases.map((step,i)=>`<details class="milestone" ${q.index===i||q.complete&&i===q.phases.length-1?'open':''}><summary><span>${step.done?'✓ ':''}${step.name}</span><span class="muted">${step.percent} %</span></summary>${step.goals.map(g=>`<div class="goal-line"><span>${g.done?'✓ ':''}${g.label}</span><strong>${Math.min(g.count,g.target)} / ${g.target}</strong></div>`).join('')}</details>`).join('')}</div>`:'<button class="small-btn block" style="margin-top:12px" data-tab="progression">Voir ma progression →</button>'}</div>`;
}
function profileRadar(tree){
 const counts=P.milestones(state,today);
 const axes=[['Force','strength'],['Endurance','endurance'],['Mobilité','mobility'],['Discipline','regularity'],['Mental','mental'],['Récupération','recovery']].map(([name,id])=>{
 const skill=tree.find(s=>s.id===id),target=skill?skill.levels.at(-1):24;
 return {name,count:counts[id],target,score:Math.min(100,Math.round(counts[id]/target*100))};
 });
 const point=(i,r)=>[180+100*r*Math.sin(i*Math.PI/3),150-100*r*Math.cos(i*Math.PI/3)];
 const polygon=values=>values.map((r,i)=>point(i,r).map(n=>n.toFixed(2)).join(',')).join(' ');
 const grid=[.25,.5,.75,1].map(r=>'<polygon points="'+polygon(Array(6).fill(r))+'" fill="none" stroke="#45516b"/>').join('');
 const spokes=axes.map((a,i)=>{const [x,y]=point(i,1);return '<line x1="180" y1="150" x2="'+x+'" y2="'+y+'" stroke="#45516b"/>';}).join('');
 const labels=axes.map((a,i)=>{const x=180+128*Math.sin(i*Math.PI/3),y=150-127*Math.cos(i*Math.PI/3);return '<text x="'+x+'" y="'+(y+4)+'" fill="currentColor" text-anchor="middle" font-size="12">'+a.name+'</text>';}).join('');
 return '<div class="card"><p class="eyebrow">PROFIL ATHLÈTE HYBRIDE</p><svg viewBox="0 0 360 300" style="width:100%;height:auto;display:block" role="img" aria-label="Radar de progression : '+axes.map(a=>a.name+' '+a.score+' sur 100').join(', ')+'">'+grid+spokes+'<polygon points="'+polygon(axes.map(a=>a.score/100))+'" fill="#a9f7d7" fill-opacity=".16" stroke="#a9f7d7" stroke-width="2.5"/>'+axes.map((a,i)=>{const [x,y]=point(i,a.score/100);return '<circle cx="'+x+'" cy="'+y+'" r="3" fill="#a9f7d7"/>';}).join('')+labels+'</svg><div class="stat-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:7px">'+axes.map(a=>'<div><span class="muted">'+a.name+'</span><strong style="color:var(--accent)">'+a.score+'<small style="font-size:11px">/100</small></strong>'+bar(a.score,100)+'<p class="muted" style="font-size:11px;margin-top:5px">'+a.count+' / '+a.target+'</p></div>').join('')+'</div><p class="notice">Progression cumulative vers les derniers paliers de pratique (récupération : 24 jours de bilan). Ce radar mesure les habitudes consignées, pas tes capacités physiques ni ton état de santé. Un score faible peut simplement refléter un historique incomplet.</p></div>';
}
function progression(){
 const tree=P.skillTree(state,today),r=P.runRecords(state,today),strengths=P.strengthRecords(state,today);
 return `<h1>Progression</h1><div class="card quick-grid"><button class="secondary" data-tab="calendar">Calendrier</button><button class="secondary" data-tab="exerciseProgress">Graphiques muscu</button><button class="secondary" data-tab="personalGoals">Mes objectifs</button><button class="secondary" data-tab="monthlyReport">Bilan mensuel</button><button class="secondary" data-tab="wrappedArchive">✦ Wrapped</button></div><button class="small-btn block" style="margin:12px 0" data-tab="titles">Titres et récompenses →</button><p class="page-sub">Une progression équilibrée, construite sur tes entraînements validés.</p>${profileRadar(tree)}${mainQuestCard(true)}
 <div class="section">${section('Arbre de compétences')}<div class="skill-tree">${tree.map(s=>`<div class="card skill"><div class="spaced"><h3>${s.name}</h3><span class="pill">${s.label}</span></div><div class="skill-nodes" aria-label="Niveau ${s.level} sur ${s.levels.length}">${s.levels.map((n,i)=>`<span class="${s.level>i?'unlocked':''}"><b>${s.level>i?'✓':i+1}</b><small>${n}</small></span>`).join('')}</div><p class="muted">${s.count} ${s.count===1?s.unit.replace(/^jours/,'jour').replace(/^semaines/,'semaine').replace(/validées$/,'validée'):s.unit} · ${s.level===s.levels.length?'Tous les paliers atteints':'Prochain palier : '+s.next}</p><p class="notice">${s.detail}</p></div>`).join('')}</div><p class="notice">Les niveaux reflètent ta pratique enregistrée, pas un test de capacité physique. Pas de malus supplémentaire.</p></div>
 <div class="section">${section('Records personnels')}<div class="card"><h3>Course à pied</h3>${r.longest?`<div class="list-row"><div class="row-meta"><strong>Plus longue sortie</strong><span class="muted">${dateText(r.longest.date)} · ${C.fmtDuration(r.longest.duration)}</span></div><strong>${fmt(r.longest.distance,2)} km</strong></div>`:'<p class="history-empty">Aucune sortie enregistrée.</p>'}${r.distances.map(x=>`<div class="list-row"><div class="row-meta"><strong>${x.label}</strong><span class="muted">${x.best?dateText(x.best.date)+' · '+fmt(x.best.distance,3)+' km':'Aucun chrono comparable'}</span></div><strong>${x.best?C.fmtDuration(x.best.duration):'—'}</strong></div>`).join('')}<p class="notice">Chronos sur sorties complètes à ±1 % de la distance cible, pas de temps intermédiaires estimés.</p></div>
 <div class="card"><h3>Musculation</h3>${strengths.map(x=>`<details class="record"><summary><span>${esc(x.name)}</span><strong>${x.loadLabel==='sans charge'?x.reps.reps+' reps':fmt(x.heavy.load,2)+' kg × '+x.heavy.reps}</strong></summary><p class="muted">${esc(x.loadLabel)} · ${x.sessions} jour(s) de pratique</p><div class="goal-line"><span>Charge maximale · ${dateText(x.heavy.date)}</span><strong>${fmt(x.heavy.load,2)} kg × ${x.heavy.reps}</strong></div><div class="goal-line"><span>Répétitions maximales · ${dateText(x.reps.date)}</span><strong>${x.reps.reps} × ${fmt(x.reps.load,2)} kg</strong></div></details>`).join('')||'<p class="history-empty">Enregistre une séance pour afficher tes records.</p>'}<p class="notice">Meilleures séries réellement saisies. Les charges sont celles du journal, pas des estimations de 1RM. Ne force pas pour battre un record.</p></div></div>`;
}
function weeklyReport(week=C.weekOf(today)){
 const score=C.calculate(state,today), current=score.current.week, w=score.weeks[week]; if(!w)return;
 const prev=C.addDays(week,-7),end=C.addDays(week,6),runs=state.runs.filter(r=>r.date>=week&&r.date<=end),km=runs.reduce((n,r)=>n+r.distance,0),duration=runs.reduce((n,r)=>n+r.duration,0), previous=state.runs.filter(r=>C.weekOf(r.date)===prev).reduce((n,r)=>n+r.distance,0);
 const rec=P.recoveryWeek(state,week,today);
 const advice=w.paused?'Semaine en pause : reprends progressivement selon tes sensations.':w.valid?'Objectif de régularité atteint. Maintiens ce rythme si tu récupères bien.':week===current?'Semaine en cours : répartis les séances et garde des jours de récupération.':'Semaine terminée : reprends ton rythme habituel, sans rattraper les séances manquées.';
 showDialog(`<h2>Bilan hebdomadaire</h2><p class="muted">${shortDate(week)} – ${shortDate(end)} · ${week===current?'En cours':'Terminée'}</p><div class="actions"><button class="small-btn" data-action="weekly-report" data-id="${prev}" ${score.weeks[prev]?'':'disabled'}>← Précédente</button><button class="small-btn" data-action="weekly-report" data-id="${C.addDays(week,7)}" ${week===current?'disabled':''}>Suivante →</button></div><div class="list-row"><strong>Musculation</strong><span>${w.muscu} / ${w.targets.strength}</span></div><div class="list-row"><strong>Course</strong><span>${w.run} / ${w.targets.run}</span></div><div class="list-row"><strong>Autres sports</strong><span>${w.other} / ${w.targets.other}</span></div><div class="list-row"><strong>Distance totale</strong><span>${fmt(km,2)} km</span></div><div class="list-row"><strong>Temps de course</strong><span>${C.fmtDuration(duration)}</span></div><div class="list-row"><strong>Distance semaine précédente</strong><span>${score.weeks[prev]?fmt(previous,2)+' km':'—'}</span></div><div class="list-row"><strong>Quêtes</strong><span>${w.quest} / 3</span></div><div class="list-row"><strong>Bilans récupération</strong><span>${rec.count}/7</span></div><div class="list-row"><strong>Sommeil moyen</strong><span>${rec.averageSleep===null?'—':fmt(rec.averageSleep,1)+' h ('+rec.sleepCount+' j)'}</span></div><div class="list-row"><strong>XP net</strong><span>${w.xp>0?'+':''}${fmt(w.xp)}</span></div><p class="notice">${advice}</p><button class="secondary block" data-action="dialog-close">Fermer</button>`);
}
function exportData(){
 persistRank();const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='hybride-sauvegarde-'+today+'.json';document.body.appendChild(a);a.click();a.remove();Sync.markExport?.();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Sauvegarde préparée. Conserve-la dans Fichiers.');
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button');if(!b)return;today=C.isoDate();
 if(b.dataset.tab){navigate(b.dataset.tab);return;}
 const a=b.dataset.action,id=b.dataset.id;
 if(!state)return;
 if(a==='circle-wrapped-open'){openCircleWrapped(id);return;}
 if(a==='react'){b.disabled=true;const account=Sync.account();Sync.react(b.dataset.owner,id,b.dataset.mine==='true'?null:b.dataset.emoji).then(c=>{if(account!==Sync.account()||!state?.profile.circleSharing)return;circleData=c;if(friendData)friendData.collective=c;if(tab==='friends')render();}).catch(()=>{toast('Réaction indisponible.');b.disabled=false;});return;}
 if(a==='wrapped-open'){openWrapped(id);return;}
 if(a==='wrapped-prev'||a==='wrapped-next'){if(wrappedKey){wrappedSlide+=a==='wrapped-prev'?-1:1;renderWrapped();}return;}
 if(a==='wrapped-share'){shareWrapped(id);return;}
 if(a==='month-move'){monthKey=monthMove(monthKey||today.slice(0,7),Number(id));render();return;}
 if(a==='calendar-day'){calendarDay(id);return;}
 if(a==='goal-delete'){confirmAction('Retirer cet objectif ?','Les activités restent dans ton journal.',()=>update(s=>s.personalGoals=s.personalGoals.filter(g=>g.id!==id)));return;}
 if(a==='cheer'){b.disabled=true;Sync.cheer(id).then(()=>{toast('Encouragement envoyé !');refreshFriends();}).catch(e=>{toast(e.message||'Encouragement indisponible.');b.disabled=false;});return;}
 if(a==='repeat-sets'&&draft){readDraft();for(const e of C.planExercises(draft.plan,draft.rows)){const old=previousFor(draft.plan,e.id,draft.date,draft.id)?.exercises[e.id]||[];if(old.length){draft.rows[e.id]=old.map(r=>({reps:String(r.reps),load:String(r.load)}));}}saveDraft();render();toast('Dernières séries reprises. Ajuste-les à ce que tu as effectué.');return;}
 if(a==='program-template'){
  const mode=id,equipment=state.profile.equipment;
  if(mode==='gym'&&!equipment.includes('gym')){toast('Ajoute la salle à ton matériel dans ton profil.');return;}
  const plans=C.suggestedProgram(mode,equipment);
  if(!plans.A.length||!plans.B.length){toast('Renseigne ton matériel, ou choisis le modèle sans matériel.');return;}
  confirmAction('Utiliser ce modèle ?','Les exercices A et B seront remplacés. Tes séances enregistrées restent intactes.',()=>{if(update(s=>s.profile.plans=plans))toast('Modèle enregistré.');});return;
 }
 if(a==='duration'){const f=document.querySelector('#activity-form');if(f){f.elements.minutes.value=id;formDirty=true;}return;}
 if(a==='repeat-activity'){const old=state.activities.find(x=>x.id===id);if(old){activityEdit=null;activityRepeat={sport:old.sport,minutes:old.minutes,date:today};render();window.scrollTo(0,0);}return;}
 if(a==='edit-activity'){activityRepeat=null;activityEdit=state.activities.find(x=>x.id===id)||null;render();return;}
 if(a==='cancel-activity'){activityEdit=null;activityRepeat=null;render();return;}
 if(a==='delete-activity'){confirmAction('Supprimer cette activité ?','Les statistiques seront recalculées.',()=>{if(update(s=>s.activities=s.activities.filter(x=>x.id!==id)))toast('Activité supprimée.');});return;}
 if(a==='equip-title'&&S){if(S.titles(state,today).some(t=>t.id===id&&t.unlocked))update(s=>s.profile.equipped=s.profile.equipped===id?'':id);return;}
 if(a==='refresh-friends'){formDirty=false;refreshFriends();return;}
 if(a==='claim-pact'){
  const own=friendData?.shares.find(x=>x.user_id===friendData.account);
  const peers=friendData?.shares.filter(x=>x.user_id!==friendData.account)||[];
  if(own&&peers.some(x=>S.pact(own.weeks,x.weeks,today).complete)&&update(s=>s.profile.coopUnlocked=true)){toast('Titre débloqué : Frérots d’effort !');}return;
 }
 if(a==='settings'){navigate('settings');return;}
 if(a==='quest'){const previous=state,w=C.weekOf(today);if(update(s=>{const arr=s.quests[w]||[];s.quests[w]=arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];})) {if((state.quests[w]||[]).includes(id))celebrate(previous,today,'Quête validée');else toast('Quête mise à jour.');}}
 if(a==='pause'){const w=C.weekOf(today),paused=state.pauses.includes(w);if(update(s=>{s.pauses=paused?s.pauses.filter(x=>x!==w):[...s.pauses,w];}))toast(paused?'Pause désactivée.':'Pause activée pour cette semaine.');}
 if(a==='pause-periods')pausePeriods();
 if(a==='remove-pause'){const end=b.dataset.end;confirmAction('Retirer cette pause ?','Le malus d’inactivité sera recalculé pour ces semaines.',()=>{if(update(s=>s.pauses=s.pauses.filter(w=>w<id||w>end)))pausePeriods();});}
 if(a==='edit-recovery'){recoveryDate=id;tab='recovery';render();window.scrollTo(0,0);}
 if(a==='delete-recovery')confirmAction('Supprimer ce bilan ?',dateText(id),()=>{if(update(s=>s.recovery=s.recovery.filter(x=>x.date!==id)))toast('Bilan supprimé.');});
 if(a==='weekly-report')weeklyReport(id||C.weekOf(today));
 if(a==='history')cloudHistory();
 if(a==='history-preview')previewHistory(Number(id));
 if(a==='start')startWorkout(b.dataset.plan);
 if(a==='cancel-workout'){readDraft();confirmAction('Abandonner ce brouillon ?','Les séries saisies et non validées seront supprimées.',()=>{draft=null;saveDraft();render();});}
 if(a==='add-set'||a==='remove-set'){readDraft();const rows=draft.rows[id],scroll=window.scrollY;if(a==='add-set'&&rows.length<12)rows.push({reps:'',load:''});if(a==='remove-set'&&rows.length>1)rows.pop();saveDraft();render();window.scrollTo(0,scroll);}
 if(a==='workout-detail'){const x=state.workouts.find(x=>x.id===id);if(x)workoutDetail(x);}
 if(a==='run-detail'){const x=state.runs.find(x=>x.id===id);if(x)runDetail(x);}
 if(a==='edit-workout'){const x=state.workouts.find(x=>x.id===id);closeDialog();if(x)startWorkout(x.plan,x);}
 if(a==='repeat-run'){const old=state.runs.find(x=>x.id===id);if(old){runEdit=null;runRepeat={date:today,distance:old.distance,duration:old.duration,rpe:0,note:''};render();window.scrollTo(0,0);}return;}
 if(a==='edit-run'){runRepeat=null;runEdit=state.runs.find(x=>x.id===id)||null;closeDialog();render();window.scrollTo(0,0);}
 if(a==='cancel-run'){runEdit=null;runRepeat=null;render();}
 if(a==='cancel-fit'){fitPending=[];render();}
 if(a==='delete-workout'||a==='delete-run'||a==='delete-weight'){const key=a==='delete-workout'?'workouts':a==='delete-run'?'runs':'weights';confirmAction('Supprimer cette entrée ?','Les XP et statistiques seront recalculés. Le rang est recalculé sur l’historique corrigé ; l’inactivité seule ne le fait pas baisser.',()=>{if(update(s=>s[key]=s[key].filter(x=>x.id!==id)))toast('Entrée supprimée.');});}
 if(a==='export')exportData();
 if(a==='notifications'){inbox();return;}
 if(a==='notification-read'||a==='notifications-read-all'){const next=copy(state);for(const n of next.notifications)if(a==='notifications-read-all'||n.id===id)n.read=true;if(persist(next,true)){if(a==='notification-read'&&id.startsWith('circle-wrapped:'))openCircleWrapped(id.slice(15));else if(a==='notification-read'&&id.startsWith('wrapped:'))openWrapped(id.slice(8));else inbox();}return;}
 if(a==='garmin-enable'||a==='garmin-sync'||a==='garmin-disable'||a==='garmin-status'){
  if(!Sync.garmin)return;const account=Sync.account?.();b.disabled=true;
  Sync.garmin(a.slice(7)).then(data=>{if(account!==Sync.account?.())return;const el=document.querySelector('#garmin-status');if(el)el.textContent=({enabled:'Synchronisation activée à partir de maintenant.',disabled:'Synchronisation désactivée.',ok:'Synchronisation réussie · '+(data.imported||0)+' nouvelle(s) activité(s).',not_configured:'Clé individuelle à configurer dans Supabase.',not_enabled:'Synchronisation non activée.',rate_limit:'Garmin limite temporairement les appels.',key_rejected:'Clé refusée ou expirée.',api_error:'Accès aux activités Garmin indisponible.',busy:'Synchronisation déjà en cours.'})[data.code]||'État indisponible.';if(data.since&&el)el.textContent+=' · Depuis : '+new Date(data.since).toLocaleString('fr-FR');if(data.last_check&&el)el.textContent+=' · Dernier contrôle : '+new Date(data.last_check).toLocaleString('fr-FR');if(data.retry_at&&el)el.textContent+=' · Reprise à partir de : '+new Date(data.retry_at).toLocaleString('fr-FR');if(data.diagnostic&&el)el.textContent+=' · Diagnostic : '+data.diagnostic;}).catch(()=>toast('Garmin indisponible.')).finally(()=>b.disabled=false);return;
 }
 if(a==='garmin-test'&&Sync.testGarmin){
  b.disabled=true;const account=Sync.account?.();
  Sync.testGarmin().then(code=>{if(account!==Sync.account?.())return;toast(({connected:'Garmin : clé acceptée. Import encore indisponible.',not_configured:'Garmin : secrets serveur à configurer.',key_rejected:'Garmin : clé refusée ou expirée.',rate_limit:'Garmin : limite temporaire, réessaie plus tard.'})[code]||'Garmin : connexion indisponible ou compte non autorisé.');}).catch(()=>toast('Garmin : connexion indisponible.')).finally(()=>b.disabled=false);return;
 }
 if(a==='sync-now')Sync.sync();
 if(a==='sync-archive')Sync.exportArchive();
 if(a==='reauth')Sync.reauth();
 if(a==='logout')Sync.logout();
 if(a==='dialog-close')closeDialog();
});
document.addEventListener('input',e=>{if(e.target.closest('#strength-form'))readDraft();if(e.target.closest('#run-form,#weight-form,#fit-form,#recovery-form,#profile-form,#program-form,#activity-form,#personal-goal-form'))formDirty=true;});
document.addEventListener('submit',event=>{
 const form=event.target;if(!state||!['strength-form','run-form','weight-form','fit-form','pause-form','recovery-form','profile-form','program-form','activity-form','personal-goal-form'].includes(form.id))return;event.preventDefault();today=C.isoDate();const fd=new FormData(form);
 if(form.id==='personal-goal-form'){const g={id:C.id(),label:String(fd.get('label')),created:today,due:String(fd.get('due')),type:String(fd.get('type')),target:Number(fd.get('target')),exercise:String(fd.get('exercise'))};if(update(s=>s.personalGoals.push(g)))toast('Objectif ajouté.');return;}
 if(form.id==='profile-form'){
  const old=state.profile,first=!old.configured,week=first?C.weekOf(today):C.addDays(C.weekOf(today),7);
  const equipment=[...new Set(['body',...fd.getAll('equipment')])],sports=fd.getAll('sport'),target=fd.get('weightTarget'),g={week,strength:Number(fd.get('strength')),run:Number(fd.get('run')),other:Number(fd.get('other'))};
  const next=copy(state);next.profile={...old,name:String(fd.get('name')).trim(),goal:String(fd.get('goal')||''),configured:true,equipment,sports,weightTarget:target===''?null:Number(target),sharing:fd.has('sharing'),feedSharing:fd.has('sharing')&&fd.has('feedSharing'),circleSharing:fd.has('sharing')&&fd.has('circleSharing')};
  if(first)next.profile.plans=C.suggestedProgram(equipment.includes('gym')?'gym':equipment.includes('dumbbell')?'home':'body',equipment);
  next.goals=next.goals.filter(x=>x.week!==week);next.goals.push(g);
  if(persist(next)){tab=first?'home':'profile';render();toast('Profil enregistré. Synchronisation en cours.');}return;
 }
 if(form.id==='program-form'){
  const plans={A:fd.getAll('planA'),B:fd.getAll('planB')};
  if(!plans.A.length||!plans.B.length||plans.A.length>12||plans.B.length>12){toast('Sélectionne 1 à 12 exercices par séance.');return;}
  if(update(s=>s.profile.plans=plans))toast('Programme enregistré.');return;
 }
 if(form.id==='activity-form'){
  const entry={id:activityEdit?.id||C.id(),sport:String(fd.get('sport')),minutes:Number(fd.get('minutes')),date:String(fd.get('date')),...C.garminDetails(activityEdit||{})};
  if(!C.validDate(entry.date,today)){toast('Date invalide.');return;}
  const previous=state,next=copy(state);next.activities=next.activities.filter(a=>a.id!==entry.id);next.activities.push(entry);
  if(persist(next)){activityEdit=null;activityRepeat=null;render();celebrate(previous,entry.date,'Activité enregistrée');}return;
 }
 if(form.id==='recovery-form'){
  const sleep=fd.get('sleep'),entry={date:String(fd.get('date')),fatigue:Number(fd.get('fatigue')),soreness:Number(fd.get('soreness')),motivation:Number(fd.get('motivation')),sleep:sleep===''||sleep===null?null:Number(sleep),pain:fd.get('pain')==='yes',note:String(fd.get('note')||'')};
  if(!C.validDate(entry.date,today)){toast('Date invalide.');return;}
  recoveryDate=entry.date;
  if(update(s=>{s.recovery=s.recovery.filter(r=>r.date!==entry.date);s.recovery.push(entry);})){toast('Bilan enregistré.');}
  return;
 }
 if(form.id==='pause-form'){try{const weeks=C.pauseRange(String(fd.get('start')),String(fd.get('end')),today,state.createdWeek);if(update(s=>s.pauses=[...new Set([...s.pauses,...weeks])])){pausePeriods();toast('Période de pause enregistrée.');}}catch(e){toast(e.message);}return;}
 if(form.id==='strength-form'){
  readDraft();if(!C.validDate(draft.date,today)){toast('Date invalide.');return;}
  const exercises={};
  for(const e of C.planExercises(draft.plan,draft.rows)){const list=[];for(const row of draft.rows[e.id]){
   if(row.reps===''&&row.load==='')continue;if(row.reps===''){toast('Répétitions manquantes : '+e.name);return;}
   const reps=Number(row.reps),load=row.load===''?0:Number(row.load);
   if(!Number.isInteger(reps)||reps<1||reps>500||!Number.isFinite(load)||load<0||load>500){toast('Vérifie les valeurs de '+e.name+'.');return;}list.push({reps,load});}
   if(list.length)exercises[e.id]=list;
  }
  if(!Object.keys(exercises).length){toast('Saisis au moins une série effectuée.');return;}
  const previous=state,next=copy(state),entry={...C.garminDetails(state.workouts.find(x=>x.id===draft.id)||{}),id:draft.id||C.id(),date:draft.date,plan:draft.plan,exercises,note:draft.note,startTime:draft.startTime||''};
  next.workouts=next.workouts.filter(x=>x.id!==entry.id);next.workouts.push(entry);
  if(persist(next)){draft=null;saveDraft();render();window.scrollTo(0,0);celebrate(previous,entry.date,'Séance enregistrée');}
 }
 if(form.id==='run-form'){
  const date=String(fd.get('date')),distance=Number(fd.get('distance')),duration=Number(fd.get('hours')||0)*3600+Number(fd.get('minutes')||0)*60+Number(fd.get('seconds')||0);
  if(!C.validDate(date,today)||!Number.isFinite(distance)||distance<=0||!Number.isInteger(duration)||duration<1||duration>604800){toast('Vérifie la date, la distance et la durée.');return;}
  const entry={id:runEdit?.id||C.id(),date,distance,duration,rpe:Number(fd.get('rpe')),note:String(fd.get('note')),source:runEdit?.source||'manual',...C.garminDetails(runEdit||{}),fitKey:runEdit?.fitKey||'',startTime:String(fd.get('startTime')||''),newRoute:fd.has('newRoute')};
  const previous=state,next=copy(state);next.runs=next.runs.filter(r=>r.id!==entry.id);next.runs.push(entry);
  if(persist(next)){runEdit=null;runRepeat=null;render();window.scrollTo(0,0);celebrate(previous,entry.date,'Course enregistrée');}
 }
 if(form.id==='weight-form'){
  const date=String(fd.get('date')),kg=Number(fd.get('kg'));if(!C.validDate(date,today)||!Number.isFinite(kg)||kg<20||kg>300){toast('Vérifie la date et le poids.');return;}
  const old=state.weights.find(x=>x.date===date);
  const commit=()=>{if(update(s=>{s.weights=s.weights.filter(x=>x.date!==date);s.weights.push({id:old?.id||C.id(),date,kg});}))toast('Pesée enregistrée.');};
  if(old)confirmAction('Remplacer la pesée ?',dateText(date)+' : '+fmt(old.kg,2)+' kg → '+fmt(kg,2)+' kg.',commit);else commit();
 }
 if(form.id==='fit-form'){
  const previous=state,next=copy(state);let count=0;
  fitPending.forEach((r,i)=>{if(!next.runs.some(x=>x.fitKey&&x.fitKey===r.fitKey)){next.runs.push({...r,id:C.id(),rpe:Number(fd.get('rpe'+i)),note:''});count++;}});
  if(persist(next)){fitPending=[];render();if(count)celebrate(previous,today,count+' sortie(s) importée(s)');else toast('Aucune nouvelle sortie.');}
 }
});
document.addEventListener('change',async e=>{
 if(e.target.id==='exercise-select'){selectedExercise=e.target.value;render();return;}
 if(e.target.id==='goal-type'){document.querySelector('#goal-exercise').hidden=!['load','reps'].includes(e.target.value);return;}

 const input=e.target;if(input.name==='date'&&input.closest?.('#recovery-form')&&C.validDate(input.value,C.isoDate())){recoveryDate=input.value;render();return;}const file=input.files?.[0];if(!file)return;const account=Sync.account?.();
 if(input.id==='fit-file'){
  try{if(file.size>50*1024*1024)throw Error('Fichier trop volumineux (50 Mo maximum).');const parsed=F.parse(await file.arrayBuffer());if(account!==Sync.account?.())return;let duplicates=0;const keys=new Set(state.runs.map(x=>x.fitKey).filter(Boolean));fitPending=parsed.filter(r=>{if(keys.has(r.fitKey)){duplicates++;return false;}keys.add(r.fitKey);return C.validDate(r.date,today)&&r.distance>=.001;});render();if(!fitPending.length)toast(duplicates?'Sortie(s) déjà importée(s).':'Aucune sortie importable à une date valide.');else toast(fitPending.length+' sortie(s) à vérifier'+(duplicates?', '+duplicates+' doublon(s) ignoré(s).':'.'));}catch(err){fitPending=[];render();toast(err.message||'Import FIT impossible.');}
 }
 if(input.id==='json-file'){
  try{if(file.size>20*1024*1024)throw Error('Sauvegarde trop volumineuse (20 Mo maximum).');const incoming=C.cleanBackup(JSON.parse(await file.text()),today);if(account!==Sync.account?.())return;
  confirmAction('Restaurer cette sauvegarde ?',incoming.workouts.length+' muscu, '+incoming.runs.length+' courses, '+incoming.weights.length+' pesées. Les données actuelles seront remplacées.',()=>{
   restoreJournal(incoming);
  });}catch(err){toast(err.message||'Sauvegarde illisible.');}finally{input.value='';}
 }
});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
Sync.init({start:initial,state:next=>{state=next;today=C.isoDate();ensureWrapped();notificationBadge();if(!dialog.open&&!formDirty&&!(tab==='strength'&&draft)&&!document.activeElement?.closest?.('#run-form,#weight-form,#fit-form,#recovery-form,#profile-form,#program-form,#activity-form,#personal-goal-form'))render();},circle:c=>{const was=circleData;circleData=c;if(friendData)friendData.collective=c;if(!dialog.open&&!formDirty&&['home','friends','wrappedArchive'].includes(tab)&&JSON.stringify(was)!==JSON.stringify(c))render();},social:()=>{if(tab==='friends'&&!formDirty)refreshFriends();},socialError:()=>{friendMessage='Résumé partagé non synchronisé. Réessaie la synchronisation.';if(tab==='friends'&&!formDirty)render();},lock:()=>{state=null;circleData=null;wrappedCollective=false;wrappedKey=null;wrappedSlide=0;draft=null;runEdit=null;fitPending=[];friendData=null;friendEpoch++;friendLoading=false;activityEdit=null;activityRepeat=null;runRepeat=null;closeDialog();main.innerHTML='';}});
window.addEventListener('offline',()=>{friendData=null;friendMessage='Hors ligne · le partage nécessite une connexion.';if(state&&tab==='friends'&&!formDirty)render();});
window.addEventListener('online',()=>{if(state&&tab==='friends')refreshFriends();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state){const old=today;today=C.isoDate();persistRank();ensureWrapped();if(old!==today&&(tab==='home'||tab==='settings')&&!formDirty)render();}});
window.setInterval?.(()=>{if(state&&!document.hidden&&today!==C.isoDate()){today=C.isoDate();ensureWrapped();if(!dialog.open&&!formDirty&&tab==='home')render();}},60000);
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;if(state&&tab==='settings')render();}).catch(()=>{});}
})();
