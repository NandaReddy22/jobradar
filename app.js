'use strict';
const $=id=>document.getElementById(id);
let feed={jobs:[],sources:[]};
const IS_PRIVATE=false;
function node(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
function date(s){return s?new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'Not available';}
const DAY_MS=24*60*60*1000;
function postingAgeMs(posted,at=Date.now()){
 if(typeof posted!=='string'||!posted.trim())return null;
 const ms=Date.parse(posted);return Number.isFinite(ms)&&ms<=at?at-ms:null;
}
function ageLabel(ms){
 if(ms===null)return 'Age unknown';
 const days=Math.floor(ms/DAY_MS);
 if(days===0)return 'Less than 24 hours ago';
 if(days===1)return '1 day ago';
 if(days<7)return days+' days ago';
 if(days<30){const weeks=Math.floor(days/7);return weeks+' week'+(weeks===1?'':'s')+' ago';}
 const months=Math.floor(days/30);return months+' month'+(months===1?'':'s')+' ago';
}
function ageMatches(posted,filter,at=Date.now()){
 const ms=postingAgeMs(posted,at);
 if(filter==='all')return true;
 if(filter==='unknown')return ms===null;
 if(ms===null)return false;
 if(filter==='older')return ms>30*DAY_MS;
 return ms<=Number(filter)*DAY_MS;
}
function postedLabel(j,at=Date.now()){
 const ms=postingAgeMs(j.posted,at);
 return ms===null?'Posting date unknown':'Posted '+ageLabel(ms);
}
function discoveryLabel(j,at=Date.now()){
 const ms=postingAgeMs(j.first_seen,at);
 return ms===null?'First discovered: date unknown':'First discovered '+ageLabel(ms);
}
function byNewest(a,b,field,at=Date.now()){
 const x=postingAgeMs(a[field],at),y=postingAgeMs(b[field],at);
 return (x??Infinity)===(y??Infinity)?0:(x??Infinity)<(y??Infinity)?-1:1;
}
function greeting(at=new Date()){
 const h=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(at));
 return h<12?'Good morning':h<17?'Good afternoon':'Good evening';
}
function renderGreeting(){
 $('greeting').textContent=greeting()+'.';
 $('today').textContent=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'short'}).format(new Date());
}
function initTheme(){
 let chosen='light';try{chosen=localStorage.getItem('jobradar-theme')||'light'}catch{}
 const setTheme=t=>{document.documentElement.dataset.theme=t;$('theme-toggle').textContent=t==='dark'?'Light mode':'Dark mode';};
 setTheme(chosen==='dark'?'dark':'light');
 $('theme-toggle').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';setTheme(next);try{localStorage.setItem('jobradar-theme',next)}catch{}});
}
const CLOUDS=['Sales Cloud','Service Cloud','Health Cloud'];
function clouds(j){return !j.category.startsWith('Salesforce')?[]:Array.isArray(j.clouds)?j.clouds.filter(x=>CLOUDS.includes(x)):CLOUDS.filter(x=>new RegExp('\\b'+x+'\\b','i').test(j.title));}
function cloudMatches(j,c){return c==='all'||(c==='unknown'?j.category.startsWith('Salesforce')&&!clouds(j).length:clouds(j).includes(c));}
function roleLabel(j){return j.category==='Salesforce Admin / Sales Cloud'?'Salesforce Admin / Analyst':j.category;}
function companyInitials(name){return String(name||'Company').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()||'').join('')||'JR'}
function validLink(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
async function refresh(){try{let r=await fetch('./jobs.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);feed=await r.json();render();}catch(e){$('health').textContent='Feed unavailable · Try refreshing';}finally{$('reload').disabled=false;$('reload').textContent='Refresh listings';}}
function render(){
 renderGreeting();
 const health=feed.sources.filter(x=>x.status==='ok').length;
 $('health').textContent=feed.last_run?'●  '+health+'/'+feed.sources.length+' sources responding  ·  Updated '+date(feed.last_run):'Awaiting first collection';
 let jobs=feed.jobs,counts=[
 ['Total tracked',jobs.length,'all','All recorded opportunities'],
 ['Experience match',jobs.filter(j=>j.fit==='match'&&!j.stale).length,'match','Includes 2.5 years'],
 ['3-year stretch',jobs.filter(j=>j.fit==='stretch'&&!j.stale).length,'stretch','Minimum 3 years'],
 ['Needs review',jobs.filter(j=>j.fit==='review'&&!j.stale).length,'review','Requirements to check']];
 $('stats').replaceChildren(...counts.map(([k,v,cl,sub])=>{let x=node('div',null,'stat-tile stat-'+cl);let line=node('div',null,'stat-top');line.append(node('span',k),node('span',null,'stat-indicator'));x.append(line,node('strong',v),node('small',sub));return x;}));
 let f=$('fit').value,c=$('category').value,cloud=$('cloud').value,q=$('query').value.trim().toLowerCase(),age=$('age').value,sort=$('sort').value,at=Date.now();
 let rows=jobs.filter(j=>(f==='all'||(f==='eligible'?['match','stretch'].includes(j.fit):f===j.fit))&&(c==='all'||j.category===c)&&cloudMatches(j,cloud)&&ageMatches(j.posted,age,at)&&[j.company,j.title,j.location,roleLabel(j),...clouds(j)].join(' ').toLowerCase().includes(q));
 rows.sort((a,b)=>Number(a.stale)-Number(b.stale)||(sort==='posted'?byNewest(a,b,'posted',at):sort==='discovered'?byNewest(a,b,'first_seen',at):({match:0,stretch:1,review:2,outside:3}[a.fit]-{match:0,stretch:1,review:2,outside:3}[b.fit]))||byNewest(a,b,'first_seen',at));
 $('result-count').textContent=rows.length+' of '+jobs.length+' roles shown';
 $('jobs').replaceChildren();
 if(!rows.length){const box=node('div',null,'empty-state');box.append(node('div','◎','empty-icon'),node('h3','No matching opportunities yet'),node('p','Try widening your experience or posting-age filters. The radar checks for new openings every hour.'));$('jobs').append(box);}
 for(let j of rows){
  let a=node('article',null,'job-card'),tags=node('div',null,'tags');
  const top=node('div',null,'job-top');const company=node('div',null,'company-ident');company.append(node('span',companyInitials(j.company),'company-logo'));const info=node('div');info.append(node('strong',j.company,'company-name'),node('span',j.location,'job-location'));company.append(info);top.append(company);const fresh=postingAgeMs(j.posted,at);top.append(node('span',postedLabel(j,at),fresh!==null&&fresh<=7*DAY_MS?'age-chip recent':'age-chip'));
  tags.append(node('span',j.experience,'tag '+j.fit),node('span',roleLabel(j),'tag'));for(const c of clouds(j))tags.append(node('span',c,'tag'));
  if(j.stale)tags.append(node('span','Source failed — reverify','tag review'));
  a.append(top,node('h2',j.title,'job-title'),tags);
 const dates=node('div',null,'job-dates');
 dates.append(node('span',postingAgeMs(j.posted,at)===null?'Posting date not provided':'Posted: '+date(j.posted)),node('span',discoveryLabel(j,at)+' · '+date(j.first_seen)));a.append(dates);
  if(j.evidence.length){let d=node('details',null,'evidence');d.append(node('summary','Experience evidence'));let ul=node('ul');for(let t of j.evidence)ul.append(node('li',t));d.append(ul);a.append(d);}
  let actions=node('div',null,'actions');
  if(validLink(j.url)){let link=node('a','View & apply','button');link.href=j.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}
  a.append(actions);$('jobs').append(a);
 }
 $('sources').replaceChildren(...feed.sources.map(s=>{let x=node('div',null,'source');x.append(node('strong',s.name+' · '+s.status),node('span',s.status==='ok'?s.scanned+' scanned · '+s.roles+' relevant · '+s.match+' match · '+s.stretch+' stretch · '+s.review+' review':s.error||'Error'));return x;}));
}
for(let id of ['query','category','cloud','fit','age','sort'])$(id).addEventListener('input',render);
$('reload').addEventListener('click',()=>{$('reload').disabled=true;$('reload').textContent='Refreshing…';refresh();});
 $('reset-filters').addEventListener('click',()=>{$('query').value='';$('category').value='all';$('cloud').value='all';$('fit').value='eligible';$('age').value='all';$('sort').value='fit';if($('mark'))$('mark').value='open';render();});
 initTheme();renderGreeting();refresh();setInterval(refresh,60000);
