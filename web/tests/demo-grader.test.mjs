import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeDemo} from '../public/demo-grader.js';
const q={point:'间隔重复',key_points:['分散复习','拉长间隔自测']};
test('unknown or irrelevant answers score zero',()=>{for(const a of ['不知道','我不太清楚','不会','今天吃火锅','间隔重复'])assert.equal(gradeDemo(a,q).score,0,a);});
test('partial and complete answers receive different scores',()=>{assert.equal(gradeDemo('将复习分散在不同时间',q).score,5);assert.equal(gradeDemo('将复习分散在不同时间，逐渐拉长间隔进行自测',q).score,10);});
