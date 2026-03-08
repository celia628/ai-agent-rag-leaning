from __future__ import annotations

from typing import Tuple

import fitz  # PyMuPDF


def parse_file(file_name: str, file_bytes: bytes) -> Tuple[str, str]:
    """
    根据文件扩展名解析上传的文件内容。

    参数
    ----
    file_name: 上传文件名，用于判断扩展名
    file_bytes: 文件二进制内容

    返回
    ----
    (text, topic)
      text: 解析出的纯文本内容
      topic: 该文件对应的主题（默认用文件名去掉扩展名）
    """
    name_lower = file_name.lower()
    if name_lower.endswith(".pdf"):
        text = _parse_pdf(file_bytes)
    elif name_lower.endswith(".txt"):
        text = _parse_txt(file_bytes)
    else:
        raise ValueError("仅支持 .pdf 和 .txt 文件")

    topic = file_name.rsplit(".", 1)[0]
    return text, topic


def _parse_txt(file_bytes: bytes) -> str:
    return file_bytes.decode("utf-8", errors="ignore")


def _parse_pdf(file_bytes: bytes) -> str:
    text_chunks = []
    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        for page in doc:
            text_chunks.append(page.get_text("text"))
    return "\n".join(text_chunks)

