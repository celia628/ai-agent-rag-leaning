from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from typing import List, Dict, Any


def _data_dir() -> Path:
    return Path(__file__).resolve().parents[1] / "data"


def _log_path() -> Path:
    return _data_dir() / "study_log.json"


def log_study_session(
    topic: str,
    average_score: float,
    session_date: str | None = None,
) -> None:
    """
    记录一次测试的总体结果到 data/study_log.json。

    记录结构：
    {
      "date": "YYYY-MM-DD",
      "topic": "主题",
      "average_score": float
    }
    """
    if session_date is None:
        session_date = date.today().isoformat()

    data_dir = _data_dir()
    data_dir.mkdir(parents=True, exist_ok=True)

    path = _log_path()
    if path.exists():
        with path.open("r", encoding="utf-8") as f:
            try:
                logs = json.load(f)
            except json.JSONDecodeError:
                logs = []
    else:
        logs = []

    if not isinstance(logs, list):
        logs = []

    record = {
        "date": session_date,
        "topic": topic,
        "average_score": float(average_score),
    }
    logs.append(record)

    with path.open("w", encoding="utf-8") as f:
        json.dump(logs, f, ensure_ascii=False, indent=2)


def load_study_log() -> List[Dict[str, Any]]:
    """
    读取历史学习记录，用于侧边栏折线图展示。
    如文件不存在，返回空列表。
    """
    path = _log_path()
    if not path.exists():
        return []

    with path.open("r", encoding="utf-8") as f:
        try:
            logs = json.load(f)
        except json.JSONDecodeError:
            return []

    if isinstance(logs, list):
        return logs
    return []

