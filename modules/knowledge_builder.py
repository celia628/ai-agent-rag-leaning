from __future__ import annotations

import json
import os
from pathlib import Path
from typing import List, Dict, Any

from dotenv import load_dotenv
from mistralai import Mistral


load_dotenv()

_API_KEY = os.getenv("MISTRAL_API_KEY")
if not _API_KEY:
    raise RuntimeError("环境变量 MISTRAL_API_KEY 未设置，请在 .env 中配置后重启应用。")

_client = Mistral(api_key=_API_KEY)


def build_knowledge_points(
    text: str, model: str = "mistral-small-latest"
) -> List[Dict[str, Any]]:
    """
    调用 Mistral，将原始学习文本拆解为原子级知识点列表。

    返回的每个元素须满足：
    {
      "point": "标题",
      "content": "核心内容/标准答案",
      "importance": 1-5 (int)
    }
    """
    prompt = (
        "你是一个教研专家，请将下面的学习文本拆解为独立的、适合背诵的原子级知识点。\n"
        "要求：\n"
        "1. 尽量细化，每个知识点只包含一个清晰的记忆单元；\n"
        "2. 使用简洁而准确的表述；\n"
        "3. 按重要性从 1 到 5 打分，5 为最重要；\n"
        "4. 严格返回 JSON 数组，数组元素形如：\n"
        '{\"point\": \"标题\", \"content\": \"核心内容/标准答案\", \"importance\": 1}\n'
        "5. 不要在 JSON 外额外输出任何文字。\n\n"
        "下面是学习文本：\n"
        "====================\n"
        f"{text}\n"
        "====================\n"
    )

    response = _client.chat.complete(
        model=model,
        messages=[
            {
                "role": "user",
                "content": prompt,
            }
        ],
        temperature=0.2,
    )
    raw_content = response.choices[0].message.content

    # SDK 可能返回 str 或 List[dict]，统一转成字符串再解析 JSON
    if isinstance(raw_content, list):
        raw_content = "".join(part.get("text", "") for part in raw_content)

    return _parse_knowledge_json(raw_content)


def _parse_knowledge_json(raw: str) -> List[Dict[str, Any]]:
    """
    容错解析 LLM 返回的 JSON 数组。
    """
    raw = raw.strip()
    # 尝试直接解析
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        # 尝试从第一个 "[" 到最后一个 "]" 截取
        start = raw.find("[")
        end = raw.rfind("]")
        if start != -1 and end != -1 and start < end:
            snippet = raw[start : end + 1]
            data = json.loads(snippet)
        else:
            raise

    if not isinstance(data, list):
        raise ValueError("知识点解析结果必须是 JSON 数组。")

    normalized: List[Dict[str, Any]] = []
    for item in data:
        if not isinstance(item, dict):
            continue
        point = str(item.get("point", "")).strip()
        content = str(item.get("content", "")).strip()
        try:
            importance = int(item.get("importance", 3))
        except (TypeError, ValueError):
            importance = 3
        importance = max(1, min(5, importance))

        if not point or not content:
            continue

        normalized.append(
            {
                "point": point,
                "content": content,
                "importance": importance,
            }
        )

    if not normalized:
        raise ValueError("未能从模型输出中提取有效的知识点。")

    return normalized


def _data_dir() -> Path:
    return Path(__file__).resolve().parents[1] / "data"


def save_knowledge_base(points: List[Dict[str, Any]]) -> Path:
    """
    将知识点列表保存到 data/knowledge_base.json。
    返回文件路径。
    """
    data_dir = _data_dir()
    data_dir.mkdir(parents=True, exist_ok=True)
    path = data_dir / "knowledge_base.json"
    with path.open("w", encoding="utf-8") as f:
        json.dump(points, f, ensure_ascii=False, indent=2)
    return path


def load_knowledge_base() -> List[Dict[str, Any]]:
    """
    读取 data/knowledge_base.json，如不存在则返回空列表。
    """
    path = _data_dir() / "knowledge_base.json"
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        return data
    return []

