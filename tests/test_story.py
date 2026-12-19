"""故事模式：預設模式、關卡流程與存檔、對話時禁止撫摸、失敗條件、十關皆可過關，以及九個場景各不相同。"""

import io
import json

import numpy as np
import pytest
from PIL import Image
from playwright.sync_api import expect

LEVELS = ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")
ANIMALS = ("orange", "tabby", "black", "tux", "calico", "puma", "serval", "tiger", "leopard")

# 自動玩家的策略：輪流摸哪些部位、煩躁超過多少先休息、休息到多少再摸。
PLANS = {
    "1-1": {"zones": ["back", "chin"], "hi": 45, "lo": 15},
    "1-2": {"zones": ["chin", "head", "rump"], "hi": 40, "lo": 12},
    "1-3": {"zones": ["chin", "head"], "hi": 40, "lo": 12, "calm": True},
    "1-4": {"zones": ["chin", "head"], "hi": 20, "lo": 6},
    "1-5": {"zones": ["chin", "back"], "hi": 35, "lo": 10},
    "2-1": {"zones": ["chin", "back"], "hi": 35, "lo": 10},
    "2-2": {"zones": ["chin"], "hi": 35, "lo": 10},
    "2-3": {"zones": ["chin", "back"], "hi": 35, "lo": 10},
    "2-4": {"zones": ["chin"], "hi": 30, "lo": 8},
    "3-1": {"zones": ["chin", "back"], "hi": 20, "lo": 6, "belly": True},
}

PLAY = """
([plan, limit]) => {
    const T = window.__test, S = T.story;
    let frames = 0, turn = 0, calm = plan.calm ? 'up' : 'done';
    while (frames < limit && S.state().phase === 'play') {
        const g = T.state();
        if (calm === 'up') { T.pet(g.F > .6 ? 'belly' : 'back', 20); frames += 20; if (T.state().irr >= 52) calm = 'down'; continue; }
        if (calm === 'down') { T.rest(30); frames += 30; if (T.state().irr <= 18) calm = 'done'; continue; }
        if (g.F > .6) { if (plan.belly) T.pet('belly', 20); else T.rest(20); frames += 20; continue; }
        if (g.irr > plan.hi) { while (T.state().irr > plan.lo && frames < limit) { T.rest(15); frames += 15; } continue; }
        T.pet(plan.zones[turn++ % plan.zones.length], 24); frames += 24;
    }
    return {...S.state(), seconds: frames / 60};
}
"""


def open_story(new_page, url, save=None, **options):
    page = new_page(story=True, **options)
    script = "localStorage.setItem('pet-story-mode','story');"
    if save is not None:
        script += f"localStorage.setItem('pet-story-v1', {json.dumps(json.dumps(save))});"
    page.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ {script} sessionStorage.setItem('seeded','1'); }}")
    page.goto(url + "?test=1")
    page.locator("#loading").wait_for(state="hidden")
    return page


def start(page, level):
    page.evaluate("id => window.__test.story.start(id)", level)
    page.wait_for_function("['intro','chapter'].includes(window.__test.story.state().phase)")
    page.evaluate("window.__test.story.skip()")
    assert page.evaluate("window.__test.story.state().phase") == "play"


def test_first_visit_starts_story_and_free_mode_is_locked(new_page, offline_url):
    page = new_page(story=True)
    page.goto(offline_url)
    page.locator("#loading").wait_for(state="hidden")
    expect(page.get_by_role("button", name="故事模式")).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".cover")).to_be_visible()
    cards = page.locator(".lvcard")
    expect(cards).to_have_count(len(LEVELS))
    expect(page.locator(".lvcard:not([disabled])")).to_have_count(1)
    expect(page.locator(".lvcard[data-level='1-1']")).to_be_enabled()
    expect(page.locator(".modebtn[data-mode='free']")).to_be_disabled()
    expect(page.locator(".cover .cfree")).to_be_disabled()

    # 以前玩過自由撫摸、但還沒全破的玩家，也從故事開始。
    returning = new_page(story=True)
    returning.add_init_script("localStorage.setItem('pet2-animal', 'tiger'); localStorage.setItem('pet-story-mode', 'free')")
    returning.goto(offline_url)
    expect(returning.get_by_role("button", name="故事模式")).to_have_attribute("aria-pressed", "true")
    expect(returning.locator(".modebtn[data-mode='free']")).to_be_disabled()


def test_cleared_story_unlocks_free_mode(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {lv: 1 for lv in LEVELS}, "chapters": {"1": 1, "2": 1, "3": 1}, "ended": True, "intro": True})
    free = page.locator(".modebtn[data-mode='free']")
    expect(free).to_be_enabled()
    free.click()
    expect(page.locator("#g1 .chip")).to_have_count(5)
    page.reload()
    expect(page.get_by_role("button", name="自由撫摸")).to_have_attribute("aria-pressed", "true")


def test_level_flow_saves_stars_and_unlocks_next(new_page, offline_url):
    page = open_story(new_page, offline_url)
    page.locator(".lvcard[data-level='1-1']").click()
    expect(page.locator(".cover")).to_be_hidden()
    expect(page.locator(".sov-card.chapter")).to_contain_text("阿嬤的託付")
    page.locator(".sov-card button.primary").click()
    dialogue = page.locator("#dlg")
    expect(dialogue).to_be_visible()

    # 對話期間按住舞台不算撫摸。
    page.mouse.move(500, 400)
    page.mouse.down()
    page.mouse.move(560, 400)
    page.wait_for_timeout(200)
    page.mouse.up()
    assert page.evaluate("window.__test.state().zone") is None

    page.get_by_role("button", name="略過對話").click()
    expect(dialogue).to_be_hidden()
    expect(page.locator("#gMain li")).to_have_count(2)
    expect(page.locator("#lvHint")).not_to_be_empty()

    page.evaluate("window.__test.freeze(true)")
    result = page.evaluate(PLAY, [PLANS["1-1"], 60 * 300])
    assert result["phase"] == "result", result
    page.evaluate("window.__test.freeze(false)")
    expect(page.locator(".sov-card.win")).to_contain_text("完成")
    stars = result["stars"]["1-1"]
    assert 1 <= stars <= 3

    page.get_by_role("button", name="繼續").click()
    page.get_by_role("button", name="略過對話").click()
    # 過關後自動回地圖，走到下一關並打開它的卡片（移動轉場的細節見 test_map_travel.py）。
    expect(page.locator(".wpop")).to_contain_text("廟口的守門員", timeout=8000)
    assert page.evaluate("window.__test.story.state().phase") == "map"
    expect(page.locator(".lvcard[data-level='1-2']")).to_be_enabled()
    expect(page.locator(".wnode[data-level='1-2']")).not_to_have_class("wnode locked")
    page.reload()
    page.locator("#loading").wait_for(state="hidden")
    expect(page.locator(".lvcard[data-level='1-2']")).to_be_enabled()
    assert page.evaluate("JSON.parse(localStorage.getItem('pet-story-v1')).stars['1-1']") == stars


def test_too_many_bites_fails_without_saving(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {"1-1": 1}, "chapters": {"1": 1}})
    start(page, "1-2")
    page.evaluate("window.__test.freeze(true)")
    for _ in range(200):
        if page.evaluate("window.__test.story.state().phase") != "play":
            break
        page.evaluate("window.__test.pet('tail', 30)")
    page.evaluate("window.__test.freeze(false)")
    expect(page.locator(".sov-card.fail")).to_contain_text("今天先到這裡")
    assert page.evaluate("window.__test.state().bites") == 3
    assert "1-2" not in page.evaluate("JSON.parse(localStorage.getItem('pet-story-v1')).stars")
    page.get_by_role("button", name="再試一次").click()
    page.wait_for_function("window.__test.story.state().phase === 'play'")
    assert page.evaluate("window.__test.state().bites") == 0


def test_locked_level_cannot_start(new_page, offline_url):
    page = open_story(new_page, offline_url)
    page.evaluate("window.__test.story.start('2-4')")
    page.wait_for_timeout(200)
    assert page.evaluate("window.__test.story.state().phase") == "cover"


@pytest.mark.parametrize("level", LEVELS)
def test_every_level_can_be_cleared(level, new_page, offline_url, report):
    unlock = {lv: 1 for lv in LEVELS}
    page = open_story(new_page, offline_url, {"stars": unlock, "chapters": {"1": 1, "2": 1, "3": 1}})
    start(page, level)
    page.evaluate("window.__test.freeze(true)")
    result = page.evaluate(PLAY, [PLANS[level], 60 * 420])
    page.evaluate("window.__test.freeze(false)")
    report.metrics.setdefault("story", {})[level] = {"seconds": round(result["seconds"], 1), "bonus": result["bonus"]}
    assert result["phase"] == "result", result
    assert all(result["main"]), result
    expect(page.locator(".sov-card.win")).to_be_visible()


def test_night_level_uses_night_scene_and_restores_setting(new_page, offline_url):
    page = open_story(new_page, offline_url, {"stars": {lv: 1 for lv in LEVELS[:2]}, "chapters": {"1": 1}})
    page.evaluate("localStorage.setItem('pet-night','0')")
    page.reload()
    page.locator("#loading").wait_for(state="hidden")
    page.mouse.move(0, 0)
    start(page, "1-3")
    page.wait_for_timeout(200)
    night = stage_pixels(page)[:22].mean()
    page.locator("#storyPanel").get_by_role("button", name="回到地圖").click()
    page.wait_for_function("window.__test.story.state().phase === 'map'")
    page.locator("#loading").wait_for(state="hidden")
    page.wait_for_timeout(200)
    day = stage_pixels(page)[:22].mean()
    assert night < 90 < day, (night, day)
    assert page.evaluate("localStorage.getItem('pet-night')") == "0"


def stage_pixels(page):
    image = Image.open(io.BytesIO(page.locator("#stage").screenshot())).convert("RGB")
    return np.asarray(image.resize((160, 90)), dtype=np.int16)


def test_each_animal_has_its_own_scene(new_page, offline_url):
    page = new_page(viewport={"width": 1280, "height": 800})
    page.goto(offline_url)
    page.locator("#loading").wait_for(state="hidden")
    page.mouse.move(0, 0)
    shots = {}
    for night in (False, True):
        for animal in ANIMALS:
            page.locator(f".chip[data-id='{animal}']").click()
            page.locator("#loading").wait_for(state="hidden")
            pressed = page.locator("#thm").get_attribute("aria-pressed") == "true"
            if pressed != night:
                page.locator("#thm").click()
            page.wait_for_timeout(120)
            # 只比對上緣 25%：那裡是背景，不會被動物擋住。
            shots[animal, night] = stage_pixels(page)[:22]
    for night in (False, True):
        for i, a in enumerate(ANIMALS):
            for b in ANIMALS[i + 1:]:
                diff = np.abs(shots[a, night] - shots[b, night]).mean()
                assert diff > 12, (a, b, night, diff)
    for animal in ANIMALS:
        assert np.abs(shots[animal, False] - shots[animal, True]).mean() > 12, animal


def test_story_layout_on_phone(new_page, offline_url):
    page = open_story(new_page, offline_url, mobile=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator(".lvcard[data-level='1-1']").click()
    page.locator(".sov-card button.primary").click()
    expect(page.locator("#dlg")).to_be_visible()
    page.wait_for_timeout(400)
    box = page.locator("#dlg").bounding_box()
    stage = page.locator("#stage").bounding_box()
    assert box["y"] + box["height"] <= stage["y"] + stage["height"] + 1
    page.get_by_role("button", name="略過對話").click()
    page.evaluate("window.__test.freeze(true)")
    page.evaluate(PLAY, [PLANS["1-1"], 60 * 300])
    page.evaluate("window.__test.freeze(false)")
    card = page.locator(".sov-card.win")
    expect(card).to_be_visible()
    rect = card.bounding_box()
    assert rect["y"] >= 0 and rect["y"] + rect["height"] <= 844
    expect(page.get_by_role("button", name="繼續")).to_be_in_viewport()
