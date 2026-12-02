// Narrow, transparent rubrics for the bundled demo only; not semantic AI grading.
const rubrics = {
  '主动回忆': [
    [['不看','不翻','脱离','闭卷'],['回忆','提取','回想','复述']],
    [['发现','暴露','找出','识别'],['盲点','漏洞','不会','遗漏','不足']],
    [['巩固','加强','强化','加深','提升','增强'],['记忆','记住','记得']],
  ],
  '间隔重复': [
    [['分散','分开','间隔','不同时间','隔一段'],['复习','学习','重复','自测']],
    [['拉长','逐渐','递增','越来越长'],['自测','测试','回忆','测验']],
  ],
  '错题复盘': [
    [['错误原因','出错原因','错在哪里','为什么错','为什么做错']],
    [['遗漏','漏掉','缺失','没掌握','盲点']],
    [['复习计划','复习安排','下次复习','下一次复习']],
  ],
};
export function gradeDemo(answer, question) {
  const text=String(answer).replace(/[\s，。！？、,.!?]/g,'');
  const noAnswer=/^(我)?(不太|完全|真的|实在)?(不知道|不清楚|不会|不懂|忘了|忘记了|没学过|不知道怎么回答|不记得了|不了解|不确定)$/i.test(text) || /^(idontknow|dontknow|不知道啊|不知道呀|不会啊)$/i.test(text);
  const rubric=rubrics[question.point] || [];
  const assessments=question.key_points.map((point,i)=>{
    const groups=rubric[i] || [];
    const matched=!noAnswer && text!==question.point && groups.length>0 && groups.every(group=>group.some(word=>text.includes(word)));
    return {coverage:matched?1:0,reason:matched?'命中本地示例规则；不代表已验证语义正确':'未检测到该要点的有效表达'};
  });
  const score=assessments.length?Math.round(assessments.reduce((s,a)=>s+a.coverage,0)/assessments.length*100)/10:0;
  return {score,assessments,feedback:score===0?'本次未命中采分点，计 0 分。可以先查看参考答案，再尝试用自己的话复述。':`本地规则检测到 ${assessments.filter(a=>a.coverage).length} / ${assessments.length} 个要点。规则可能漏判同义表达，也不可靠识别否定与矛盾；语义评估请使用实时 AI。`};
}
