# SDD — 知识库检索 Agent（knowledge_agent）

> **依据**：system-design.md §2.2.5，PRD §FR-6，PRD §FR-8（斜杠命令）
> **代码位置**：`backend/app/agents/knowledge.py`
> **模型档位**：中量档（理解检索结果并组织语言）

---

## 1. 功能描述

处理行业知识库检索：
- **查询**（知识库检索页面与对话 `/知识`）：RAG 检索行业认知库，生成严格依据行业文档的回答。

长期材料记忆仅从供应商报价单确认流程写入，不再提供自然语言“记录”入口。

---

## 2. 接口签名

```python
from app.schemas.knowledge_agent import KnowledgeQueryInput, KnowledgeQueryResult

class KnowledgeAgent:

    @staticmethod
    async def query(
        data: KnowledgeQueryInput,
        team_id: int,
        db: AsyncSession,
    ) -> KnowledgeQueryResult:
        """行业知识库 RAG 检索 + 回答。
        1. 只调用 KnowledgeBaseManager.search_industry()
        2. 按检索结果拼接上下文
        3. 调用中量档 LLM 生成回答
        4. 记录 LLMCallLogger.log()
        """
```

### Pydantic 模型（`backend/app/schemas/knowledge_agent.py`）

```python
class KnowledgeQueryInput(BaseModel):
    question: str              # 用户问题
    session_id: str = ""

class KnowledgeQueryResult(BaseModel):
    answer: str                # 自然语言回答
    sources: list[str]         # 引用来源类型
    results: list[SearchResult]  # 检索依据（供结果抽屉展示）
    trend_chart_option: dict | None  # ECharts 折线图，无趋势查询时为 None
```

---

## 3. 外部依赖

| 依赖 | 用途 |
|:---- |:---- |
| `LLMFactory.get_medium()` | 生成回答 |
| `LLMCallLogger.log()` | 成本记录 |
| `KnowledgeBaseManager.search_industry()` | 行业库检索 |

### Prompt 精简规范（query，约 100 token）

```
你是园林采购助手。根据知识库内容回答问题。
知识库：{{retrieved_content}}
要求：引用知识库内容，若不确定说"根据现有记录…"，不杜撰数字。
```

---

## 4. 异常处理

| 异常 | 触发条件 | 处理策略 |
|:---- |:-------- |:-------- |
| `LLMUnavailableError` | 中量档 LLM 不可用 | 只返回“模型整理失败，请核对下方检索依据”，同时保留原始检索依据；不生成泛化回答 |
| `SessionNotFoundError` | 提取时会话不存在 | HTTP 404 |
| 信息不足 | 会话中无足够业务信息可提取 | 返回 `needs_clarification=True` + 反问文本，不报错 |
