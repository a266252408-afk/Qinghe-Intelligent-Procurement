# 数据清理说明 — 从零开始测试

> **适用场景**：清空项目中所有用户产生的业务数据（账号、团队、项目、采购单、报价、
> 长期记忆库、行业知识库、对话记录、上传文件、向量库），回到"全新安装"状态重新测试。
>
> **清理原则**：只删**数据文件**，不删任何代码、配置、前端构建产物。
> 所有被删除的目录/文件在服务重启或首次使用时都会由程序自动重建，不会破坏功能。

---

## 一、必须清理的三处核心数据（服务运行产生的全部数据都在这里）

后端服务的工作目录是 `backend/`，以下路径均相对于**项目根目录**。

| # | 路径 | 内容 | 清理后果 |
|---|------|------|----------|
| 1 | `backend/data/app.db` | SQLite 主数据库（25 张表）：用户/团队/项目/采购单/审批/报价/`material_history_records` 长期记忆/`industry_knowledge` 行业库索引/对话/消息/LLM日志/审计日志 | 全部业务记录清零，重启服务后自动重建全部空表 |
| 1 | `backend/data/app.db-shm`、`app.db-wal` | SQLite 的 WAL 伴随文件（必须与主库同时删除） | 同上 |
| 2 | `backend/data/uploads/` | 上传文件，按 `{团队ID}/{类型}/` 分目录：`quote/` 报价单、`list/` 清单、`knowledge/` 知识库文档、`inquiry/` 询价单 Excel | 清空后下次上传时目录自动重建 |
| 3 | `backend/chroma/` | Chroma 向量库，含两个集合：`industry_knowledge`（行业知识库向量）、`purchase_history`（长期采购记忆向量） | 清空后首次向量化时自动重建 |

> ⚠️ 向量库（第 3 项）与数据库里的索引表（第 1 项）是**配套**的：
> 长期记忆库和行业库在数据库里存元数据、在 Chroma 里存向量。三处必须**一起清**，
> 否则会出现"数据库没记录但向量还在"（检索出幽灵数据）或反之的不一致。

### 操作步骤

**第 1 步：停止后端服务**（必须先停，SQLite 运行中删库会导致文件锁/半删状态）

```powershell
# PowerShell：找到并结束 uvicorn 进程（占用 8000 端口）
netstat -ano | findstr ":8000"
# 记下最后一列 PID，然后：
taskkill /PID <PID> /F
```

**第 2 步：删除数据文件**

```powershell
# PowerShell（在项目根目录执行）
Remove-Item -Recurse -Force ".\backend\data\app.db", ".\backend\data\app.db-shm", ".\backend\data\app.db-wal" -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force ".\backend\data\uploads"
Remove-Item -Recurse -Force ".\backend\chroma"
```

**第 3 步：重启后端服务**

```powershell
cd .\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

开发环境启动时会自动执行 `init_db()`（`backend/app/db/session.py`），
按 ORM 模型重建全部 25 张空表；生产环境需先执行 `alembic upgrade head`。

**第 4 步：验证清理成功**

```powershell
# 健康检查应返回 {"code":0,"msg":"ok","data":{"status":"ok"}}
curl http://127.0.0.1:8000/api/health
```

然后在前端注册第一个账号（自动成为团队管理员），确认：
- 项目列表、采购单列表、报价管理、下单管理、收货管理均为空；
- 对话页为全新会话；
- 长期记忆（历史价格）查询无旧数据（旧数据若清干净，对话里不应再报出旧成交价）；
- 知识库文档列表为空，检索不到旧行业知识。

---

## 二、可选清理的历史残留（不影响功能，想彻底干净可删）

| 路径 | 说明 |
|------|------|
| `backend/data/loadtest.db`（含 `-shm`/`-wal`） | 压测专用独立数据库，与正式库无关 |
| `chroma-server-test/` | 压测时用过的独立 Chroma 服务数据 |
| `data/`（项目根目录下的） | 已于 2026-12-09 清理；若从根目录启动后端会重新生成，建议始终在 `backend/` 下启动 |
| `chroma/`（项目根目录下的） | 已于 2026-12-09 清理；当前生效的是 `backend/chroma/` |
| `backend-service*.log`、`backend-diagnostic*.log`、`backend/server.*.log`、`frontend-service*.log` | 历史运行日志，可按需清理 |

---

## 三、禁止删除（删了会破坏功能）

| 路径 | 原因 |
|------|------|
| `backend/.env`（及 `.env.example`） | 环境配置（数据库路径、LLM Key 模板等） |
| `backend/alembic/`、`backend/alembic.ini` | 数据库迁移脚本 |
| `backend/app/`、`frontend/src/` 等所有代码 | 不解释 |
| `docs/`、`evaluation/`、`loadtest/` | 文档、评测数据集与脚本（评测要用） |
| `backend/requirements.txt`、`frontend/package.json` | 依赖清单 |

> 说明：清理后 `alembic_version` 表不会由 `create_all` 重建——这是正常现象，
> 开发环境建表走的是启动时的 `init_db()`，不依赖 alembic。将来如需用
> `alembic upgrade head` 做迁移，对空库执行即可正常工作。

---

## 四、常见坑

1. **服务没停就删 `app.db`** → WAL 模式下进程仍持有句柄，删了会立刻重建出旧数据的影子，
   或造成半写状态。务必先 `taskkill` 再删。
2. **只删 `app.db` 不删 `-wal`/`-shm`** → 残留 WAL 会把未清理的事务回放进新库。
3. **只删数据库不删 `chroma/`** → 向量残留，行业知识/长期记忆检索仍会命中旧内容。
4. **只删数据库不删 `uploads/`** → 文件残留本身无害，但知识库重新上传同名文件时
   旧文件混在一起，不便核对；且磁盘上留着测试数据。
5. **清理后第一个注册的账号是管理员**：注册 → 创建团队即拿到 owner 角色，
   可直接测试"只有管理员能删除采购单/下单记录"等权限逻辑。
