'use strict';
(() => {
const C=window.HybridCore,F=window.HybridFit,P=window.HybridProgress,KEY='hybride-journal-v1',DRAFT='hybride-draft-v1';
const main=document.querySelector('#main'),dialog=document.querySelector('#dialog'),toastEl=document.querySelector('#toast');
let today=C.isoDate(),state,tab='home',draft=null,runEdit=null,fitPending=[],toastTimer,storageBlocked=false,offlineReady=false,formDirty=false,recoveryDate=null;
const fmt=(n,d=0)=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:d});
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const dateText=s=>new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
const shortDate=s=>new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const latest=arr=>[...arr].reverse().sort((a,b)=>b.date.localeCompare(a.date));
const copy=x=>JSON.parse(JSON.stringify(x));
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),4000);}
const Sync=window.HybridSync;
function initial(journal,uid,legacy){
 state=C.cleanBackup(journal,C.isoDate());today=C.isoDate();tab='home';draft=null;runEdit=null;fitPending=[];storageBlocked=false;recoveryDate=null;
 try{const dk=Sync.draftKey();const saved=localStorage.getItem(dk);const rawDraft=saved||(legacy?localStorage.getItem(DRAFT):null);
 if(rawDraft){const obj=JSON.parse(rawDraft);if(obj&&C.PLANS[obj.plan]&&obj.rows&&typeof obj.rows==='object'&&C.validDate(obj.date,today)){draft=obj;if(draft.plan==='B'&&!draft.id&&draft.rows.rowone&&!draft.rows.row&&draft.rows.rowone.every(r=>r.reps===''&&r.load==='')){draft.rows.row=draft.rows.rowone;delete draft.rows.rowone;}localStorage.setItem(dk,JSON.stringify(obj));}}
 }catch(e){toast('Brouillon local illisible.');}
 persistRank();render();
}
function persist(next,force=false){
 try{
  next=C.cleanBackup(next,today);const score=C.calculate(next,today);next.rank=score.rank.name;
  Sync.setLocal(next);state=next;storageBlocked=false;return true;
 }catch(e){toast(e.message||'Impossible d’enregistrer. Vérifie le stockage local.');return false;}
}
function persistRank(){const rank=C.calculate(state,today).rank.name;if(rank!==state.rank)persist({...state,rank});}
function update(fn){const next=copy(state);fn(next);if(persist(next)){render();return true;}return false;}
function saveDraft(){try{const dk=Sync.draftKey();if(!dk)return;if(draft)localStorage.setItem(dk,JSON.stringify(draft));else localStorage.setItem(dk,'null');}catch{}}
function readDraft(){
 if(!draft||!document.querySelector('#strength-form'))return;
 const form=document.querySelector('#strength-form');draft.date=form.elements.date.value;draft.note=form.elements.note.value;
 for(const e of C.planExercises(draft.plan,draft.rows)){
  for(const [i,row] of draft.rows[e.id].entries()){
   row.reps=form.elements[e.id+'-r'+i]?.value??'';row.load=form.elements[e.id+'-l'+i]?.value??'';
  }
 }saveDraft();
}
function navigate(next){readDraft();if(next==='recovery')recoveryDate=today;tab=next;render();window.scrollTo(0,0);}
function bar(value,max,style=''){return '<div class="bar '+style+'" role="progressbar" aria-valuenow="'+Math.round(clamp(value,0,max))+'" aria-valuemax="'+max+'" aria-label="Progression"><span style="width:'+clamp(value/max*100,0,100)+'%"></span></div>';}
function section(title,other=''){return '<div class="section-title"><h2>'+title+'</h2>'+other+'</div>'}
function progressMetric(title,n){return '<div class="card week-card"><div class="metric-name">'+title+' <span>2/sem.</span></div><div class="num">'+n+' <small>/ 2</small></div><div class="segments" aria-label="'+Math.min(n,3)+' séances sur 3 comptabilisées">'+[1,2,3].map(i=>'<span class="'+(n>=i?(i===3?'bonus':'on'):'')+'"></span>').join('')+'</div><p class="muted" style="margin-top:7px">'+Math.min(n,3)*100+' XP · '+(n>=2?'Objectif atteint':(2-n)+' à faire')+'</p></div>';}
function home(){
 const score=C.calculate(state,today),w=score.current,next=score.next,quests=C.questList(w.week),done=state.quests[w.week]||[],currentWeight=latest(state.weights)[0];
 const rankProgress=next?'<div class="rank-progress"><div><div class="progress-label"><span>XP vers le rang '+next.name+'</span><strong>'+fmt(score.xp)+' / '+fmt(next.xp)+'</strong></div>'+bar(score.xp,next.xp)+'</div><div><div class="progress-label"><span>Semaines validées</span><strong>'+score.validated+' / '+next.weeks+'</strong></div>'+bar(score.validated,next.weeks,'purple')+'</div></div>':'<p class="notice">Rang maximal acquis. Continue à construire ta régularité.</p>';
 const paused=state.pauses.includes(w.week);
 return `<div class="welcome"><div><p class="eyebrow">JOURNAL PERSONNEL</p><h1>Salut, Kévin.</h1></div><span class="tag">${shortDate(w.week)} – ${shortDate(C.addDays(w.week,6))}</span></div>
 <div class="card rank-card"><div class="rank-top"><div><p class="rank-label">RANG ACQUIS</p><div class="xp-total">${fmt(score.xp)} <small>XP</small></div><p class="muted">${score.validated} semaine${score.validated===1?'':'s'} validée${score.validated===1?'':'s'}</p></div><div class="rank-orb"><span class="rank-letter">${score.rank.name}</span></div></div>${rankProgress}</div>
 <div class="section">${recoveryBanner(true)}</div><div class="section">${section('Cette semaine','<span class="muted">Lun. → dim.</span>')}<div class="week-grid">${progressMetric('Musculation',w.muscu)}${progressMetric('Course',w.run)}</div>
 <div class="card week-summary"><div><strong>${w.valid?'Semaine validée ✓':'2 muscu + 2 courses'}</strong><p class="muted">${w.valid?'Objectif de régularité atteint':'Bonus de validation : +100 XP'}</p></div><span class="gain">+${fmt(w.raw)} XP</span></div>
 <button class="small-btn block" style="margin-top:8px" data-action="weekly-report">Bilan hebdomadaire</button><div class="actions"><button class="primary" data-tab="strength">+ Musculation</button><button class="secondary" data-tab="run">+ Course</button></div></div>
 <div class="section">${mainQuestCard(false)}</div><div class="section">${section('Quêtes de la semaine','<span class="pill">'+done.length+'/3</span>')}${quests.map(q=>`<button class="quest ${done.includes(q.id)?'completed':''}" data-action="quest" data-id="${q.id}" aria-pressed="${done.includes(q.id)}"><span class="check" aria-hidden="true">${done.includes(q.id)?'✓':''}</span><div class="quest-info"><h3>${q.name}</h3><div class="muted">${q.detail} · ${q.time}</div></div><span class="quest-xp">+30 XP</span></button>`).join('')}</div>
 <div class="section"><div class="card pause"><div><strong>Pause cette semaine</strong><p class="muted">${paused?'Activée : aucun malus d’inactivité.':'Maladie, blessure ou vacances : pas de malus.'}</p></div><button class="switch" data-action="pause" aria-label="Pause de la semaine" aria-pressed="${paused}"></button></div><div class="card spaced"><div><h3>Périodes de pause</h3><span class="muted">${C.pauseGroups(state.pauses).length} période(s) enregistrée(s)</span></div><button class="small-btn" data-action="pause-periods">Gérer →</button></div><div class="card spaced"><div><h3>Objectif 65 kg</h3><span class="muted">${currentWeight?fmt(currentWeight.kg,2)+' kg · '+dateText(currentWeight.date):'Aucune pesée enregistrée'}</span></div><button class="small-btn" data-tab="weight">Suivi →</button></div></div>
 ${Sync.lastExport&&C.dayNumber(today)-C.dayNumber(Sync.lastExport()||state.createdWeek)>=30?'<div class="card spaced"><div><h3>Sauvegarde mensuelle</h3><p class="muted">Pense à exporter tes données JSON.</p></div><button class="small-btn" data-action="export">Exporter</button></div>':''}<div class="section">${section('Semaines passées')}<div class="card">${Object.values(score.weeks).filter(x=>x.week!==w.week).sort((a,b)=>b.week.localeCompare(a.week)).slice(0,8).map(x=>`<div class="list-row"><div class="row-meta"><strong>${shortDate(x.week)} – ${shortDate(C.addDays(x.week,6))}</strong><div class="muted">${x.muscu} muscu · ${x.run} course${x.run===1?'':'s'}${x.valid?' · validée':''}${x.paused?' · pause':''}${x.penalty?' · malus −100':''}</div></div><strong class="${x.xp<0?'warning':''}">${x.xp>0?'+':''}${x.xp} XP</strong></div>`).join('')||'<p class="history-empty">Ton historique hebdomadaire apparaîtra ici.</p>'}</div></div>`;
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
 const next=C.preserveAchievements(state,incoming);
 if(persist(next,true)){draft=null;saveDraft();runEdit=null;fitPending=[];render();toast('Sauvegarde restaurée. Synchronisation en cours.');}
}
async function previewHistory(revision){
 try{
  const incoming=await Sync.loadHistory(revision);if(!dialog.open)return;
  showDialog(`<h2>Révision ${revision}</h2><p>${incoming.workouts.length} séance(s) muscu · ${incoming.runs.length} course(s) · ${incoming.weights.length} pesée(s) · ${incoming.recovery.length} bilan(s) récupération.</p><p>Les données actuelles seront remplacées, mais tes rangs et paliers acquis resteront conservés. Une nouvelle sauvegarde sera créée.</p><div class="footer-buttons"><button class="primary" id="restore-history">Restaurer cette version</button><button class="secondary" id="export-history">Exporter cette version JSON</button><button class="secondary" data-action="history">Retour</button></div>`);
  document.querySelector('#restore-history').addEventListener('click',()=>confirmAction('Restaurer cette révision ?', 'Les activités, quêtes, pesées, bilans et pauses seront remplacés par cette version.',()=>restoreJournal(incoming)),{once:true});
  document.querySelector('#export-history').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(incoming,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='hybride-revision-'+revision+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);});
 }catch(e){toast(e.message||'Sauvegarde indisponible.');}
}
function strength(){
 if(draft)return workoutForm();
 return `<p class="eyebrow">ENTRAÎNEMENT</p><h1>Musculation</h1><p class="page-sub">Deux séances corps entier, à alterner. Garde environ 2 répétitions en réserve et ajuste à ta récupération.</p>${recoveryBanner(false)}<div class="plan-cards">${Object.entries(C.PLANS).map(([k,p])=>`<button class="plan" data-action="start" data-plan="${k}"><span class="letter">${k}</span><strong>${p.title}</strong><span class="muted">${p.exercises.length} exercices</span><span class="start">Démarrer →</span></button>`).join('')}</div><div class="card section"><h3>Repères d’entraînement</h3><p class="notice">Échauffement progressif 5–8 min. Repos 60–120 s entre les séries, davantage si nécessaire. Au moins un jour de récupération entre A et B si possible. Ne force pas sur une douleur.</p></div><div class="section">${section('Séances enregistrées','<span class="muted">'+state.workouts.length+'</span>')}<div class="card">${latest(state.workouts).map(w=>`<div class="list-row"><div class="row-meta"><strong>Séance ${w.plan} · ${C.PLANS[w.plan].title}</strong><div class="muted">${dateText(w.date)} · ${Object.values(w.exercises).flat().length} séries</div></div><button class="icon-btn" data-action="workout-detail" data-id="${esc(w.id)}" aria-label="Voir séance ${w.plan}">→</button></div>`).join('')||'<p class="history-empty">Aucune séance enregistrée.</p>'}</div></div>`;
}
function previousFor(plan,exercise,date,exclude){return latest(state.workouts.filter(w=>(w.plan===plan||exercise==='row')&&w.id!==exclude&&w.date<=date&&w.exercises[exercise]?.length))[0];}
function startWorkout(plan,existing){
 const p=C.PLANS[plan];draft={plan,date:existing?.date||today,note:existing?.note||'',id:existing?.id||null,rows:{}};
 for(const e of C.planExercises(plan,existing?.exercises||{})){const old=existing?.exercises[e.id]||[];draft.rows[e.id]=Array.from({length:Math.max(e.sets,old.length)},(_,i)=>({reps:old[i]?.reps?.toString()||'',load:old[i]?.load?.toString()||''}));}
 saveDraft();tab='strength';render();window.scrollTo(0,0);
}
function workoutForm(){
 const p=C.PLANS[draft.plan];
 return `<button class="back" data-action="cancel-workout">← Séances</button><p class="eyebrow">SÉANCE ${draft.plan}</p><h1>${p.title}</h1><p class="page-sub">${p.description}</p>${recoveryBanner(false)}<p class="draft-info">Saisis les séries effectuées. Les valeurs grises sont des repères ; une charge vide vaut 0 kg. Les lignes vides sont ignorées.</p>
 <form id="strength-form"><label class="field"><span>Date</span><input type="date" name="date" value="${esc(draft.date)}" max="${today}" min="2000-01-01" required></label>
 ${C.planExercises(draft.plan,draft.rows).map(e=>{const prev=previousFor(draft.plan,e.id,draft.date,draft.id),sets=prev?.exercises[e.id]||[],history=latest(state.workouts.filter(w=>(w.plan===draft.plan||e.id==='row')&&w.id!==draft.id&&w.date<=draft.date&&w.exercises[e.id]?.length)),hint=['rest','caution'].includes(P.recoveryAdvice(state.recovery.find(r=>r.date===today),state,today).tone)&&!draft.id&&draft.date===today?null:C.strengthSuggestion(e,history);return `<div class="card exercise"><div class="exercise-head"><h3>${e.name}</h3><span class="target">${e.sets} × ${e.reps}</span></div><p class="tip">${e.tip} · Charge : ${e.load}.</p><p class="last">${prev?'Dernière fois ('+shortDate(prev.date)+') : '+sets.map(s=>s.reps+' × '+fmt(s.load,2)+' kg').join(' · '):'Dernière performance : —'}</p>${hint?'<p class="progress-hint"><strong>Prochaine étape</strong> · '+esc(hint.text)+'</p>':''}<div class="sets"><div class="set-row set-label"><span>#</span><span>Répétitions</span><span>Charge (kg)</span></div>${draft.rows[e.id].map((r,i)=>`<div class="set-row"><span class="idx">${i+1}</span><input aria-label="${e.name}, série ${i+1}, répétitions" name="${e.id}-r${i}" type="number" inputmode="numeric" min="1" max="500" step="1" placeholder="${sets[i]?.reps??e.defaultReps}" value="${esc(r.reps)}"><input aria-label="${e.name}, série ${i+1}, charge en kg" name="${e.id}-l${i}" type="number" inputmode="decimal" min="0" max="500" step="any" placeholder="${sets[i]?.load??0}" value="${esc(r.load)}"></div>`).join('')}</div><div class="actions" style="margin-top:10px"><button type="button" class="small-btn" data-action="add-set" data-id="${e.id}" ${draft.rows[e.id].length>=12?'disabled':''}>+ Série</button><button type="button" class="small-btn" data-action="remove-set" data-id="${e.id}" ${draft.rows[e.id].length<=1?'disabled':''}>− Série</button></div></div>`;}).join('')}
 <label class="field"><span>Note (facultative)</span><textarea name="note" maxlength="1000" placeholder="Ressenti, technique, récupération…">${esc(draft.note)}</textarea></label><button class="primary block" type="submit">${draft.id?'Enregistrer les modifications':'Valider la séance'}</button></form>`;
}
function rpeSelect(value=0,name='rpe'){
 return `<select name="${name}" aria-label="Ressenti"><option value="0" ${value===0?'selected':''}>Non renseigné</option>${[1,2,3,4,5,6,7,8,9,10].map(i=>`<option value="${i}" ${i===value?'selected':''}>${i}/10${i===1?' — très facile':i===5?' — modéré':i===10?' — maximal':''}</option>`).join('')}</select>`;
}
function run(){
 const x=runEdit,seconds=x?.duration||0;
 return `<p class="eyebrow">ENDURANCE</p><h1>Course à pied</h1><p class="page-sub">Enregistre une sortie ou importe son fichier FIT depuis Garmin Connect.</p>
 ${recoveryBanner(false)}<div class="card"><h2>${x?'Modifier la sortie':'Saisie manuelle'}</h2><form id="run-form"><label class="field"><span>Date</span><input type="date" name="date" required min="2000-01-01" max="${today}" value="${x?.date||today}"></label>
 <label class="field"><span>Distance (km)</span><input name="distance" type="number" min=".001" max="1000" inputmode="decimal" step="any" required placeholder="5,00" value="${x?.distance??''}"></label>
 <span class="field-label">Durée</span><div class="duration-grid"><label class="field"><span>Heures</span><input type="number" name="hours" min="0" max="168" inputmode="numeric" value="${Math.floor(seconds/3600)||''}" placeholder="0"></label><label class="field"><span>Minutes</span><input type="number" name="minutes" min="0" max="59" inputmode="numeric" value="${Math.floor(seconds%3600/60)||''}" placeholder="30"></label><label class="field"><span>Secondes</span><input type="number" name="seconds" min="0" max="59" inputmode="numeric" value="${seconds%60||''}" placeholder="0"></label></div>
 <label class="field"><span>Ressenti (effort perçu)</span>${rpeSelect(x?.rpe||0)}</label><label class="field"><span>Note (facultative)</span><textarea name="note" maxlength="1000" placeholder="Terrain, fatigue, sensations…">${esc(x?.note||'')}</textarea></label><button class="primary block" type="submit">${x?'Enregistrer les modifications':'Valider la course'}</button>${x?'<button class="small-btn block" type="button" data-action="cancel-run" style="margin-top:8px">Annuler</button>':''}</form></div>
 <div class="card"><h2>Importer un FIT Garmin</h2><p class="notice">Seules les sessions de course sont importées, à partir de la date, de la distance et du temps actif. Décompresse le ZIP Garmin si nécessaire.</p><label class="file-action">Choisir un fichier .FIT<input type="file" id="fit-file" accept=".fit,application/octet-stream"></label>
 ${fitPending.length?`<form id="fit-form" style="margin-top:16px"><h3>Vérifier l’import</h3>${fitPending.map((r,i)=>`<div class="list-row"><div class="row-meta"><strong>${fmt(r.distance,3)} km · ${C.fmtDuration(r.duration)}</strong><p class="muted">${dateText(r.date)} · ${C.fmtPace(r.duration,r.distance)}</p><label class="field" style="margin:8px 0 0"><span>Ressenti</span>${rpeSelect(0,'rpe'+i)}</label></div></div>`).join('')}<button class="primary block" type="submit">Importer ${fitPending.length} sortie${fitPending.length===1?'':'s'}</button><button class="small-btn block" type="button" style="margin-top:8px" data-action="cancel-fit">Annuler</button></form>`:''}</div>
 <div class="section">${section('Historique','<span class="muted">'+state.runs.length+' sorties</span>')}<div class="card">${latest(state.runs).map(r=>`<div class="list-row"><div class="row-meta"><strong>${fmt(r.distance,3)} km · ${C.fmtDuration(r.duration)}</strong><div class="muted">${dateText(r.date)} · ${C.fmtPace(r.duration,r.distance)} · ${r.source==='fit'?'FIT':'manuel'}${r.rpe?' · RPE '+r.rpe+'/10':''}</div></div><button class="icon-btn" data-action="run-detail" data-id="${esc(r.id)}" aria-label="Voir la course">→</button></div>`).join('')||'<p class="history-empty">Aucune course enregistrée.</p>'}</div></div>`;
}
function chart(weights){
 if(!weights.length)return '<div class="empty-chart">Ajoute une première pesée pour afficher la courbe.</div>';
 const data=[...weights].sort((a,b)=>a.date.localeCompare(b.date)),W=330,H=190,L=35,R=12,T=16,B=36;
 const dmin=C.dayNumber(data[0].date),dmax=Math.max(dmin+1,C.dayNumber(data.at(-1).date)),lo=Math.floor(Math.min(65,...data.map(x=>x.kg))-1),hi=Math.ceil(Math.max(65,...data.map(x=>x.kg))+1);
 const X=d=>L+(C.dayNumber(d)-dmin)/(dmax-dmin)*(W-L-R),Y=y=>T+(hi-y)/(hi-lo)*(H-T-B);
 const pts=data.map(x=>X(x.date).toFixed(2)+','+Y(x.kg).toFixed(2)).join(' ');
 const grid=[lo,lo+(hi-lo)/2,hi],trend=C.rollingWeights(data,today),trendPts=trend.map(x=>X(x.date).toFixed(2)+','+Y(x.kg).toFixed(2)).join(' ');
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution du poids et ligne objectif à 65 kilogrammes">${grid.map(v=>`<line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#313b52"/><text x="0" y="${Y(v)+4}">${fmt(v,1)}</text>`).join('')}<line x1="${L}" y1="${Y(65)}" x2="${W-R}" y2="${Y(65)}" stroke="#b7a3ff" stroke-width="1.5" stroke-dasharray="5 5"/><text x="${W-R}" y="${Y(65)-6}" text-anchor="end" style="fill:#b7a3ff">65 kg</text><polyline points="${pts}" fill="none" stroke="#a9f7d7" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>${trend.length?`<polyline points="${trendPts}" fill="none" stroke="#a9f7d7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`:''}${data.length<=80?data.map(x=>`<circle cx="${X(x.date)}" cy="${Y(x.kg)}" r="3" fill="#a9f7d7"><title>${dateText(x.date)} : ${fmt(x.kg,2)} kg</title></circle>`).join(''):''}<text x="${L}" y="${H-10}">${shortDate(data[0].date)}</text>${data.length>1?`<text x="${W-R}" y="${H-10}" text-anchor="end">${shortDate(data.at(-1).date)}</text>`:''}</svg>`;
}
function weight(){
 const weights=latest(state.weights),last=weights[0],wb=C.weightProgress(state,today),baseline=wb.baseline,progress=baseline===null||wb.average===null?0:baseline>=65?100:clamp((wb.average-baseline)/(65-baseline)*100,0,100);
 return `<p class="eyebrow">OBJECTIF PERSONNEL</p><h1>Poids</h1><p class="page-sub">Suis la tendance à long terme, pas les fluctuations quotidiennes.</p><div class="card"><div class="spaced"><div><span class="muted">Dernière mesure</span><div class="weight-now">${last?fmt(last.kg,2):'—'} <small>kg</small></div></div><div style="text-align:right"><span class="muted">Objectif</span><h2 style="margin:6px 0 0">65 kg</h2>${wb.average!==null?'<span class="muted">'+(wb.average>=65?'Objectif atteint en moyenne':fmt(65-wb.average,2)+' kg restants en moyenne')+'</span>':''}</div></div>${wb.average!==null?bar(progress,100):''}<div class="trend-card"><span class="muted">Moyenne des 7 derniers jours · ${wb.count} mesure(s)</span><strong>${wb.average===null?'Données insuffisantes (3 minimum)':fmt(wb.average,2)+' kg'}</strong></div>${chart(weights)}<p class="muted">Ligne fine : pesées · ligne épaisse : moyenne glissante (3 mesures minimum).</p><div class="stat-grid"><div><span class="muted">Départ</span><strong>${baseline===null?'—':fmt(baseline,2)+' kg'}</strong></div><div><span class="muted">Bonus confirmé</span><strong>+${wb.xp} XP</strong></div></div><p class="notice">+30 XP par palier de 0,5 kg au-dessus de ta première mesure, jusqu’à 65 kg, confirmé par deux moyennes sur 7 jours, chacune calculée avec au moins 3 pesées et espacée d’au moins 7 jours. Les fluctuations ponctuelles ne retirent pas les XP déjà acquis. Le poids de départ est conservé.</p></div>
 <div class="card"><h2>Ajouter une pesée</h2><form id="weight-form"><label class="field"><span>Date</span><input type="date" name="date" min="2000-01-01" max="${today}" value="${today}" required></label><label class="field"><span>Poids (kg)</span><input type="number" name="kg" min="20" max="300" step="any" inputmode="decimal" placeholder="${last?fmt(last.kg,1):'60,0'}" required></label><button class="primary block" type="submit">Enregistrer la pesée</button><p class="settings-note">Une seule mesure par jour : une nouvelle saisie à la même date remplace la précédente.</p></form></div><div class="section">${section('Historique')}<div class="card">${weights.map(x=>`<div class="list-row"><div class="row-meta"><strong>${fmt(x.kg,2)} kg</strong><span class="muted">${dateText(x.date)}</span></div><button class="icon-btn" data-action="delete-weight" data-id="${esc(x.id)}" aria-label="Supprimer la pesée">×</button></div>`).join('')||'<p class="history-empty">Aucune pesée enregistrée.</p>'}</div></div>`;
}
function settings(){
 const score=C.calculate(state,today);
 return `<button class="back" data-tab="home">← Accueil</button><p class="eyebrow">SYSTÈME</p><h1>Réglages</h1><p class="page-sub">Ton journal est privé et synchronisé avec tes appareils connectés.</p>
 <div class="card"><h2>Compte & synchronisation</h2><p class="notice">La progression est sauvegardée localement puis synchronisée. Les brouillons non validés restent sur cet appareil.</p><div class="footer-buttons"><button class="primary block" data-action="sync-now">Synchroniser maintenant</button><button class="secondary block" data-action="sync-archive">Exporter les dernières versions en conflit</button><button class="secondary block" data-action="reauth">Reconnecter le compte</button><button class="secondary block" data-action="logout">Se déconnecter</button></div></div><div class="card"><h2>Sauvegardes automatiques</h2><p class="notice">Les révisions précédentes sont conservées dans Supabase, dans la limite de rétention prévue.</p><button class="primary block" data-action="history">Consulter l’historique</button></div><div class="card"><h2>Sauvegarde JSON</h2><p class="notice">Exporte régulièrement tes données, notamment avant une réinstallation ou un changement d’iPhone. Les données validées sont aussi sauvegardées dans Supabase lorsque la connexion est disponible.</p><div class="footer-buttons"><button class="primary block" data-action="export">Exporter la sauvegarde</button><label class="file-action">Restaurer une sauvegarde<input type="file" id="json-file" accept=".json,application/json"></label></div><p class="settings-note">La restauration remplace les journaux après confirmation, sans faire baisser le rang déjà acquis.</p><p class="online-status">${offlineReady?'✓ Application hors ligne préparée.':'Le mode hors ligne requiert une première ouverture en HTTPS.'}</p>${storageBlocked?'<p class="notice warning">Stockage indisponible : vérifie que Safari autorise le stockage, ou restaure une sauvegarde.</p>':''}</div>
 <div class="card"><h2>Règles XP</h2><div class="rules"><p><strong>Muscu & course :</strong> 100 XP par activité, au maximum 3 par sport et par semaine.</p><p><strong>Semaine validée :</strong> 2 muscu + 2 courses = +100 XP. Les semaines non consécutives se cumulent.</p><p><strong>Quêtes :</strong> 30 XP chacune, 3 nouvelles chaque lundi (aucun doublon de la semaine précédente).</p><p><strong>Inactivité :</strong> −100 XP pour une semaine terminée sans muscu ni course, à partir de la semaine d’installation. La pause neutralise ce malus. Le total ne descend jamais sous 0 ; le rang acquis est conservé.</p><p><strong>Poids :</strong> aucun XP pour la saisie seule ; bonus de 30 XP par palier confirmé de +0,5 kg jusqu’à la cible, selon les règles de l’onglet Poids.</p></div></div>
 <div class="card"><h2>Rangs</h2><table class="rank-table"><thead><tr><th>Rang</th><th>XP</th><th>Semaines validées</th></tr></thead><tbody>${C.RANKS.map(r=>`<tr class="${r.name===score.rank.name?'current':''}"><td>${r.name}${r.name===score.rank.name?' ✓':''}</td><td>${fmt(r.xp)}</td><td>${r.weeks}</td></tr>`).join('')}</tbody></table><p class="notice">Les deux conditions sont nécessaires. Un rang acquis ne redescend jamais, même après un malus ou une correction de données.</p></div>
 <div class="card"><h2>À propos</h2><p class="notice">HYBRIDE · V2.2. Compte personnel Supabase, aucune publicité. Le code est statique ; les fichiers FIT sont traités localement, seules les activités validées sont synchronisées.</p><p class="notice">Sur iPhone : ouvrir avec Safari, Partager → Sur l’écran d’accueil. Après installation, ouvrir l’app une première fois avec une connexion.</p></div>`;
}
function render(){
 today=C.isoDate();const page={home,strength,run,weight,progression,recovery,settings}[tab]||home;
 main.innerHTML=page();formDirty=false;document.querySelectorAll('.nav button').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
}
function showDialog(html){dialog.innerHTML=html;if(!dialog.open)dialog.showModal();}
function closeDialog(){if(dialog.open)dialog.close();dialog.innerHTML='';}
function confirmAction(title,message,action){
 showDialog(`<h2>${esc(title)}</h2><p>${esc(message)}</p><div class="actions"><button class="secondary" data-action="dialog-close">Annuler</button><button class="danger" id="confirm-btn">Confirmer</button></div>`);document.querySelector('#confirm-btn').addEventListener('click',()=>{closeDialog();action();},{once:true});
}
function workoutDetail(x){
 showDialog(`<h2>Séance ${x.plan} · ${dateText(x.date)}</h2>${C.planExercises(x.plan,x.exercises).filter(e=>x.exercises[e.id]?.length).map(e=>`<div class="list-row"><div class="row-meta"><strong>${e.name}</strong><span class="muted">${x.exercises[e.id].map(s=>s.reps+' × '+fmt(s.load,2)+' kg').join(' · ')}</span></div></div>`).join('')}${x.note?'<p style="white-space:pre-wrap;margin-top:12px">'+esc(x.note)+'</p>':''}<div class="footer-buttons" style="margin-top:15px"><button class="primary" data-action="edit-workout" data-id="${esc(x.id)}">Modifier</button><button class="danger" data-action="delete-workout" data-id="${esc(x.id)}">Supprimer</button><button class="secondary" data-action="dialog-close">Fermer</button></div>`);
}
function runDetail(x){
 showDialog(`<h2>${fmt(x.distance,3)} km · ${dateText(x.date)}</h2><p>${C.fmtDuration(x.duration)} · ${C.fmtPace(x.duration,x.distance)}<br>Ressenti : ${x.rpe?x.rpe+'/10':'non renseigné'} · ${x.source==='fit'?'FIT':'Saisie manuelle'}</p>${x.note?'<p style="white-space:pre-wrap">'+esc(x.note)+'</p>':''}<div class="footer-buttons"><button class="primary" data-action="edit-run" data-id="${esc(x.id)}">Modifier</button><button class="danger" data-action="delete-run" data-id="${esc(x.id)}">Supprimer</button><button class="secondary" data-action="dialog-close">Fermer</button></div>`);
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
 return `<h1>Progression</h1><p class="page-sub">Une progression équilibrée, construite sur tes entraînements validés.</p>${profileRadar(tree)}${mainQuestCard(true)}
 <div class="section">${section('Arbre de compétences')}<div class="skill-tree">${tree.map(s=>`<div class="card skill"><div class="spaced"><h3>${s.name}</h3><span class="pill">${s.label}</span></div><div class="skill-nodes" aria-label="Niveau ${s.level} sur ${s.levels.length}">${s.levels.map((n,i)=>`<span class="${s.level>i?'unlocked':''}"><b>${s.level>i?'✓':i+1}</b><small>${n}</small></span>`).join('')}</div><p class="muted">${s.count} ${s.count===1?s.unit.replace(/^jours/,'jour').replace(/^semaines/,'semaine').replace(/validées$/,'validée'):s.unit} · ${s.level===s.levels.length?'Tous les paliers atteints':'Prochain palier : '+s.next}</p><p class="notice">${s.detail}</p></div>`).join('')}</div><p class="notice">Les niveaux reflètent ta pratique enregistrée, pas un test de capacité physique. Pas de malus supplémentaire.</p></div>
 <div class="section">${section('Records personnels')}<div class="card"><h3>Course à pied</h3>${r.longest?`<div class="list-row"><div class="row-meta"><strong>Plus longue sortie</strong><span class="muted">${dateText(r.longest.date)} · ${C.fmtDuration(r.longest.duration)}</span></div><strong>${fmt(r.longest.distance,2)} km</strong></div>`:'<p class="history-empty">Aucune sortie enregistrée.</p>'}${r.distances.map(x=>`<div class="list-row"><div class="row-meta"><strong>${x.label}</strong><span class="muted">${x.best?dateText(x.best.date)+' · '+fmt(x.best.distance,3)+' km':'Aucun chrono comparable'}</span></div><strong>${x.best?C.fmtDuration(x.best.duration):'—'}</strong></div>`).join('')}<p class="notice">Chronos sur sorties complètes à ±1 % de la distance cible, pas de temps intermédiaires estimés.</p></div>
 <div class="card"><h3>Musculation</h3>${strengths.map(x=>`<details class="record"><summary><span>${esc(x.name)}</span><strong>${x.loadLabel==='sans charge'?x.reps.reps+' reps':fmt(x.heavy.load,2)+' kg × '+x.heavy.reps}</strong></summary><p class="muted">${esc(x.loadLabel)} · ${x.sessions} jour(s) de pratique</p><div class="goal-line"><span>Charge maximale · ${dateText(x.heavy.date)}</span><strong>${fmt(x.heavy.load,2)} kg × ${x.heavy.reps}</strong></div><div class="goal-line"><span>Répétitions maximales · ${dateText(x.reps.date)}</span><strong>${x.reps.reps} × ${fmt(x.reps.load,2)} kg</strong></div></details>`).join('')||'<p class="history-empty">Enregistre une séance pour afficher tes records.</p>'}<p class="notice">Meilleures séries réellement saisies. Les charges sont celles du journal, pas des estimations de 1RM. Ne force pas pour battre un record.</p></div></div>`;
}
function weeklyReport(week=C.weekOf(today)){
 const score=C.calculate(state,today), current=score.current.week, w=score.weeks[week]; if(!w)return;
 const prev=C.addDays(week,-7),end=C.addDays(week,6),runs=state.runs.filter(r=>r.date>=week&&r.date<=end),km=runs.reduce((n,r)=>n+r.distance,0),duration=runs.reduce((n,r)=>n+r.duration,0), previous=state.runs.filter(r=>C.weekOf(r.date)===prev).reduce((n,r)=>n+r.distance,0);
 const rec=P.recoveryWeek(state,week,today);
 const advice=w.paused?'Semaine en pause : reprends progressivement selon tes sensations.':w.valid?'Objectif de régularité atteint. Maintiens ce rythme si tu récupères bien.':week===current?'Semaine en cours : répartis les séances et garde des jours de récupération.':'Semaine terminée : reprends ton rythme habituel, sans rattraper les séances manquées.';
 showDialog(`<h2>Bilan hebdomadaire</h2><p class="muted">${shortDate(week)} – ${shortDate(end)} · ${week===current?'En cours':'Terminée'}</p><div class="actions"><button class="small-btn" data-action="weekly-report" data-id="${prev}" ${score.weeks[prev]?'':'disabled'}>← Précédente</button><button class="small-btn" data-action="weekly-report" data-id="${C.addDays(week,7)}" ${week===current?'disabled':''}>Suivante →</button></div><div class="list-row"><strong>Musculation</strong><span>${w.muscu} / 2</span></div><div class="list-row"><strong>Course</strong><span>${w.run} / 2</span></div><div class="list-row"><strong>Distance totale</strong><span>${fmt(km,2)} km</span></div><div class="list-row"><strong>Temps de course</strong><span>${C.fmtDuration(duration)}</span></div><div class="list-row"><strong>Distance semaine précédente</strong><span>${score.weeks[prev]?fmt(previous,2)+' km':'—'}</span></div><div class="list-row"><strong>Quêtes</strong><span>${w.quest} / 3</span></div><div class="list-row"><strong>Bilans récupération</strong><span>${rec.count}/7</span></div><div class="list-row"><strong>Sommeil moyen</strong><span>${rec.averageSleep===null?'—':fmt(rec.averageSleep,1)+' h ('+rec.sleepCount+' j)'}</span></div><div class="list-row"><strong>XP net</strong><span>${w.xp>0?'+':''}${fmt(w.xp)}</span></div><p class="notice">${advice}</p><button class="secondary block" data-action="dialog-close">Fermer</button>`);
}
function exportData(){
 persistRank();const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='hybride-sauvegarde-'+today+'.json';document.body.appendChild(a);a.click();a.remove();Sync.markExport?.();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Sauvegarde préparée. Conserve-la dans Fichiers.');
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button');if(!b)return;today=C.isoDate();
 if(b.dataset.tab){navigate(b.dataset.tab);return;}
 const a=b.dataset.action,id=b.dataset.id;
 if(a==='settings'){navigate('settings');return;}
 if(a==='quest'){const w=C.weekOf(today);if(update(s=>{const arr=s.quests[w]||[];s.quests[w]=arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];}))toast('Quête mise à jour.');}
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
 if(a==='edit-run'){runEdit=state.runs.find(x=>x.id===id)||null;closeDialog();render();window.scrollTo(0,0);}
 if(a==='cancel-run'){runEdit=null;render();}
 if(a==='cancel-fit'){fitPending=[];render();}
 if(a==='delete-workout'||a==='delete-run'||a==='delete-weight'){const key=a==='delete-workout'?'workouts':a==='delete-run'?'runs':'weights';confirmAction('Supprimer cette entrée ?','Les XP et statistiques seront recalculés. Ton rang acquis reste conservé.',()=>{if(update(s=>s[key]=s[key].filter(x=>x.id!==id)))toast('Entrée supprimée.');});}
 if(a==='export')exportData();
 if(a==='sync-now')Sync.sync();
 if(a==='sync-archive')Sync.exportArchive();
 if(a==='reauth')Sync.reauth();
 if(a==='logout')Sync.logout();
 if(a==='dialog-close')closeDialog();
});
document.addEventListener('input',e=>{if(e.target.closest('#strength-form'))readDraft();if(e.target.closest('#run-form,#weight-form,#fit-form,#recovery-form'))formDirty=true;});
document.addEventListener('submit',event=>{
 const form=event.target;if(!['strength-form','run-form','weight-form','fit-form','pause-form','recovery-form'].includes(form.id))return;event.preventDefault();today=C.isoDate();const fd=new FormData(form);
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
  const next=copy(state),entry={id:draft.id||C.id(),date:draft.date,plan:draft.plan,exercises,note:draft.note};
  next.workouts=next.workouts.filter(x=>x.id!==entry.id);next.workouts.push(entry);
  if(persist(next)){draft=null;saveDraft();render();window.scrollTo(0,0);toast('Séance enregistrée.');}
 }
 if(form.id==='run-form'){
  const date=String(fd.get('date')),distance=Number(fd.get('distance')),duration=Number(fd.get('hours')||0)*3600+Number(fd.get('minutes')||0)*60+Number(fd.get('seconds')||0);
  if(!C.validDate(date,today)||!Number.isFinite(distance)||distance<=0||!Number.isInteger(duration)||duration<1||duration>604800){toast('Vérifie la date, la distance et la durée.');return;}
  const entry={id:runEdit?.id||C.id(),date,distance,duration,rpe:Number(fd.get('rpe')),note:String(fd.get('note')),source:runEdit?.source||'manual',fitKey:runEdit?.fitKey||''};
  const next=copy(state);next.runs=next.runs.filter(r=>r.id!==entry.id);next.runs.push(entry);
  if(persist(next)){runEdit=null;render();window.scrollTo(0,0);toast('Course enregistrée.');}
 }
 if(form.id==='weight-form'){
  const date=String(fd.get('date')),kg=Number(fd.get('kg'));if(!C.validDate(date,today)||!Number.isFinite(kg)||kg<20||kg>300){toast('Vérifie la date et le poids.');return;}
  const old=state.weights.find(x=>x.date===date);
  const commit=()=>{if(update(s=>{s.weights=s.weights.filter(x=>x.date!==date);s.weights.push({id:old?.id||C.id(),date,kg});}))toast('Pesée enregistrée.');};
  if(old)confirmAction('Remplacer la pesée ?',dateText(date)+' : '+fmt(old.kg,2)+' kg → '+fmt(kg,2)+' kg.',commit);else commit();
 }
 if(form.id==='fit-form'){
  const next=copy(state);let count=0;
  fitPending.forEach((r,i)=>{if(!next.runs.some(x=>x.fitKey&&x.fitKey===r.fitKey)){next.runs.push({...r,id:C.id(),rpe:Number(fd.get('rpe'+i)),note:''});count++;}});
  if(persist(next)){fitPending=[];render();toast(count?count+' sortie(s) importée(s).':'Aucune nouvelle sortie.');}
 }
});
document.addEventListener('change',async e=>{
 const input=e.target;if(input.name==='date'&&input.closest?.('#recovery-form')&&C.validDate(input.value,C.isoDate())){recoveryDate=input.value;render();return;}const file=input.files?.[0];if(!file)return;
 if(input.id==='fit-file'){
  try{if(file.size>50*1024*1024)throw Error('Fichier trop volumineux (50 Mo maximum).');const parsed=F.parse(await file.arrayBuffer());let duplicates=0;const keys=new Set(state.runs.map(x=>x.fitKey).filter(Boolean));fitPending=parsed.filter(r=>{if(keys.has(r.fitKey)){duplicates++;return false;}keys.add(r.fitKey);return C.validDate(r.date,today)&&r.distance>=.001;});render();if(!fitPending.length)toast(duplicates?'Sortie(s) déjà importée(s).':'Aucune sortie importable à une date valide.');else toast(fitPending.length+' sortie(s) à vérifier'+(duplicates?', '+duplicates+' doublon(s) ignoré(s).':'.'));}catch(err){fitPending=[];render();toast(err.message||'Import FIT impossible.');}
 }
 if(input.id==='json-file'){
  try{if(file.size>20*1024*1024)throw Error('Sauvegarde trop volumineuse (20 Mo maximum).');const incoming=C.cleanBackup(JSON.parse(await file.text()),today);
  confirmAction('Restaurer cette sauvegarde ?',incoming.workouts.length+' muscu, '+incoming.runs.length+' courses, '+incoming.weights.length+' pesées. Les données actuelles seront remplacées.',()=>{
   restoreJournal(incoming);
  });}catch(err){toast(err.message||'Sauvegarde illisible.');}finally{input.value='';}
 }
});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
Sync.init({start:initial,state:next=>{state=next;today=C.isoDate();if(!dialog.open&&!formDirty&&!(tab==='strength'&&draft)&&!document.activeElement?.closest?.('#run-form,#weight-form,#fit-form,#recovery-form'))render();},lock:()=>{state=null;draft=null;runEdit=null;fitPending=[];closeDialog();main.innerHTML='';}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state){const old=today;today=C.isoDate();persistRank();if(old!==today&&(tab==='home'||tab==='settings')&&!formDirty)render();}});
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;if(state&&tab==='settings')render();}).catch(()=>{});}
})();
