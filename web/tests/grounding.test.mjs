import test from 'node:test';
import assert from 'node:assert/strict';
import { groundedQuestions, verifiedGrade } from '../src/grounding.js';
import { chunkText } from '../src/retrieval.js';
import worker from '../src/worker.js';

const material = '  主动回忆以提取记忆为核心。它可帮助发现遗漏。';
const sources = chunkText(material);
const contexts = [
  {point_id:'P1', point:'主动回忆', sources},
  {point_id:'P2', point:'光合作用', sources:[{id:'S2', content:'叶绿体吸收光能。', start:45}]},
];
const question = {
  point_id:'P1', question:'主动回忆怎么做，有什么用？', standard_answer:'提取记忆，发现遗漏。',
  rubric:[
    {criterion:'提取记忆', source_id:'S1', quote:'提取记忆'},
    {criterion:'发现遗漏', source_id:'S1', quote:'发现遗漏'},
  ],
};

test('the citation resolves to the original location even when the chunk was trimmed', () => {
  const [valid] = groundedQuestions({questions:[question]}, contexts);
  assert.deepEqual(valid.key_points, ['提取记忆', '发现遗漏']);
  for (const point of valid.rubric) assert.equal(material.slice(point.start,point.start+point.quote.length),point.quote);
});

test('a real citation from a different question does not count for this question', () => {
  const crossCitation = {...question, rubric:[question.rubric[0], {criterion:'吸收光能',source_id:'S2',quote:'叶绿体吸收光能'}]};
  assert.deepEqual(groundedQuestions({questions:[crossCitation]},contexts),[]);
});

test('an invented quote rejects the question as a whole', () => {
  const fabricated = {...question, rubric:[question.rubric[0], {...question.rubric[1],quote:'提高考试成绩'}]};
  assert.deepEqual(groundedQuestions({questions:[fabricated]},contexts),[]);
});

test('grading associates evidence by criterion ID and sums coverage in code', () => {
  const result = {assessments:[
    {criterion_id:'K2',coverage:0.5,reason:'仅提到检查',answer_quote:'顺便检查'},
    {criterion_id:'K1',coverage:1,reason:'同义表达',answer_quote:'从脑子里把它想出来'},
  ], score:10};
  const grade = verifiedGrade(result, '先从脑子里把它想出来，再顺便检查。', 2);
  assert.equal(grade.score, 7.5);
  assert.equal(grade.assessments[0].answer_quote,'从脑子里把它想出来');
});

test('grading rejects positive marks with missing or invented answer quotes', () => {
  for (const answer_quote of ['', '发现遗漏']) {
    const assessments = [{criterion_id:'K1',coverage:1,reason:'完整',answer_quote}];
    assert.equal(verifiedGrade({assessments}, '我不记得了。', 1), null);
  }
  const assessments = [{criterion_id:'K1',coverage:0,reason:'回答未提到这个要点',answer_quote:''}];
  assert.equal(verifiedGrade({assessments}, '我不记得了。', 1).score,0);
});

test('quiz and grade API return verified evidence to the frontend', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const { input } = JSON.parse(options.body);
    const request = JSON.parse(input);
    const response = Array.isArray(request) ? {questions:[question]} : {assessments:[
      {criterion_id:request.key_points[0].criterion_id,coverage:1,reason:'已提到',answer_quote:'提取记忆'},
      {criterion_id:request.key_points[1].criterion_id,coverage:0,reason:'未提到',answer_quote:''},
    ]};
    return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(response)}]}]});
  });
  const api = (path, body) => worker.fetch(new Request('https://example.com/api/'+path,{
    method:'POST', headers:{origin:'https://example.com','x-openai-key':'sk-mock'}, body:JSON.stringify(body),
  }),{});

  const quiz = await api('quiz',{text:material,points:[{topic:'学习',point:'主动回忆',content:'提取记忆'}]});
  assert.equal(quiz.status,200);
  const [returnedQuestion] = (await quiz.json()).questions;
  assert.equal(returnedQuestion.rubric[0].quote,'提取记忆');
  const grading = await api('grade',{answer:'主动提取记忆。',key_points:returnedQuestion.key_points});
  assert.equal(grading.status,200);
  const grade = await grading.json();
  assert.equal(grade.score,5);
  assert.equal(grade.assessments[0].answer_quote,'提取记忆');
});
