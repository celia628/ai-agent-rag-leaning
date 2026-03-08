from __future__ import annotations

import random
from typing import List, Dict, Any


def generate_quiz_questions(
    knowledge_points: List[Dict[str, Any]],
    num_questions: int = 10,
) -> List[Dict[str, Any]]:
    """
    基于知识点生成背诵测验问题。

    每道题目结构：
    {
      "question": "题目文本",
      "standard_answer": "标准答案（知识点 content）",
      "point": "知识点标题",
      "importance": 1-5
    }
    """
    if not knowledge_points:
        return []

    # 先按 importance 降序排序，再随机抽取，保证重要知识点优先被考察
    sorted_points = sorted(
        knowledge_points,
        key=lambda x: int(x.get("importance", 3)),
        reverse=True,
    )

    if len(sorted_points) <= num_questions:
        selected = sorted_points
    else:
        # 从前 2*num_questions 个高重要性知识点中随机抽取
        candidate_pool = sorted_points[: 2 * num_questions]
        selected = random.sample(candidate_pool, k=num_questions)

    questions: List[Dict[str, Any]] = []
    for kp in selected:
        point = kp.get("point", "")
        content = kp.get("content", "")
        importance = int(kp.get("importance", 3))
        question_text = f"请尽可能完整地背诵或复述与该知识点相关的内容：『{point}』"

        questions.append(
            {
                "question": question_text,
                "standard_answer": content,
                "point": point,
                "importance": importance,
            }
        )

    return questions

