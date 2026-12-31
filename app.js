'use strict';
const $=id=>document.getElementById(id);
let feed={jobs:[],sources:[]};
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
function validLink(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
async function refresh(){try{let r=await fetch('./jobs.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);feed=await r.json();render();}catch(e){$('health').textContent='Unable to load feed; retry shortly. Previously displayed data may be stale.';}}
function render(){
 const health=feed.sources.filter(x=>x.status==='ok').length;
 $('health').textContent='Last collection: '+date(feed.last_run)+' · '+health+'/'+feed.sources.length+' responding sources · Hourly scheduled collection';
 let jobs=feed.jobs,counts=[['Match',jobs.filter(j=>j.fit==='match'&&!j.stale).length],['3-year stretch',jobs.filter(j=>j.fit==='stretch'&&!j.stale).length],['Needs review',jobs.filter(j=>j.fit==='review'&&!j.stale).length]];
 $('stats').replaceChildren(...counts.map(([k,v])=>{let x=node('div');x.append(node('strong',v),node('span',k));return x;}));
 let f=$('fit').value,c=$('category').value,q=$('query').value.trim().toLowerCase(),age=$('age').value,sort=$('sort').value,at=Date.now();
 let rows=jobs.filter(j=>(f==='all'||(f==='eligible'?['match','stretch'].includes(j.fit):f===j.fit))&&(c==='all'||j.category===c)&&ageMatches(j.posted,age,at)&&[j.company,j.title,j.location,j.category].join(' ').toLowerCase().includes(q));
 rows.sort((a,b)=>Number(a.stale)-Number(b.stale)||(sort==='posted'?byNewest(a,b,'posted',at):sort==='discovered'?byNewest(a,b,'first_seen',at):({match:0,stretch:1,review:2,outside:3}[a.fit]-{match:0,stretch:1,review:2,outside:3}[b.fit]))||byNewest(a,b,'first_seen',at));
 $('result-count').textContent=rows.length+' of '+jobs.length+' roles shown';
 $('jobs').replaceChildren();
 if(!rows.length)$('jobs').append(node('p','No jobs matching the selected filters. See source health before assuming no openings.'));
 for(let j of rows){
  let a=node('article'),tags=node('div',null,'tags');
  tags.append(node('span',j.experience,'tag '+j.fit),node('span',j.category,'tag'),node('span',postedLabel(j,at),'tag '+(postingAgeMs(j.posted,at)===null?'review':'posting-age')));
  if(j.stale)tags.append(node('span','Source failed — reverify','tag review'));
  a.append(tags,node('h2',j.title),node('p',j.company+' · '+j.location),node('p',(postingAgeMs(j.posted,at)===null?'Posting date not provided':'Posted: '+date(j.posted))+' · '+discoveryLabel(j,at)+' ('+date(j.first_seen)+')'));
  if(j.evidence.length){let d=node('details',null,'evidence');d.append(node('summary','Experience evidence'));let ul=node('ul');for(let t of j.evidence)ul.append(node('li',t));d.append(ul);a.append(d);}
  let actions=node('div',null,'actions');
  if(validLink(j.url)){let link=node('a','Apply on employer site','button');link.href=j.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}
  a.append(actions);$('jobs').append(a);
 }
 $('sources').replaceChildren(...feed.sources.map(s=>{let x=node('div',null,'source');x.append(node('strong',s.name+' · '+s.status),node('span',s.status==='ok'?s.scanned+' scanned · '+s.roles+' relevant · '+s.match+' match · '+s.stretch+' stretch · '+s.review+' review':s.error||'Error'));return x;}));
}
for(let id of ['query','category','fit','age','sort'])$(id).addEventListener('input',render);
$('reload').addEventListener('click',refresh);refresh();setInterval(refresh,60000);
