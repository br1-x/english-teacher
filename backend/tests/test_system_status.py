"""Admin /status bot: host metrics from /proc, Uzbek formatting and the admin-only rule."""
import asyncio

from services import system_status as status

GB = status.GB
HOST = {"disk": {"total": 40 * GB, "used": 30 * GB, "free": 10 * GB, "percent": 75.0},
        "ram": {"total": 2 * GB, "used": 1 * GB, "percent": 50.0},
        "cpu": {"percent": 12.5, "load": [0.2, 0.1, 0.05], "cores": 2}, "uptime": 90061}
INNER = {"version": "1.0.0", "db": {"ok": True, "ms": 3},
         "ai": [{"provider": "Groq", "model": "qwen", "role": "asosiy", "ok": True, "ms": 420, "model_ok": True},
                {"provider": "Mistral", "model": "large", "role": "zaxira", "ok": False, "error": "HTTPStatusError"}]}


def test_host_metrics_reads_proc(tmp_path):
    (tmp_path / "meminfo").write_text("MemTotal:       2000000 kB\nMemFree:  100000 kB\nMemAvailable:   500000 kB\n")
    (tmp_path / "loadavg").write_text("0.50 0.40 0.30 1/100 1234\n")
    (tmp_path / "uptime").write_text("3600.5 100.0\n")
    samples = iter(["cpu  100 0 100 800 0 0 0 0\n", "cpu  150 0 150 900 0 0 0 0\n"])
    stat = tmp_path / "stat"
    stat.write_text(next(samples))
    metrics = status.host_metrics(root=str(tmp_path), proc=str(tmp_path), sleep=lambda _: stat.write_text(next(samples)))
    assert metrics["ram"]["total"] == 2000000 * 1024 and metrics["ram"]["percent"] == 75.0
    assert metrics["cpu"]["percent"] == 50.0 and metrics["cpu"]["load"] == [0.5, 0.4, 0.3]
    assert metrics["uptime"] == 3600.5 and metrics["disk"]["total"] > 0


def test_format_reports_every_part_in_uzbek():
    text = status.format_status(HOST, {"ok": True, "ms": 12}, {"ok": True, "ms": 80}, INNER, "1.9.5")
    assert text.startswith("🖥 <b>SelfENG server holati</b>")
    assert "Disk: 10.0 GB boʼsh / 40.0 GB (75.0% band)" in text
    assert "RAM: 1.0 GB / 2.0 GB (50.0%)" in text and "CPU: 12.5%" in text and "1 kun 1 soat" in text
    assert "✅ Backend: ishlayapti · 12 ms" in text and "✅ Baza: ulanadi" in text and "✅ Frontend" in text
    assert "✅ AI (asosiy): Groq qwen — ishlayapti · 420 ms" in text
    assert "❌ AI (zaxira): Mistral large — ishlamayapti (HTTPStatusError)" in text
    assert "backend v1.0.0 · ilova 1.9.5" in text


def test_format_flags_failures_and_escapes_html():
    full_disk = {**HOST, "disk": {**HOST["disk"], "percent": 95.0}}
    text = status.format_status(full_disk, {"ok": False, "error": "<URLError>"}, {"ok": False, "error": "x"}, None)
    assert "⚠️ Disk" in text and "❌ Backend: &lt;URLError&gt;" in text and "❌ Frontend: x" in text
    assert "⚠️ AI: konteyner ichidagi tekshiruv ishlamadi" in text


def test_only_admins_get_status():
    admins = status.admin_ids("111", "222, 333 bad")
    assert admins == {111, 222, 333}
    calls = []
    collect = lambda: calls.append(1) or "STATUS"  # noqa: E731
    stranger = {"text": "/status", "chat": {"id": 999}, "from": {"id": 999}}
    assert status.handle_message(stranger, admins, collect).startswith("⛔") and not calls
    admin = {"text": "/status@SelfENGBot", "chat": {"id": 555}, "from": {"id": 222}}
    assert status.handle_message(admin, admins, collect) == "STATUS" and calls == [1]
    assert status.handle_message({"text": "salom", "chat": {"id": 111}}, admins, collect) is None
    assert status.handle_message({"chat": {"id": 111}}, admins, collect) is None
    assert status.handle_message(stranger, set(), collect).startswith("⛔"), "no admins configured = nobody"


def test_inner_checks_report_db_and_each_provider(monkeypatch):
    from services import ollama_client

    async def health(self):
        if self.provider == "mistral":
            raise TimeoutError
        return {"reachable": True, "model_available": True}

    monkeypatch.setattr(ollama_client.OllamaClient, "health", health)
    monkeypatch.setattr(ollama_client.ollama, "fallback", lambda: ollama_client.OllamaClient(provider="mistral"))
    result = asyncio.run(status.inner_checks(timeout=2))
    assert result["db"]["ok"] and result["version"]
    assert [row["role"] for row in result["ai"]] == ["asosiy", "zaxira"]
    assert result["ai"][0]["ok"] and not result["ai"][1]["ok"] and result["ai"][1]["error"] == "TimeoutError"
