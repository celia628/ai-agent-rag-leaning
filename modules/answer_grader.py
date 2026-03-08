from __future__ import annotations

import math
import re
from typing import Dict, Any, List


def grade_answer(standard_answer: str, user_answer: str) -> Dict[str, Any]:
    """
    比较用户回答与标准答案，返回：
    {
      "score": 0-10,
      "missing_info": [str, ...],
      "feedback": str
    }

    这里采用简单的关键词召回率作为评分依据，尽量保持可解释性和无外部依赖。
    """
    standard_answer = (standard_answer or "").strip()
    user_answer = (user_answer or "").strip()

    if not standard_answer:
        return {
            "score": 0,
            "missing_info": [],
            "feedback": "系统未提供标准答案，无法评分。",
        }

    if not user_answer:
        return {
            "score": 0,
            "missing_info": _extract_keywords(standard_answer),
            "feedback": "你尚未作答，本题计 0 分。",
        }

    standard_keywords = _extract_keywords(standard_answer)
    user_keywords = set(_extract_keywords(user_answer))

    if not standard_keywords:
        return {
            "score": 5,
            "missing_info": [],
            "feedback": "标准答案中未提取到有效关键词，默认给出中等得分。",
        }

    hit_count = sum(1 for kw in standard_keywords if kw in user_keywords)
    recall = hit_count / len(standard_keywords)

    # 将召回率映射到 0-10 分，并进行平滑
    score = int(round(recall * 10))
    score = max(0, min(10, score))

    missing_info: List[str] = [kw for kw in standard_keywords if kw not in user_keywords]

    if score >= 8:
        feedback = "回答非常好，已经覆盖了大部分关键信息，可以再检查少量遗漏的细节。"
    elif score >= 5:
        feedback = "回答基本覆盖了部分要点，但仍有较多重要信息遗漏，建议针对遗漏关键词进行强化记忆。"
    else:
        feedback = "当前掌握程度较弱，建议重新阅读并重点背诵标准答案中的关键信息。"

    return {
        "score": score,
        "missing_info": missing_info,
        "feedback": feedback,
    }


def _extract_keywords(text: str) -> List[str]:
    """
    简单的关键词抽取：
    - 对英文使用分词（按非字母数字拆分）
    - 对中文等无空格语言，粗略按单字 + 常见词长滑窗提取，再去重
    这里保持实现简单，避免引入额外 NLP 依赖。
    """
    text = text.strip()
    if not text:
        return []

    # 英文/数字词
    tokens = [t.lower() for t in re.split(r"\W+", text) if t.strip()]

    # 粗略提取可能的中文短词：长度 2~4 的连续字符窗口
    chinese_chars = [ch for ch in text if _is_cjk(ch)]
    chinese_tokens: List[str] = []
    max_window = 4
    for size in range(2, max_window + 1):
        for i in range(0, len(chinese_chars) - size + 1):
            chinese_tokens.append("".join(chinese_chars[i : i + size]))

    # 合并并去重，只保留较短的一部分
    all_tokens = list(dict.fromkeys(tokens + chinese_tokens))

    # 为避免噪音，限制关键词数量
    max_keywords = 20
    if len(all_tokens) > max_keywords:
        all_tokens = all_tokens[:max_keywords]

    return all_tokens


def _is_cjk(ch: str) -> bool:
    code_point = ord(ch)
    # 常见 CJK 统一表意文字区间
    return (
        0x4E00 <= code_point <= 0x9FFF
        or 0x3400 <= code_point <= 0x4DBF
        or 0x20000 <= code_point <= 0x2A6DF
        or 0x2A700 <= code_point <= 0x2B73F
        or 0x2B740 <= code_point <= 0x2B81F
        or 0x2B820 <= code_point <= 0x2CEAF
        or 0xF900 <= code_point <= 0xFAFF
        or 0x2F800 <= code_point <= 0x2FA1F
    )

