"""手機版面：橫拿或直拿都改用全螢幕橫向版面，直拿時畫面轉 90 度且觸控座標正確；電腦與平板不變。"""

import json

import pytest
from playwright.sync_api import expect

from conftest import patch_reload

CLEARED = json.dumps({"stars": {lv: 1 for lv in ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")},
                      "chapters": {"1": 1, "2": 1, "3": 1}, "ended": True, "intro": True})
FREE = f"localStorage.setItem('pet-story-mode', 'free'); localStorage.setItem('pet-story-v1', '{CLEARED}');"

LAND = {"width": 844, "height": 390}
PORTRAIT = {"width": 390, "height": 844}


def phone(browser, viewport, init=""):
    context = browser.new_context(viewport=viewport, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = context.new_page()
    page.set_default_timeout(7_000)
    patch_reload(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ localStorage.clear(); {init} sessionStorage.setItem('seeded', '1'); }}")
    return context, page, errors


def ready(page, url):
    page.goto(url + "?test=1")
    page.wait_for_function("window.__test && !document.getElementById('loading')")


def stroke(page, rotated):
    """在背上由頭往尾滑動六次，回傳滑動中途判定到的部位與舒服值變化。"""
    point = page.evaluate("window.__test.zonePoint('back')")["screen"]
    box = page.evaluate("(() => { const r = document.getElementById('stage').getBoundingClientRect(); return {left: r.left, top: r.top, right: r.right}; })()")

    def screen(x, y):
        return (box["right"] - y, box["top"] + x) if rotated else (box["left"] + x, box["top"] + y)

    before = page.evaluate("window.__test.state().happy")
    zones = set()
    for _ in range(6):
        page.mouse.move(*screen(point["x"] - 80, point["y"]))
        page.mouse.down()
        for step in range(1, 13):
            page.mouse.move(*screen(point["x"] - 80 + step * 14, point["y"]))
            page.wait_for_timeout(16)
            if step == 6:
                zones.add(page.evaluate("window.__test.state().zone"))
        page.mouse.up()
    return zones, page.evaluate("window.__test.state().happy") - before


def test_desktop_layout_unchanged(new_page, offline_url):
    page = new_page(viewport={"width": 1280, "height": 800})
    page.goto(offline_url)
    page.locator("#loading").wait_for(state="hidden")
    assert page.evaluate("document.documentElement.className") == ""
    expect(page.locator("header h1")).to_be_visible()
    expect(page.locator("#menuBtn")).to_be_hidden()
    expect(page.locator("#mini")).to_be_hidden()
    expect(page.locator(".orient")).to_be_hidden()


def test_tablet_keeps_regular_layout(browser, offline_url):
    context, page, errors = phone(browser, {"width": 1024, "height": 768})
    ready(page, offline_url)
    assert "land" not in page.evaluate("document.documentElement.className")
    context.close()
    assert not errors, errors


@pytest.mark.parametrize("viewport,rotated", [(LAND, False), (PORTRAIT, True)], ids=["sideways", "upright"])
def test_phone_uses_full_screen_landscape(viewport, rotated, browser, offline_url):
    context, page, errors = phone(browser, viewport, FREE)
    ready(page, offline_url)
    classes = page.evaluate("document.documentElement.className").split()
    assert "land" in classes and ("rot" in classes) == rotated
    # 舞台蓋滿整個畫面，不會捲動。
    stage = page.locator("#stage").bounding_box()
    assert abs(stage["width"] - viewport["width"]) < 2 and abs(stage["height"] - viewport["height"]) < 2
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1")
    # 畫布用橫向的寬高。
    assert page.evaluate("(() => { const c = document.getElementById('cv'); return c.width > c.height; })()")
    expect(page.locator("header h1")).to_be_hidden()
    zones, gain = stroke(page, rotated)
    # 摸到很舒服時會翻肚，之後同一個位置會判定為肚子。
    assert "back" in zones and zones <= {"back", "belly"} and gain > 20, (zones, gain)

    page.locator("#menuBtn").click()
    expect(page.locator("#menuBtn")).to_have_attribute("aria-expanded", "true")
    page.locator(".chip[data-id='tiger']").click()
    expect(page.locator("#menuBtn")).to_have_attribute("aria-expanded", "false")
    page.wait_for_function("!document.getElementById('loading')")
    assert page.evaluate("localStorage.getItem('pet2-animal')") == "tiger"
    context.close()
    assert not errors, errors


@pytest.mark.parametrize("viewport", [LAND, PORTRAIT], ids=["sideways", "upright"])
def test_story_cover_map_and_level_on_phone(viewport, browser, offline_url):
    context, page, errors = phone(browser, viewport)
    ready(page, offline_url)
    expect(page.locator("#menuBtn")).to_have_attribute("aria-expanded", "false")
    expect(page.locator(".cover")).to_be_visible()
    page.locator(".cover .cstart").click()
    page.locator(".wskip").click()
    node = page.locator(".wnode[data-level='1-1']")
    expect(node).to_be_visible()
    # 開場後第一關的卡片會自動打開；關掉再從地圖點一次。轉 90 度時點擊位置由瀏覽器換算。
    page.locator(".wpop").get_by_role("button", name="關閉").click()
    expect(page.locator(".wpop")).to_be_hidden()
    node.click()
    expect(page.locator(".wpop")).to_contain_text("第一次見面")
    page.locator(".wpop button.primary").click()
    page.wait_for_function("['intro','chapter'].includes(window.__test.story.state().phase)")
    page.evaluate("window.__test.story.skip()")
    page.evaluate("window.__test.freeze(true); window.__test.pet('back', 60); window.__test.freeze(false)")
    expect(page.locator("#mgoal")).to_contain_text("目標 1/2")
    page.evaluate("window.__test.story.toMap()")
    expect(page.locator("#mgoal")).to_be_empty()
    expect(page.locator("#wmap")).to_be_visible()
    context.close()
    assert not errors, errors


def test_upright_preference_restores_portrait_layout(browser, offline_url):
    context, page, errors = phone(browser, PORTRAIT, FREE)
    ready(page, offline_url)
    assert "rot" in page.evaluate("document.documentElement.className")
    page.locator("#shp").click()
    page.get_by_role("button", name="直向").click()
    assert "land" not in page.evaluate("document.documentElement.className")
    expect(page.locator("header h1")).to_be_visible()
    page.reload()
    page.wait_for_function("!document.getElementById('loading')")
    assert "land" not in page.evaluate("document.documentElement.className")
    zones, gain = stroke(page, False)
    # 摸到很舒服時會翻肚，之後同一個位置會判定為肚子。
    assert "back" in zones and zones <= {"back", "belly"} and gain > 20, (zones, gain)
    context.close()
    assert not errors, errors
