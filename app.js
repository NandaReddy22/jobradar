'use strict';
const $=id=>document.getElementById(id);
let feed={jobs:[],sources:[]};
function node(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
function date(s){return s?new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'Not available';}
function validLink(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
async function refresh(){try{let r=await fetch('./jobs.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);feed=await r.json();render();}catch(e){$('health').textContent='Unable to load feed; retry shortly. Previously displayed data may be stale.';}}
function render(){
 const health=feed.sources.filter(x=>x.status==='ok').length;
 $('health').textContent='Last collection: '+date(feed.last_run)+' · '+health+'/'+feed.sources.length+' responding sources · Hourly scheduled collection';
 let jobs=feed.jobs,counts=[['Match',jobs.filter(j=>j.fit==='match'&&!j.stale).length],['3-year stretch',jobs.filter(j=>j.fit==='stretch'&&!j.stale).length],['Needs review',jobs.filter(j=>j.fit==='review'&&!j.stale).length]];
 $('stats').replaceChildren(...counts.map(([k,v])=>{let x=node('div');x.append(node('strong',v),node('span',k));return x;}));
 let f=$('fit').value,c=$('category').value,q=$('query').value.trim().toLowerCase();
 let rows=jobs.filter(j=>(f==='all'||(f==='eligible'?['match','stretch'].includes(j.fit):f===j.fit))&&(c==='all'||j.category===c)&&[j.company,j.title,j.location,j.category].join(' ').toLowerCase().includes(q));
 rows.sort((a,b)=>Number(a.stale)-Number(b.stale)||({match:0,stretch:1,review:2,outside:3}[a.fit]-{match:0,stretch:1,review:2,outside:3}[b.fit])||b.first_seen.localeCompare(a.first_seen));
 $('jobs').replaceChildren();
 if(!rows.length)$('jobs').append(node('p','No jobs matching the selected filters. See source health before assuming no openings.'));
 for(let j of rows){
  let a=node('article'),tags=node('div',null,'tags');
  tags.append(node('span',j.experience,'tag '+j.fit),node('span',j.category,'tag'));
  if(j.stale)tags.append(node('span','Source failed — reverify','tag review'));
  a.append(tags,node('h2',j.title),node('p',j.company+' · '+j.location),node('p','First seen: '+date(j.first_seen)+' · '+(j.posted?'Posted: '+date(j.posted):'Posting date not provided')));
  if(j.evidence.length){let d=node('details',null,'evidence');d.append(node('summary','Experience evidence'));let ul=node('ul');for(let t of j.evidence)ul.append(node('li',t));d.append(ul);a.append(d);}
  let actions=node('div',null,'actions');
  if(validLink(j.url)){let link=node('a','Apply on employer site','button');link.href=j.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}
  a.append(actions);$('jobs').append(a);
 }
 $('sources').replaceChildren(...feed.sources.map(s=>{let x=node('div',null,'source');x.append(node('strong',s.name+' · '+s.status),node('span',s.status==='ok'?s.scanned+' scanned · '+s.roles+' relevant · '+s.match+' match · '+s.stretch+' stretch · '+s.review+' review':s.error||'Error'));return x;}));
}
for(let id of ['query','category','fit'])$(id).addEventListener('input',render);
$('reload').addEventListener('click',refresh);refresh();setInterval(refresh,60000);
