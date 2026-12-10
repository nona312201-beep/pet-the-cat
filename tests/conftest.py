import html
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import pytest
from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
NAMES = {
    "orange": "橘貓", "tabby": "虎斑", "black": "黑貓", "tux": "賓士", "calico": "三花",
    "puma": "美洲獅", "tiger": "老虎", "serval": "藪貓", "leopard": "花豹",
}
STAGES = {
    "idle": "靜止", "pet": "摸背", "look": "轉頭",
    "angry": "生氣", "bite": "咬", "belly": "翻肚",
}
EXTRAS = {
    "desktop-small": "桌面最小體型", "desktop-large": "桌面最大體型",
    "mobile-small": "手機最小體型", "mobile-large": "手機最大體型",
}
REPORT_KEY = pytest.StashKey()
# 十關都過關的故事存檔：自由撫摸已解鎖、開場已看過。
CLEARED = json.dumps({"stars": {lv: 1 for lv in ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")},
                      "chapters": {"1": 1, "2": 1, "3": 1}, "ended": True, "intro": True})


class Report:
    def __init__(self, directory):
        self.directory = directory
        self.images = defaultdict(dict)
        self.metrics = defaultdict(dict)
        self.errors = []
        self.results = {}
        self.browser = ""

    def capture(self, page, animal, stage):
        target = f"{animal}/{stage}.png"
        page.locator("#stage").screenshot(path=self.directory / target)
        self.images[animal][stage] = target

    def write(self):
        self.directory.mkdir(parents=True, exist_ok=True)
        summary = {
            "browser": self.browser,
            "tests": self.results,
            "animals": self.metrics,
            "screenshots": self.images,
            "console_error_count": sum(error["kind"] == "console" for error in self.errors),
            "page_error_count": sum(error["kind"] == "pageerror" for error in self.errors),
            "errors": self.errors,
        }
        (self.directory / "summary.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8",
        )

        def table(title, columns):
            rows = []
            for animal, name in NAMES.items():
                time_ms = self.metrics[animal].get("switch_ms")
                timing = f"<br>{time_ms} 毫秒" if time_ms is not None and columns == STAGES else ""
                cells = [f"<th scope='row'>{name}{timing}</th>"]
                for stage, label in columns.items():
                    path = self.images[animal].get(stage)
                    image = (
                        f'<a href="{path}"><img src="{path}" alt="{name}・{label}" loading="lazy"></a>'
                        if path else "未擷取"
                    )
                    cells.append(f"<td>{image}</td>")
                rows.append("<tr>" + "".join(cells) + "</tr>")
            labels = "".join(f"<th scope='col'>{label}</th>" for label in columns.values())
            return (
                f"<h2>{title}</h2><div class='scroll'><table>"
                f"<thead><tr><th scope='col'>動物</th>{labels}</tr></thead>"
                f"<tbody>{''.join(rows)}</tbody></table></div>"
            )

        passed = sum(item["status"] == "passed" for item in self.results.values())
        (self.directory / "index.html").write_text(
            "<!doctype html><html lang='zh-Hant'><meta charset='utf-8'>"
            "<meta name='viewport' content='width=device-width, initial-scale=1'>"
            "<title>摸摸看｜回歸測試</title>"
            "<style>body{font:16px system-ui,sans-serif;margin:24px;color:#2a1e17;background:#fffaf3}"
            "a{color:#245441}.scroll{overflow-x:auto}table{border-collapse:collapse;min-width:100%}"
            "th,td{padding:8px;border-bottom:1px solid #cdbba5;text-align:left}th{white-space:nowrap}"
            "img{width:clamp(130px,14vw,340px);height:auto;display:block}</style>"
            "<h1>摸摸看｜回歸測試</h1>"
            f"<p>{passed} / {len(self.results)} 項通過，主控台錯誤 {summary['console_error_count']} 筆，"
            f"頁面錯誤 {summary['page_error_count']} 筆。{html.escape(self.browser)}</p>"
            "<p><a href='summary.json'>測試結果與量測明細</a></p>"
            + table("九隻動物的撫摸反應", STAGES)
            + table("體型上下限", EXTRAS),
            encoding="utf-8",
        )


def pytest_addoption(parser):
    parser.addoption(
        "--record-baseline", action="store_true",
        help="以目前版本重建 v2.1.0 基準圖，只在建立基準時執行",
    )


def pytest_configure(config):
    config.stash[REPORT_KEY] = Report(ROOT / "tests" / "report")


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    result = yield
    report = item.config.stash[REPORT_KEY]
    if result.when == "call" or result.failed or result.skipped:
        prior = report.results.get(result.nodeid)
        if prior is None or prior["status"] != "failed":
            report.results[result.nodeid] = {
                "status": result.outcome,
                "detail": result.longreprtext if result.failed or result.skipped else "",
            }
    return result


def pytest_sessionfinish(session, exitstatus):
    session.config.stash[REPORT_KEY].write()


@pytest.fixture(scope="session")
def report(pytestconfig):
    return pytestconfig.stash[REPORT_KEY]


@pytest.fixture(scope="session")
def offline_url(tmp_path_factory):
    output = tmp_path_factory.mktemp("pet-offline") / "web" / "index.html"
    subprocess.run([sys.executable, str(ROOT / "tools" / "build.py"), "--output", str(output)], check=True)
    return output.as_uri()


@pytest.fixture(scope="session")
def config():
    return json.loads((ROOT / "web" / "data" / "cfg.json").read_bytes())


@pytest.fixture(scope="session")
def browser(report):
    with sync_playwright() as playwright:
        chromium = playwright.chromium
        failures = []
        for channel in (None, "chrome", "msedge"):
            try:
                browser = chromium.launch(channel=channel)
            except Error as error:
                failures.append(str(error).splitlines()[0])
                continue
            report.browser = f"{channel or 'Chromium'} {browser.version}"
            try:
                yield browser
            finally:
                browser.close()
            return
        pytest.fail("找不到可啟動的 Chromium。請執行 python -m playwright install chromium。\n"
                    + "\n".join(failures))


def patch_reload(page):
    """CPU 滿載時，Chrome 有時來不及把剛寫入的 localStorage 交給瀏覽器程序，
    馬上重新整理就讀不到（舊版 v2.2.0 也一樣，是測試環境的問題，不是遊戲的）。
    重新整理前先記下頁面當下的 localStorage，重新整理時在遊戲程式執行前放回去。
    這樣測的仍是「遊戲有寫入」和「遊戲讀得回來」，只排除瀏覽器的延遲。"""
    original = page.reload

    def reload(*args, **kwargs):
        reload.count += 1
        token = f"__pet_reload_{reload.count}"
        snap = page.evaluate("t => { window.name = t; return JSON.stringify(Object.assign({}, localStorage)) }", token)
        # 只在這一次重新整理生效：window.name 跟著分頁走，不受 localStorage 延遲影響
        page.add_init_script("((t, s) => { if (window.name !== t) return; window.name = '';"
                             " localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); })("
                             + f'"{token}", ' + snap + ")")
        return original(*args, **kwargs)

    reload.count = 0
    page.reload = reload
    return page


@pytest.fixture
def new_page(browser, report, request):
    contexts = []
    errors = []

    def page_for(*, mobile=False, viewport=None, story=False, orient="portrait"):
        options = {
            "viewport": viewport or {"width": 1060, "height": 860},
            "color_scheme": "light",
            "device_scale_factor": 1,
        }
        if mobile:
            options.update(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        context = browser.new_context(**options)
        contexts.append(context)
        if not story:
            # 既有測試針對自由撫摸；故事模式的測試自己管理存檔。
            # 自由撫摸要全破才開放，所以先放一份全破的存檔。
            context.add_init_script("localStorage.getItem('pet-story-mode') || localStorage.setItem('pet-story-mode', 'free');"
                                    "localStorage.getItem('pet-story-v1') || localStorage.setItem('pet-story-v1', '" + CLEARED + "')")
        if orient:
            # 既有的手機測試檢查直向版面；橫向版面由 test_layout.py 測。
            context.add_init_script(f"localStorage.getItem('pet-orient') || localStorage.setItem('pet-orient', '{orient}')")
        page = context.new_page()
        page.set_default_timeout(7_000)
        patch_reload(page)

        def log_error(kind, message):
            errors.append({"test": request.node.nodeid, "kind": kind, "message": message})

        page.on("pageerror", lambda error: log_error("pageerror", str(error)))
        page.on("console", lambda message: log_error("console", message.text) if message.type == "error" else None)
        return page

    yield page_for

    for context in contexts:
        context.close()
    report.errors.extend(errors)
    assert not errors, errors
