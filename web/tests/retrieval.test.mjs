import test from 'node:test';
import assert from 'node:assert/strict';
import {chunkText,retrieve} from '../src/retrieval.js';
import worker from '../src/worker.js';
test('overlapping chunks preserve the end of a document',()=>{const s='a'.repeat(2200)+'结尾';const chunks=chunkText(s);assert.ok(chunks.at(-1).content.endsWith('结尾'));assert.equal(chunks[1].start,850);});
test('Chinese topic retrieves the right source and rejects unrelated queries',()=>{const chunks=[{id:'S1',content:'主动回忆帮助巩固长期记忆，发现知识盲点。'},{id:'S2',content:'光合作用将光能转化为化学能。'}];assert.equal(retrieve('主动回忆与长期记忆',chunks)[0].id,'S1');assert.deepEqual(retrieve('汽车轮胎',chunks),[]);});
test('visitor credentials required even if an owner secret exists',async()=>{const req=()=>new Request('https://example.com/api/knowledge',{method:'POST',headers:{origin:'https://example.com'},body:'{}'});assert.equal((await worker.fetch(req(),{})).status,401);assert.equal((await worker.fetch(req(),{OPENAI_API_KEY:'owner-secret'})).status,401);});
test('visitor key permits validation without storing credentials',async()=>{const env={OPENAI_API_KEY:'owner-secret'};const req=new Request('https://example.com/api/knowledge',{method:'POST',headers:{origin:'https://example.com','x-openai-key':'sk-visitor'},body:'{}'});assert.equal((await worker.fetch(req,env)).status,400);assert.equal(env.OPENAI_API_KEY,'owner-secret');});
test('cross-origin requests are rejected',async()=>{const req=new Request('https://example.com/api/grade',{method:'POST',headers:{origin:'https://other.com'},body:'{}'});assert.equal((await worker.fetch(req,{OPENAI_API_KEY:'test',APP_ACCESS_CODE:'test'})).status,403);});
