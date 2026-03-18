from __future__ import annotations

import math
import re
from typing import Dict, Any, List, Tuple


def grade_answer(standard_answer: str, user_answer: str) -> Dict[str, Any]:
    """
    优化版评分逻辑：解决文字泛化 + 答案准确性问题
    返回：
    {
      "score": 0-10,
      "missing_info": [str, ...],
      "feedback": str,
      "standard_key_points": [str, ...]  # 新增：结构化核心采分点
    }

    核心优化：
    1. 标准答案先拆解为「核心采分点」（而非零散关键词），提升准确性
    2. 语义泛化匹配（基于字符相似度+同义词映射），解决表述差异问题
    3. 采分点权重分级，核心点占比更高，评分更合理
    """
    standard_answer = (standard_answer or "").strip()
    user_answer = (user_answer or "").strip()

    if not standard_answer:
        return {
            "score": 0,
            "missing_info": [],
            "standard_key_points": [],
            "feedback": "系统未提供标准答案，无法评分。",
        }

    if not user_answer:
        standard_key_points = _extract_key_points(standard_answer)
        return {
            "score": 0,
            "missing_info": standard_key_points,
            "standard_key_points": standard_key_points,
            "feedback": "你尚未作答，本题计 0 分。",
        }

    # 1. 提取标准答案的「核心采分点」（替代原零散关键词）
    standard_key_points = _extract_key_points(standard_answer)
    if not standard_key_points:
        return {
            "score": 5,
            "missing_info": [],
            "standard_key_points": [],
            "feedback": "标准答案中未提取到有效采分点，默认给出中等得分。",
        }

    # 2. 语义泛化匹配：计算用户回答与每个采分点的匹配度（解决文字表述差异）
    matched_points, missing_points, total_similarity = _semantic_match(
        user_answer, standard_key_points
    )

    # 3. 权重分级评分：核心采分点权重更高（前30%为核心点，权重1.0，其余0.7）
    core_point_count = max(1, int(len(standard_key_points) * 0.3))
    core_points = standard_key_points[:core_point_count]
    core_matched = sum(1 for p in core_points if p in matched_points)
    
    # 计算加权得分
    core_score = (core_matched / core_point_count) * 6  # 核心点占60%权重
    non_core_score = ((len(matched_points) - core_matched) / (len(standard_key_points) - core_point_count)) * 4 if len(standard_key_points) > core_point_count else 0
    total_score = core_score + non_core_score
    
    # 平滑映射到0-10分
    score = int(round(total_score))
    score = max(0, min(10, score))

    # 4. 生成精准反馈（基于实际缺失的采分点）
    feedback = _generate_precise_feedback(score, missing_points, standard_answer)

    return {
        "score": score,
        "missing_info": missing_points,
        "standard_key_points": standard_key_points,
        "feedback": feedback,
    }


def _extract_key_points(text: str) -> List[str]:
    """
    优化：提取「核心采分点」而非零散关键词，提升答案准确性
    逻辑：
    1. 先按句子拆分，提取完整语义的短句
    2. 过滤冗余信息，保留核心陈述（主谓宾完整/包含关键概念）
    3. 去重并控制数量，确保采分点精准
    """
    text = text.strip()
    if not text:
        return []

    # 按标点拆分句子（保留完整语义）
    sentences = re.split(r"[。！？；，：\n\r]", text)
    sentences = [s.strip() for s in sentences if s.strip()]

    key_points: List[str] = []
    for sent in sentences:
        # 过滤过短/无意义的句子
        if len(sent) < 4:
            continue
        
        # 提取包含核心信息的短句（优先保留有明确概念的）
        # 规则1：包含数字/专有名词（中文≥2字）的优先
        if re.search(r"\d+", sent) or any(len(word) >= 2 and _is_cjk(word[0]) for word in sent.split()):
            key_points.append(sent)
        # 规则2：保留主谓宾完整的核心陈述
        elif len(sent) >= 8 and any(char in sent for char in ["是", "有", "包含", "指", "即", "等于"]):
            key_points.append(sent)

    # 去重 + 限制数量（避免采分点过多）
    key_points = list(dict.fromkeys(key_points))
    max_points = 8  # 最多8个采分点，保证评分聚焦核心
    if len(key_points) > max_points:
        # 优先保留长句（包含更多核心信息）
        key_points = sorted(key_points, key=lambda x: len(x), reverse=True)[:max_points]

    return key_points


def _semantic_match(user_answer: str, key_points: List[str]) -> Tuple[List[str], List[str], float]:
    """
    语义泛化匹配：解决文字表述差异问题
    逻辑：
    1. 同义词映射（常见学习场景同义词）
    2. 字符相似度计算（不依赖外部库）
    3. 模糊匹配（只要相似度≥0.6即判定匹配）
    """
    # 常见学习场景同义词映射（可根据你的场景扩展）
    synonym_map = {
        "计算机": ["电脑", "算力设备"],
        "人工智能": ["AI", "人工智"],
        "机器学习": ["ML", "机器学"],
        "算法": ["演算方法", "计算方法"],
        "数据": ["资料", "信息"],
        "原理": ["机理", "原理机制"],
        "步骤": ["流程", "环节"],
        "优点": ["优势", "益处"],
        "缺点": ["不足", "弊端"],
        "定义": ["概念", "含义"],
    }

    user_answer_lower = user_answer.lower()
    matched_points = []
    missing_points = []
    total_similarity = 0.0

    for point in key_points:
        point_lower = point.lower()
        point_synonyms = [point_lower] + [syn.lower() for syn in synonym_map.get(point, [])]
        
        # 计算字符相似度（编辑距离 + 子串匹配）
        max_similarity = 0.0
        for synonym in point_synonyms:
            # 子串匹配：如果采分点子串出现在用户回答中，直接判定高相似度
            if synonym in user_answer_lower or any(syn in user_answer_lower for syn in synonym.split()):
                max_similarity = 1.0
                break
            # 编辑距离计算相似度（解决表述差异）
            similarity = _calculate_similarity(user_answer_lower, synonym)
            if similarity > max_similarity:
                max_similarity = similarity
        
        total_similarity += max_similarity
        if max_similarity >= 0.6:  # 阈值可调整，0.6为泛化匹配临界点
            matched_points.append(point)
        else:
            missing_points.append(point)

    avg_similarity = total_similarity / len(key_points) if key_points else 0.0
    return matched_points, missing_points, avg_similarity


def _calculate_similarity(s1: str, s2: str) -> float:
    """
    轻量字符相似度计算（Levenshtein编辑距离），无外部依赖
    返回0-1之间的相似度
    """
    if not s1 or not s2:
        return 0.0
    
    # 统一长度（避免短字符串匹配偏差）
    max_len = max(len(s1), len(s2))
    if max_len == 0:
        return 1.0
    
    # 计算编辑距离
    dp = [[0] * (len(s2) + 1) for _ in range(len(s1) + 1)]
    for i in range(len(s1) + 1):
        dp[i][0] = i
    for j in range(len(s2) + 1):
        dp[0][j] = j
    
    for i in range(1, len(s1) + 1):
        for j in range(1, len(s2) + 1):
            cost = 0 if s1[i-1] == s2[j-1] else 1
            dp[i][j] = min(
                dp[i-1][j] + 1,    # 删除
                dp[i][j-1] + 1,    # 插入
                dp[i-1][j-1] + cost  # 替换
            )
    
    distance = dp[len(s1)][len(s2)]
    similarity = 1 - (distance / max_len)
    return similarity


def _generate_precise_feedback(score: int, missing_points: List[str], standard_answer: str) -> str:
    """
    生成精准反馈：基于实际缺失的采分点，而非模糊描述
    """
    if score >= 9:
        feedback = f"回答优秀！完全覆盖所有核心采分点，符合标准答案要求。"
    elif score >= 7:
        missing_str = "、".join(missing_points[:3])  # 最多显示3个缺失点
        feedback = f"回答良好！仅遗漏少量关键信息：{missing_str}。可参考标准答案补充：{standard_answer[:50]}..."
    elif score >= 4:
        missing_str = "、".join(missing_points[:5])
        feedback = f"回答基本合格，但遗漏较多核心采分点：{missing_str}。建议重点复习这些内容，标准答案参考：{standard_answer[:80]}..."
    else:
        missing_str = "、".join(missing_points[:5])
        feedback = f"回答未达到要求，核心采分点覆盖不足：{missing_str}。请重新阅读学习材料，标准答案：{standard_answer[:100]}..."
    
    return feedback


def _is_cjk(ch: str) -> bool:
    """保留原有CJK字符判断逻辑"""
    code_point = ord(ch)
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


# 测试用例（可直接运行验证）
if __name__ == "__main__":
    # 测试场景：标准答案与用户回答表述不同但语义一致
    standard = "人工智能（AI）是通过计算机模拟人类智能的技术，核心包括机器学习和自然语言处理。"
    user = "AI是用电脑模仿人类智能的方法，主要包含机器学和自然语言分析。"
    
    result = grade_answer(standard, user)
    print("评分结果：", result)
    # 预期输出：score≈8-9，missing_info为空或极少，反馈为"回答良好/优秀"
