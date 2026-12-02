import test from 'node:test';
import assert from 'node:assert/strict';
import {addPoints,recordCorrect,recordMistake,relatedCards,createDeck} from '../public/deck.js';

test('two distinct full-score questions complete a legacy card; mistakes restart progress',()=>{
  const point={topic:'遗传',point:'DNA',content:'定义'};
  const deck={cards:[],mistakes:[]};
  addPoints(deck,[point]);
  const card=deck.cards[0];
  recordCorrect(deck,point,'什么是DNA？');
  recordCorrect(deck,point,'什么是 DNA?');
  assert.equal(card.mastered,false);
  recordCorrect(deck,point,'说出DNA的中文全称');
  assert.equal(card.mastered,true);
  recordMistake(deck,{id:'err',question:'例题'},[card.id]);
  recordCorrect(deck,point,'什么是DNA？');
  assert.equal(card.mastered,false);
  assert.equal(card.correctQuestions.length,1);
});

test('one comparison mistake belongs to both concept cards across reviews',()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const book=createDeck(storage);
  const points=['DNA','RNA'].map(point=>({topic:'遗传',point,content:point+'定义'}));
  const entry={id:'attempt1',question:'DNA 和 RNA 有何区别？'};
  book.update(d=>{
    addPoints(d,points);
    addPoints(d,points);
    const ids=relatedCards(d.cards,points[0],entry.question);
    recordMistake(d,entry,ids);
    recordMistake(d,entry,ids);
  });
  const saved=createDeck(storage).read();
  assert.equal(saved.cards.length,2);
  assert.equal(saved.mistakes.length,1);
  assert.equal(saved.mistakes[0].cards.length,2);
  assert.deepEqual(createDeck(null).read(),{cards:[],mistakes:[]});
});
