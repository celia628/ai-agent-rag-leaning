import {mountBook} from './book-ui.js';
import {gradeDemo} from './demo-grader.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sample='主动回忆是一种不看资料、主动提取记忆的学习方法。相比反复阅读，主动回忆可以暴露知识盲点，帮助巩固长期记忆。间隔重复是将复习分散在不同时间进行，而不是集中在同一天。结合主动回忆与间隔重复，可以在逐渐拉长的时间间隔中进行自测。错题复盘应关注错误原因、遗漏要点以及下一次复习计划。';
const demoPoints=[{topic:'学习方法',point:'主动回忆',content:'不看资料，主动从记忆中提取知识，以发现盲点并巩固长期记忆。',importance:5},{topic:'复习策略',point:'间隔重复',content:'将复习分散在不同时间，避免集中在同一天。',importance:4},{topic:'复习策略',point:'错题复盘',content:'分析错误原因、遗漏要点，并制定下一次复习计划。',importance:4}];
const demoQuestions=[{point:'主动回忆',question:'主动回忆是什么？它相比反复阅读有什么作用？',standard_answer:demoPoints[0].content,key_points:['不看资料，主动提取记忆','暴露知识盲点','巩固长期记忆'],source_ids:['S1']},{point:'间隔重复',question:'间隔重复如何安排复习？它可以怎样与主动回忆结合？',standard_answer:'将复习分散在不同时间，在逐渐拉长的时间间隔中进行自测。',key_points:['将复习分散在不同时间','在逐渐拉长的间隔中自测'],source_ids:['S1']},{point:'错题复盘',question:'一次有效的错题复盘应该关注哪三个方面？',standard_answer:demoPoints[2].content,key_points:['错误原因','遗漏要点','下一次复习计划'],source_ids:['S1']}];
const demoQuotes = [
  ['不看资料、主动提取记忆', '主动回忆可以暴露知识盲点', '帮助巩固长期记忆'],
  ['将复习分散在不同时间', '在逐渐拉长的时间间隔中进行自测'],
  ['错误原因', '遗漏要点', '下一次复习计划'],
];
for (const [i, question] of demoQuestions.entries()) {
  question.rubric = question.key_points.map((criterion, j) => {
    const quote = demoQuotes[i][j];
    return {criterion, source_id:'S1', quote, start:sample.indexOf(quote)};
  });
}

function renderAssessments(question, assessments) {
  const labels = {0:'未覆盖或有误', 0.5:'部分覆盖', 1:'完整覆盖'};
  return `<ul class="assessment-list">${question.key_points.map((point, i) => {
    const assessment = assessments[i];
    const evidence = question.rubric?.[i];
    const source = evidence ? `<p>资料原句（${esc(evidence.source_id)}）「${esc(evidence.quote)}」</p>` : '';
    const answer = assessment.answer_quote ? `<p>作答原句「${esc(assessment.answer_quote)}」</p>` : '';
    const detail = source || answer ? `<details class="assessment-evidence"><summary>查看该采分点依据</summary>${source}${answer}</details>` : '';
    return `<li><strong>${esc(point)}</strong> <span>${labels[assessment.coverage]}</span><p>${esc(assessment.reason)}</p>${detail}</li>`;
  }).join('')}</ul>`;
}

let state={step:0,mode:'demo',text:sample,name:'主动回忆学习笔记.txt',points:[],questions:[],answers:[],index:0,result:null};let apiKey='',busy=false;
function notice(s){$('#notice').innerHTML=s?`<div class="notice">${esc(s)}</div>`:'';}
const book = mountBook(document.querySelector('#book'),esc,notice);
function render(){const names=['上传资料','知识整理','回忆自测','学习报告'];$('#steps').innerHTML=names.map((n,i)=>`<div class="${state.step===i?'active':''}"><span>${i<state.step?'✓':i+1}</span>${n}</div>`).join('');$('#breadcrumb').textContent=names[state.step];$('#mode').textContent=state.mode==='demo'?'本地示例 · 切换真实 AI':'我的 API · 切换模式';
const head=(n,title,sub)=>`<div class="section-label">STEP ${n} / 04</div><h2>${title}</h2><p class="sub">${sub}</p>`;
if(state.step===0){$('#workspace').innerHTML=`<div class="panel">${head('01','从一份资料开始','上传笔记，或直接粘贴你想掌握的内容。')}<label class="upload"><span class="file-icon">▤</span><strong>${esc(state.name||'选择一份学习资料')}</strong><small>支持 UTF-8 TXT / Markdown，最多 30,000 字</small><input id="file" type="file" accept=".txt,.md,text/plain,text/markdown"></label><label for="material">学习资料</label><textarea id="material" placeholder="在这里粘贴学习内容…">${esc(state.text)}</textarea><div class="actions"><span class="hint">${state.mode==='demo'?'演示模式将使用固定学习笔记及本地评分规则，不会上传你的内容。':'实时模式会将资料发送至 OpenAI；请勿上传敏感信息。'}</span><button id="build">整理知识点 →</button></div></div>`;$('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>150000){notice('文件过大，请拆分为较短章节。');return;}state.text=await f.text();state.name=f.name;render();};$('#material').oninput=e=>state.text=e.target.value;$('#build').onclick=()=>run(async()=>{if(!state.text.trim())throw Error('请先提供学习资料。');if(state.mode==='demo'){state.text=sample;state.name='主动回忆学习笔记.txt';state.points=structuredClone(demoPoints);}else state.points=(await api('knowledge',{text:state.text})).points;if(!book.collect(state.points))throw Error("卡册保存失败");state.step=1;render();},'正在整理知识点…');}
if(state.step===1){$('#workspace').innerHTML=`<div class="panel">${head('02','知识有了结构，记忆才有方向',`${state.mode==='demo'?'演示示例 · ':''}已整理 ${state.points.length} 个知识点，按主题组织，重要程度为 1—5。`)}<div class="cards">${state.points.map(p=>`<article class="card"><span class="tag">${esc(p.topic)}</span><h3>${esc(p.point)}</h3><p>${esc(p.content)}</p><div class="meta">重要程度 ${esc(p.importance)} / 5</div></article>`).join('')}</div><div class="actions"><button class="secondary" id="back">返回资料</button><button id="quiz">开始回忆自测 →</button></div></div>`;$('#back').onclick=()=>{state.step=0;render();};$('#quiz').onclick=()=>run(async()=>{const points=book.practice(state.points);state.questions=state.mode==='demo'?demoPractice(points):(await api('quiz',{text:state.text,points})).questions;state.answers=[];state.index=0;state.result=null;state.step=2;render();},'正在检索资料并生成题目…');}
if(state.step===2){const q=state.questions[state.index];$('#workspace').innerHTML=`<div class="panel">${head('03','先不翻笔记，试着回忆一下',`第 ${state.index+1} / ${state.questions.length} 题 · ${esc(q.point)}`)}<div class="progress"><div style="width:${state.index/state.questions.length*100}%"></div></div><div class="question">${esc(q.question)}</div><textarea id="answer" placeholder="用你自己的话回答，记不全也没关系。" ${state.result?'disabled':''}>${esc(state.result?.answer||'')}</textarea>${state.result?`<div class="feedback"><strong>${state.result.score} / 10 ${state.mode==='demo'?'· 本地规则评分':''}</strong><p>${esc(state.result.feedback)}</p>${renderAssessments(q,state.result.assessments)}<details><summary>查看参考答案</summary><p>${esc(q.standard_answer)}</p></details></div>`:''}<div class="actions"><span class="hint">${state.mode==='demo'?'按示例采分点进行本地规则匹配，不调用 AI；可能漏判同义表达。':'GPT 按采分点判断覆盖程度，分数由程序计算，仅供自测参考。'}</span><button id="submit">${state.result?(state.index===state.questions.length-1?'查看学习报告 →':'下一题 →'):'提交回答 →'}</button></div></div>`;$('#submit').onclick=()=>run(async()=>{if(state.result){state.answers.push({...state.result,question:q});state.result=null;if(++state.index>=state.questions.length)state.step=3;render();return;}const answer=$('#answer').value.trim();if(!answer)throw Error('先写一点你的理解，再提交吧。');const result=state.mode==='demo'?gradeDemo(answer,q):await api('grade',{answer,key_points:q.key_points});if(state.mode==='demo')result.score=Math.round(result.assessments.reduce((s,a)=>s+a.coverage,0)/q.key_points.length*100)/10;if(result.score===10 && !book.correct(state.points.find(p=>p.point===q.point)||q,q.question))throw Error('掌握记录未保存');state.result={...result,answer,attemptId:crypto.randomUUID()};render();},'正在逐点评估回答…');if(state.result && state.result.score<10){const slot=document.createElement('div');document.querySelector('.feedback').append(slot);book.attach(slot,{id:state.result.attemptId,question:q.question,answer:state.result.answer},state.points.find(p=>p.point===q.point)||q);}}
if(state.step===3){const avg=state.answers.reduce((s,a)=>s+a.score,0)/(state.answers.length||1);$('#workspace').innerHTML=`<div class="panel">${head('04','看见盲点，就是进步的开始',state.mode==='demo'?'演示报告 · 以下分数按本地规则计算，仅供体验，非 AI 语义评估。':'本次自测报告 · 对照资料查漏补缺，AI 评分不等同于专业测评。')}<div class="stats"><div><div class="score">${avg.toFixed(1)}<small> / 10</small></div><div class="meta">本次平均得分</div></div><div><div class="score">${state.answers.length}<small> 题</small></div><div class="meta">完成回忆自测</div></div></div><div class="bars">${state.answers.map((a,i)=>`<div class="bar" style="height:${Math.max(2,a.score/10*110)}px"><span>${a.score}</span><small>第 ${i+1} 题</small></div>`).join('')}</div>${state.answers.map(a=>`<details><summary>${esc(a.question.point)} <span class="meta">${a.score} / 10</span></summary><p>我的回答：${esc(a.answer)}</p><p>参考答案：${esc(a.question.standard_answer)}</p><p>${esc(a.feedback)}</p>${renderAssessments(a.question,a.assessments)}</details>`).join('')}<div class="actions"><button class="secondary" id="download">下载学习报告</button><button id="restart">开始新一轮学习 →</button></div></div>`;$('#restart').onclick=()=>{state={...state,step:0,answers:[],questions:[],points:[],result:null,index:0};render();};$('#download').onclick=()=>{const report={mode:state.mode,created_at:new Date().toISOString(),average:avg,answers:state.answers};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='recall-report.json';a.click();URL.revokeObjectURL(url);};}}
const responses = new Map();
async function api(path,body){
  const cacheKey = JSON.stringify([path,body]);
  if(responses.has(cacheKey)) return structuredClone(responses.get(cacheKey));
  const r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json','x-openai-key':apiKey},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'请求失败，请重试。');if(responses.size >= 40) responses.delete(responses.keys().next().value);
  responses.set(cacheKey,structuredClone(data));
  return data;}
async function run(fn,message){if(busy)return;busy=true;notice(message);document.querySelectorAll('#workspace button').forEach(b=>b.disabled=true);try{await fn();notice('');}catch(e){notice(e.message);}finally{busy=false;document.querySelectorAll('#workspace button').forEach(b=>b.disabled=false);}}
render();
function switchMode(mode) { responses.clear();
  state={...state,step:0,mode,points:[],questions:[],answers:[],result:null,index:0};
  if(mode==='demo') { apiKey=''; state.text=sample; state.name='主动回忆学习笔记.txt'; }
  document.querySelector('#apiKey').value='';
  document.querySelector('#settings').close(); notice(''); render();
}
document.querySelector('#mode').onclick=()=>{document.querySelector('#settingsError').textContent='';document.querySelector('#settings').showModal();};
document.querySelector('#demoMode').onclick=()=>switchMode('demo');
document.querySelector('#liveMode').onclick=()=>{
  const value=document.querySelector('#apiKey').value.trim();
  if(!/^sk-[A-Za-z0-9_-]+$/.test(value)) {document.querySelector('#settingsError').textContent='请填写有效的 OpenAI API Key（sk- 开头）。';return;}
  apiKey=value;switchMode('live');
};
document.querySelector('#settings').addEventListener('close',()=>{document.querySelector('#apiKey').value='';});

function demoPractice(points) {
  const alternatives = [
    '合上笔记后怎样复习，才能发现没记住的内容并帮助长期记忆？',
    '准备分几次自测时，应怎样安排各次复习的时间？',
    '订正一道错题时，你会记录哪些信息来准备下次复习？'
  ];
  return points.map(p=>{
    const i=demoQuestions.findIndex(q=>q.point===p.point);
    const q=structuredClone(demoQuestions[i]);
    if(p.previous.length===1) q.question=alternatives[i];
    return q;
  });
}