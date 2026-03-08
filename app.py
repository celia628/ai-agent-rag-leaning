from __future__ import annotations

import io
from datetime import date
from typing import List, Dict, Any

import pandas as pd
import streamlit as st
from dotenv import load_dotenv

from modules.file_parser import parse_file
from modules.knowledge_builder import (
    build_knowledge_points,
    save_knowledge_base,
)
from modules.question_generator import generate_quiz_questions
from modules.answer_grader import grade_answer
from modules.study_logger import log_study_session, load_study_log


load_dotenv()


STATE_IDLE = "IDLE"
STATE_EXTRACTING = "EXTRACTING"
STATE_QUIZ = "QUIZ"
STATE_REPORT = "REPORT"


def _init_session_state() -> None:
    if "state" not in st.session_state:
        st.session_state.state = STATE_IDLE
    st.session_state.setdefault("uploaded_file_name", None)
    st.session_state.setdefault("uploaded_file_bytes", None)
    st.session_state.setdefault("extraction_done", False)
    st.session_state.setdefault("knowledge_points", [])
    st.session_state.setdefault("questions", [])
    st.session_state.setdefault("current_question_idx", 0)
    st.session_state.setdefault("scores", [])
    st.session_state.setdefault("missing_points", [])
    st.session_state.setdefault("topic", "")
    st.session_state.setdefault("average_score", 0.0)


def _reset_to_idle() -> None:
    st.session_state.state = STATE_IDLE
    st.session_state.uploaded_file_name = None
    st.session_state.uploaded_file_bytes = None
    st.session_state.extraction_done = False
    st.session_state.knowledge_points = []
    st.session_state.questions = []
    st.session_state.current_question_idx = 0
    st.session_state.scores = []
    st.session_state.missing_points = []
    st.session_state.topic = ""
    st.session_state.average_score = 0.0


def _render_sidebar() -> None:
    st.sidebar.title("学习进度")
    logs = load_study_log()
    if logs:
        df = pd.DataFrame(logs)
        # 以日期为横轴，平均分为纵轴
        chart_data = df[["date", "average_score"]].set_index("date")
        st.sidebar.line_chart(chart_data, height=200)
        st.sidebar.caption("历史测试平均得分（0-10）")
    else:
        st.sidebar.info("暂无历史学习记录，完成一次测试后即可看到趋势图。")


def _render_idle() -> None:
    st.subheader("步骤 1：上传学习资料")
    uploaded_file = st.file_uploader("支持 PDF / TXT 文件", type=["pdf", "txt"])

    if st.button("开始背诵测试"):
        if uploaded_file is None:
            st.warning("请先上传一个 PDF 或 TXT 文件。")
            return

        st.session_state.uploaded_file_name = uploaded_file.name
        st.session_state.uploaded_file_bytes = uploaded_file.getvalue()
        st.session_state.extraction_done = False
        st.session_state.state = STATE_EXTRACTING
        st.rerun()


def _render_extracting() -> None:
    st.subheader("步骤 2：构建知识库")
    file_name = st.session_state.get("uploaded_file_name")
    file_bytes = st.session_state.get("uploaded_file_bytes")

    if not file_name or not file_bytes:
        st.warning("未找到待处理的文件，请返回上传页面。")
        if st.button("返回上传"):
            _reset_to_idle()
            st.rerun()
        return

    progress = st.progress(0, text="正在解析文件内容...")

    if not st.session_state.get("extraction_done", False):
        # 解析原始文本
        text, topic = parse_file(file_name, file_bytes)
        progress.progress(30, text="正在调用 AI 拆解知识点...")

        # 调用 Mistral 构建知识点
        knowledge_points = build_knowledge_points(text)
        progress.progress(70, text="正在保存知识库...")
        save_knowledge_base(knowledge_points)

        st.session_state.knowledge_points = knowledge_points
        st.session_state.topic = topic

        # 基于知识点生成测验题目（RAG：从知识库中检索并出题）
        questions = generate_quiz_questions(knowledge_points, num_questions=10)
        st.session_state.questions = questions
        st.session_state.current_question_idx = 0
        st.session_state.scores = []
        st.session_state.missing_points = []
        st.session_state.extraction_done = True

        progress.progress(100, text="知识库构建完成，准备开始测试。")
        st.session_state.state = STATE_QUIZ
        st.rerun()
    else:
        progress.progress(100, text="知识库已构建完成。")
        if st.button("开始测试"):
            st.session_state.state = STATE_QUIZ
            st.rerun()


def _render_quiz() -> None:
    questions: List[Dict[str, Any]] = st.session_state.get("questions", [])
    idx: int = st.session_state.get("current_question_idx", 0)

    if not questions:
        st.warning("当前没有可用题目，请返回重新上传资料。")
        if st.button("返回上传"):
            _reset_to_idle()
            st.rerun()
        return

    if idx >= len(questions):
        # 防御性处理：直接进入报告
        _finish_and_to_report()
        st.rerun()
        return

    question = questions[idx]
    total = len(questions)

    st.subheader(f"步骤 3：背诵测验（第 {idx + 1} / {total} 题）")
    st.markdown(f"**题目：** {question['question']}")
   
    # 手动结束测试按钮
    if st.button("结束测试，生成学习报告"):
        _finish_and_to_report()
        st.rerun()

    answer_key = f"user_answer_{idx}"
    user_answer = st.text_area("请输入你的回答：", key=answer_key, height=180)

    if st.button("提交本题答案"):
        if not user_answer.strip():
            st.warning("请先输入你的回答。")
            return

        result = grade_answer(
            standard_answer=question["standard_answer"],
            user_answer=user_answer,
        )

        # 记录当前题的得分
        scores: List[int] = st.session_state.get("scores", [])
        scores.append(result["score"])
        st.session_state.scores = scores

        # 记录遗漏信息，用于报告中展示
        missing_points: List[Dict[str, Any]] = st.session_state.get(
            "missing_points", []
        )
       # 记录详细信息，用于报告中对比展示
        missing_points: List[Dict[str, Any]] = st.session_state.get(
            "missing_points", []
        )
        missing_points.append(
            {
                "point": question["point"],
                "standard_answer": question["standard_answer"],
                "user_answer": user_answer,  # 新增：保存你的回答
                "score": result["score"],    # 新增：保存本题得分
            }
        )
        st.session_state.missing_points = missing_points

        # 展示本题反馈
        st.success(f"本题得分：{result['score']} / 10")
        if result["missing_info"]:
            st.markdown("**未完全覆盖的要点（供你回看）：**")
            for item in result["missing_info"]:
                st.write(f"- {item}")
        st.info(result["feedback"])

        # 气球特效
        st.balloons()

        # 进入下一题或生成报告
        if idx + 1 >= total:
            _finish_and_to_report()
        else:
            st.session_state.current_question_idx = idx + 1

        st.rerun()


def _finish_and_to_report() -> None:
    scores: List[int] = st.session_state.get("scores", [])
    if scores:
        avg_score = sum(scores) / len(scores)
    else:
        avg_score = 0.0

    st.session_state.average_score = avg_score

    topic = st.session_state.get("topic") or "未命名主题"
    log_study_session(topic=topic, average_score=avg_score, session_date=date.today().isoformat())

    st.session_state.state = STATE_REPORT


def _render_report() -> None:
    st.subheader("步骤 4：学习报告与复盘")

    avg_score: float = st.session_state.get("average_score", 0.0)
    scores: List[int] = st.session_state.get("scores", [])
    topic: str = st.session_state.get("topic", "未命名主题")

    col1, col2 = st.columns(2)
    with col1:
        st.metric("本次平均得分", f"{avg_score:.1f} / 10")
    with col2:
        st.metric("答题数量", f"{len(scores)} 题")

    if scores:
        st.markdown("**本次测验各题得分分布：**")
        df_scores = pd.DataFrame(
            {"题号": list(range(1, len(scores) + 1)), "得分": scores}
        ).set_index("题号")
        st.bar_chart(df_scores, height=220)

    missing_points: List[Dict[str, Any]] = st.session_state.get("missing_points", [])
    # 聚合遗漏知识点（按知识点标题汇总）
    aggregated: Dict[str, Dict[str, Any]] = {}
    for item in missing_points:
        point = item.get("point")
        if not point:
            continue
        entry = aggregated.setdefault(
            point,
            {
                "point": point,
                "standard_answer": item.get("standard_answer", ""),
                "missing_info": [],
            },
        )
        for kw in item.get("missing_info", []):
            if kw not in entry["missing_info"]:
                entry["missing_info"].append(kw)

    if missing_points:
        st.markdown("**建议重点复习的知识点：**")
        for item in missing_points:
            score_val = item.get("score", 0)
            # 在标题栏显示得分
            with st.expander(f"📌 {item['point']} (得分: {score_val} / 10)"):
                col_a, col_b = st.columns(2)
                with col_a:
                    st.markdown("**📝 我的答案：**")
                    # 如果用户没写，显示占位符
                    my_ans = item.get("user_answer", "").strip()
                    st.info(my_ans if my_ans else "（未填写）")
                
                with col_b:
                    st.markdown("**✅ 标准答案：**")
                    st.success(item.get("standard_answer", ""))
                
                st.caption("💡 提示：对比左右两侧内容，查漏补缺。")
    else:
        st.info("本次测验未检测到明显遗漏知识点，继续保持！")

    if st.button("重新开始新一轮测试"):
        _reset_to_idle()
        st.rerun()


def main() -> None:
    st.set_page_config(
        page_title="AI 背诵学习评估助手",
        layout="wide",
    )

    st.title("📚 AI Learning Evaluation Agent (RAG)")
    st.caption("上传学习资料 → AI 构建知识库 → 自动出题背诵测验 → 生成学习报告与进度追踪")

    _init_session_state()
    _render_sidebar()

    state = st.session_state.state

    if state == STATE_IDLE:
        _render_idle()
    elif state == STATE_EXTRACTING:
        _render_extracting()
    elif state == STATE_QUIZ:
        _render_quiz()
    elif state == STATE_REPORT:
        _render_report()
    else:
        st.error(f"未知状态：{state}，已重置为初始状态。")
        _reset_to_idle()


if __name__ == "__main__":
    main()

