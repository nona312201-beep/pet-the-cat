"""過關回地圖的移動轉場：首次過關走到下一關、點一下略過、重玩不移動、第一章走過入口雲霧散開、失敗回地圖、手機直拿版面。"""

import time

from playwright.sync_api import expect

from test_story import PLANS, PLAY, open_story, start

INTRO = {"chapters": {"1": 1, "2": 1, "3": 1}, "intro": True}


def win(page, level):
    """自動玩到過關，按「繼續」並略過結尾對話。"""
    start(page, level)
    page.evaluate("window.__test.freeze(true)")
    result = page.evaluate(PLAY, [PLANS[level], 60 * 240])
    page.evaluate("window.__test.freeze(false)")
    assert result["phase"] == "result", result
    page.locator(".sov-card.win").get_by_role("button", name="繼續").click()
    page.get_by_role("button", name="略過對話").click()


def travel(page):
    return page.evaluate("window.__test.story.travel()")


def wait_travel_start(page):
    page.wait_for_function("window.__test.story.travel().playing", timeout=5000)


def test_first_clear_walks_to_next_level(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {}, **INTRO})
    win(page, "1-1")
    t0 = time.monotonic()
    wait_travel_start(page)
    # 還沒走到之前，下一關仍顯示上鎖，而且地圖上的關卡點不能點。
    expect(page.locator(".wnode[data-level='1-2']")).to_have_class(__import__("re").compile(r"\blocked\b"))
    assert page.evaluate("getComputedStyle(document.querySelector('.wnode')).pointerEvents") == "none"
    page.wait_for_function("!window.__test.story.travel().playing", timeout=8000)
    elapsed = time.monotonic() - t0
    assert travel(page)["pop"] == "1-2"
    expect(page.locator(".wpop")).to_contain_text("廟口的守門員")
    expect(page.locator(".wnode[data-level='1-2']")).not_to_have_class(__import__("re").compile(r"\blocked\b"))
    assert elapsed < 5, elapsed
    assert page.evaluate("window.__test.story.state().phase") == "map"
    # 從彈出卡開始下一關，圓形轉場打開後進入對話。
    page.locator(".wpop button.primary").click()
    page.wait_for_function("['intro','chapter'].includes(window.__test.story.state().phase)", timeout=8000)
    page.wait_for_function("!window.__test.story.travel().iris", timeout=4000)
    assert page.evaluate("window.__test.story.state().level") == "1-2"


def test_click_skips_to_the_end(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {}, **INTRO})
    win(page, "1-1")
    wait_travel_start(page)
    page.wait_for_function("!window.__test.story.travel().iris", timeout=4000)
    page.locator("#wmap").click(position={"x": 30, "y": 300})
    state = travel(page)
    assert not state["playing"] and state["pop"] == "1-2", state
    # 略過後不會再跑一次，也沒有殘留的遮罩。
    page.wait_for_timeout(600)
    state = travel(page)
    assert not state["playing"] and not state["iris"] and state["pop"] == "1-2", state


def test_replay_does_not_walk(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {"1-1": 3}, **INTRO})
    win(page, "1-1")
    page.wait_for_function("window.__test.story.state().phase === 'map'", timeout=5000)
    for _ in range(20):
        assert not travel(page)["playing"]
        page.wait_for_timeout(100)
    assert travel(page)["pop"] is None


def test_first_chapter_crosses_the_gate(new_page, offline_url):
    stars = {lv: 1 for lv in ("1-1", "1-2", "1-3", "1-4")}
    page = open_story(new_page, offline_url, {"stars": stars, **INTRO})
    win(page, "1-5")
    t0 = time.monotonic()
    wait_travel_start(page)
    page.wait_for_function("!window.__test.story.travel().playing", timeout=8000)
    assert time.monotonic() - t0 < 5
    assert travel(page)["pop"] == "2-1"


def test_fail_returns_to_map_without_walking(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {}, **INTRO})
    start(page, "1-1")
    page.evaluate("window.__test.freeze(true)")
    for _ in range(300):
        if page.evaluate("window.__test.story.state().phase") != "play":
            break
        page.evaluate("window.__test.pet('tail', 30)")
    page.evaluate("window.__test.freeze(false)")
    card = page.locator(".sov-card.fail")
    expect(card).to_be_visible()
    card.get_by_role("button", name="回到地圖").click()
    page.wait_for_function("window.__test.story.state().phase === 'map'", timeout=5000)
    expect(page.locator("#wmap")).to_be_visible()
    assert not travel(page)["playing"]
    page.wait_for_function("!window.__test.story.travel().iris", timeout=4000)


def test_reduced_motion_jumps_to_the_end(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {}, **INTRO})
    page.emulate_media(reduced_motion="reduce")
    win(page, "1-1")
    page.wait_for_function("window.__test.story.state().phase === 'map'", timeout=5000)
    page.wait_for_function("window.__test.story.travel().pop === '1-2'", timeout=3000)
    assert not travel(page)["playing"]


def test_phone_rotated_layout(new_page, offline_url):
    # 手機直拿：整個畫面轉 90 度的橫向版面；轉場中用觸控點一下也能略過。
    page = open_story(new_page, offline_url, {"stars": {}, **INTRO}, mobile=True, orient=None)
    assert page.evaluate("document.documentElement.classList.contains('rot')")
    win(page, "1-1")
    wait_travel_start(page)
    page.wait_for_function("!window.__test.story.travel().iris", timeout=4000)
    page.locator("#wmap").tap(position={"x": 20, "y": 20})
    assert not travel(page)["playing"]
    pop = page.locator(".wpop")
    expect(pop).to_be_visible()
    # 彈出卡與下一關的點都要在畫面內。
    box = pop.bounding_box()
    assert box["x"] >= -1 and box["y"] >= -1 and box["x"] + box["width"] <= 391 and box["y"] + box["height"] <= 845, box
