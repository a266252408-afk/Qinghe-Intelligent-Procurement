"""本地存储测试：文件大小上限提示应读取配置"""
import io

import pytest
from starlette.datastructures import UploadFile

from app.core.config import settings
from app.core.exceptions import FileTooLargeError
from app.storage.local_storage import LocalStorage

pytestmark = pytest.mark.asyncio


async def test_file_too_large_message_uses_configured_limit(tmp_path, monkeypatch):
    """超过上限时提示中的大小应与 MAX_FILE_SIZE_MB 一致。"""
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "MAX_FILE_SIZE_MB", 1)
    storage = LocalStorage()
    upload = UploadFile(
        filename="large.txt",
        file=io.BytesIO(b"x" * (1024 * 1024 + 1)),
    )
    with pytest.raises(FileTooLargeError) as exc:
        await storage.save(upload, team_id=1, file_type="list")
    assert "1MB" in exc.value.message
