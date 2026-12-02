// Keep model judgments separate from verifiable spans and programmatic scoring.
export function groundedQuestions(result, contexts) {
  if (!Array.isArray(result?.questions)) return [];

  const byId = new Map(contexts.map(context => [context.point_id, context]));
  const accepted = new Set();
  const questions = [];
  for (const item of result.questions) {
    const context = byId.get(item?.point_id);
    if (!context || accepted.has(context.point_id) || !nonempty(item.question) ||
        !nonempty(item.standard_answer) || !Array.isArray(item.rubric) ||
        item.rubric.length < 2 || item.rubric.length > 4) continue;

    const sources = new Map(context.sources.map(source => [source.id, source]));
    const rubric = [];
    for (const point of item.rubric) {
      const source = sources.get(point?.source_id);
      if (!source || !nonempty(point.criterion) || !nonempty(point.quote)) break;
      const quote = point.quote.trim();
      const offset = source.content.indexOf(quote);
      if (offset < 0) break;
      rubric.push({criterion:point.criterion.trim(), source_id:source.id, quote, start:source.start + offset});
    }
    // A missing criterion would change the grading denominator. Skip the whole question.
    if (rubric.length !== item.rubric.length || new Set(rubric.map(point => point.criterion)).size !== rubric.length) continue;
    accepted.add(context.point_id);
    questions.push({
      point:context.point,
      question:item.question.trim(),
      standard_answer:item.standard_answer.trim(),
      key_points:rubric.map(point => point.criterion),
      source_ids:[...new Set(rubric.map(point => point.source_id))],
      rubric,
    });
  }
  return questions;
}

export function verifiedGrade(result, answer, count) {
  if (!Array.isArray(result?.assessments) || result.assessments.length !== count) return null;

  const byId = new Map(result.assessments.map(point => [point?.criterion_id, point]));
  const assessments = [];
  for (let i = 0; i < count; i++) {
    const point = byId.get(`K${i+1}`);
    if (![0, 0.5, 1].includes(point?.coverage) || !nonempty(point.reason)) return null;
    const quote = typeof point.answer_quote === 'string' ? point.answer_quote.trim() : '';
    if ((point.coverage > 0 && !quote) || (quote && !answer.includes(quote))) return null;
    assessments.push({coverage:point.coverage, reason:point.reason.trim(), answer_quote:quote});
  }
  const score = Math.round(assessments.reduce((sum, point) => sum + point.coverage, 0) / count * 100) / 10;
  return {assessments, score, feedback:typeof result.feedback === 'string' ? result.feedback : ''};
}

function nonempty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
