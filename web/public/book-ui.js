import {addPoints, createDeck, recordCorrect, recordMistake, relatedCards} from './deck.js';

export function mountBook(root, esc, notice) {
  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const deck = createDeck(local ? window.localStorage : null);
  let view = 'all';
  function save(change) {
    try { deck.update(change); draw(); return true; }
    catch (error) { notice('保存失败：' + error.message); return false; }
  }
  function choices(cards, selected = []) {
    return cards.map(c => `<label><input type="checkbox" name="card" value="${esc(c.id)}" ${selected.includes(c.id)?'checked':''}> ${esc(c.title)} · ${esc(c.topic)}</label>`).join('');
  }
  function mistakeForm(container, entry, selected) {
    const form = document.createElement('form');
    const cards = deck.read().cards;
    if (!cards.length) return;
    form.innerHTML = `${entry?'':'<label>错题或题干<textarea name="question" required></textarea></label>'}
      <fieldset><legend>关联已有知识卡（可多选）</legend>${choices(cards,selected)}</fieldset>
      <label>我错在哪里<input name="reason" placeholder="可补充自己的错因"></label><button>记录到卡背</button>`;
    form.onsubmit = event => {
      event.preventDefault();
      const data = new FormData(form);
      const item = entry || {id:crypto.randomUUID(), question:String(data.get('question')).trim()};
      if (!item.question) return;
      if (save(d => recordMistake(d,{...item,reason:String(data.get('reason')).trim()},data.getAll('card')))) {
        container.textContent = '已记录到所选卡片。';
      }
    };
    container.append(form);
  }
  function draw() {
    const {cards,mistakes} = deck.read();
    const weak = cards.filter(c=>!c.mastered);
    const shown = view === 'weak' ? weak : view === 'done' ? cards.filter(c=>c.mastered) : cards;
    root.innerHTML = `<div class="panel"><h2>我的知识卡册</h2><p>${local?'卡册保存在本机当前浏览器':'卡册仅保留在本页，刷新后清空'} · 翻卡与记错题无需 AI</p>
      <div class="actions">${[['all','全部',cards.length],['weak','待巩固',weak.length],['done','已完成',cards.length-weak.length]].map(([id,label,count])=>`<button class="secondary" data-view="${id}" aria-pressed="${view===id}">${label} ${count}</button>`).join('')}</div>
      ${shown.map(c=>{
        const errors = mistakes.filter(m=>m.cards.includes(c.id));
        return `<details><summary>${esc(c.title)} · ${esc(c.topic)} · ${c.mastered?'已掌握':'待巩固'} · ${errors.length} 次错题</summary>
          <p>${esc(c.content)}</p>${errors.map(m=>`<blockquote>${esc(m.question)}<br>${m.answer?'我的回答：'+esc(m.answer):''} ${esc(m.reason||'')}</blockquote>`).join('')}
          <button class="secondary" data-toggle="${esc(c.id)}">${c.mastered?'重新巩固':'我已掌握'}</button></details>`;
      }).join('')}
      <details><summary>手动添加知识点</summary><form id="newPoint"><label>学科或章节<input name="topic" required></label><label>概念名称<input name="title" required></label><label>卡背内容<textarea name="content" required></textarea></label><button>收进卡册</button></form></details>
      ${cards.length?'<details><summary>直接记一道错题</summary><div id="externalMistake"></div></details>':'<p>先添加知识点，或从下方学习资料提取。</p>'}</div>`;
    root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view; draw();});
    root.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>save(d=>{
      const c=d.cards.find(c=>c.id===b.dataset.toggle); c.mastered=!c.mastered;
      if (!c.mastered) c.correctQuestions=[];
    }));
    root.querySelector('#newPoint').onsubmit=e=>{
      e.preventDefault();
      const data=new FormData(e.target);
      save(d=>addPoints(d,[{topic:data.get('topic'),point:data.get('title'),content:data.get('content')}]));
    };
    const external=root.querySelector('#externalMistake');
    if(external) mistakeForm(external,null,[]);
  }
  draw();
  return {
    correct(point,question){return save(d=>recordCorrect(d,point,question));},
    practice(points){
      const {cards}=deck.read();
      return points.map(p=>{
        const c=cards.find(c=>c.topic===p.topic && c.title===p.point);
        return {...p,mastered:!!c?.mastered,previous:c?.correctQuestions?.slice(-2)||[]};
      }).sort((a,b)=>Number(a.mastered)-Number(b.mastered));
    },
    collect(points){return save(d=>addPoints(d,points));},
    attach(container,entry,point){
      const {cards,mistakes}=deck.read();
      const previous=mistakes.find(m=>m.id===entry.id);
      const ids=previous?.cards || relatedCards(cards,point,entry.question);
      if (!previous && ids.length && !save(d=>recordMistake(d,entry,ids))) return;
      const edit=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent=ids.length?'错题已关联：'+cards.filter(c=>ids.includes(c.id)).map(c=>c.title).join('、')+'（调整）':'选择关联知识卡';
      edit.append(summary);
      container.append(edit);
      mistakeForm(edit,entry,ids);
    }
  };
}
