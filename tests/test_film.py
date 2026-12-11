"""片尾動畫與手的大小。

片尾：最後一關後播放，歌詞跟著主題曲的人聲時間出現，鏡頭依段落換動物與日夜，
可以略過，略過後是結算卡；地圖可以重看。音樂關掉時用自己的時鐘照樣播完。
手：依動物真實體型縮放，大貓的手比家貓小很多。
"""

import io
import json

from PIL import Image, ImageChops
from playwright.sync_api import expect

ENDED = {"stars": {lv: 2 for lv in ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")},
         "chapters": {"1": 1, "2": 1, "3": 1}, "intro": True, "ended": True}


def open_story(new_page, url, save=ENDED, music=True):
    page = new_page(story=True)
    page.add_init_script(f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('pet-story-mode','story');"
                         f" localStorage.setItem('pet-story-v1', {json.dumps(json.dumps(save))});"
                         f" localStorage.setItem('pet-music', '{1 if music else 0}'); sessionStorage.setItem('s','1'); }}")
    page.goto(url + "?test=1")
    page.wait_for_function("window.__test && !document.getElementById('loading')")
    page.locator(".cover .cstart").click()
    page.wait_for_function("window.__test.story.state().phase === 'map'")
    return page


def film(page):
    return page.evaluate("window.__test.story.film()")


def test_lyrics_and_shots_follow_the_song(new_page, offline_url):
    page = open_story(new_page, offline_url)
    page.evaluate("window.__test.story.watchFilm(10)")
    expect(page.locator(".film")).to_be_visible()
    page.wait_for_function("window.__test.story.film().line === '海風吹過 安靜的巷口'", timeout=8000)
    state = film(page)
    assert state["shot"] == "orange" and state["night"] is False
    assert page.evaluate("window.__test.music.state().track") == "ending"
    # 時間軸跟著音樂：音樂在播時，片尾的秒數和音樂的秒數一致
    assert 10.3 < state["t"] < 14, state
    # 第二段主歌：山的那一邊，美洲獅、夜晚
    page.evaluate("window.__test.story.watchFilm(77)")
    page.wait_for_function("window.__test.story.film().line === '山的那一邊 月光很溫柔'", timeout=8000)
    state = film(page)
    assert state["shot"] == "puma" and state["night"] is True, state
    # 片尾播放中不接受撫摸，也不畫玩家的手
    assert page.evaluate("window.__test.story.state().phase") == "film"
    expect(page.locator("#filmLine")).to_have_text("山的那一邊 月光很溫柔")


def test_skip_shows_ending_card_and_silence(new_page, offline_url):
    page = open_story(new_page, offline_url)
    page.locator(".maptools .filmbtn").click()
    page.wait_for_function("window.__test.story.state().phase === 'film'")
    page.get_by_role("button", name="略過片尾 ▸▸").click()
    card = page.locator(".sov-card.ending")
    expect(card).to_be_visible()
    expect(card).to_contain_text("「自由撫摸」已開放")
    expect(page.locator(".film")).to_be_hidden()
    page.wait_for_function("window.__test.music.state().track === null", timeout=5000)
    # 結算卡可以再看一次
    card.get_by_role("button", name="再看一次片尾").click()
    page.wait_for_function("window.__test.story.film().on === true")
    page.keyboard.press("Escape")
    expect(card).to_be_visible()
    card.get_by_role("button", name="回到地圖").click()
    page.wait_for_function("window.__test.story.state().phase === 'map'")
    page.wait_for_function("window.__test.music.state().track === 'title'")


def test_film_runs_without_music(new_page, offline_url):
    page = open_story(new_page, offline_url, music=False)
    page.evaluate("window.__test.story.watchFilm(9.5)")
    page.wait_for_function("window.__test.story.film().line === '海風吹過 安靜的巷口'", timeout=8000)
    assert page.evaluate("window.__test.music.state().track") is None
    t0 = film(page)["t"]
    page.wait_for_timeout(1000)
    assert film(page)["t"] > t0 + .5


def test_film_button_only_after_the_story_ends(new_page, offline_url):
    page = open_story(new_page, offline_url, save={**ENDED, "ended": False})
    expect(page.locator(".maptools .filmbtn")).to_have_count(0)


def set_hand_opacity(page, value):
    page.evaluate("v => { const s = document.getElementById('s-hand'); s.value = v; s.dispatchEvent(new Event('input')); }", value)


def hand_width(page, animal):
    page.locator(f".chip[data-id='{animal}']").click()
    page.wait_for_function("!document.getElementById('loading')")
    page.evaluate("window.__test.freeze(true)")
    box = page.locator("#stage").bounding_box()
    page.mouse.move(box["x"] + box["width"] * .55, box["y"] + box["height"] * .45)
    page.evaluate("window.__test.step(30)")
    shot = lambda: Image.open(io.BytesIO(page.locator("#stage").screenshot())).convert("RGB")
    # 只重畫、不推進模擬（dt 極小），兩張圖的差別只有手
    set_hand_opacity(page, 100)
    page.evaluate("window.__test.step(1, 1e-6)")
    with_hand = shot()
    set_hand_opacity(page, 0)
    page.evaluate("window.__test.step(1, 1e-6)")
    without = shot()
    set_hand_opacity(page, 50)
    page.evaluate("window.__test.freeze(false)")
    bounds = ImageChops.difference(with_hand, without).convert("L").point(lambda v: 255 if v > 24 else 0).getbbox()
    assert bounds, animal
    return bounds[2] - bounds[0]


def test_hand_size_follows_real_body_size(new_page, offline_url):
    page = new_page()
    page.goto(offline_url + "?test=1")
    page.wait_for_function("window.__test && !document.getElementById('loading')")
    widths = {a: hand_width(page, a) for a in ("orange", "tux", "serval", "tiger")}
    assert widths["tux"] < widths["orange"] * .95, widths
    assert widths["serval"] < widths["orange"] * .7, widths
    assert widths["tiger"] < widths["orange"] * .45, widths


def test_expressions_follow_the_lyrics(new_page, offline_url):
    """片尾裡的動物會依歌詞換表情：被輕輕咬了一口時老虎回頭咬、手上有齒痕，呼嚕呼嚕時阿橘翻肚冒愛心。"""
    page = open_story(new_page, offline_url)
    page.evaluate("window.__test.story.watchFilm(99.2)")
    page.wait_for_function("window.__test.story.film().t > 101.3", timeout=10000)
    state = film(page)
    assert state["shot"] == "tiger" and state["head"] == "head_bite_back" and state["marks"] > 0, state
    page.wait_for_function("window.__test.story.film().t > 104.8", timeout=10000)
    assert film(page)["head"] == "head_front_tilt"
    page.evaluate("window.__test.story.watchFilm(71.5)")
    page.wait_for_function("window.__test.story.film().t > 74", timeout=10000)
    state = film(page)
    assert state["shot"] == "orange" and state["F"] > .9 and state["hearts"] > 0, state


def test_camera_never_jumps(new_page, offline_url):
    """鏡頭推近要連續：逐格推進片尾，鏡頭的位移與縮放每格只能小幅變化（同一隻動物的連續鏡頭也一樣），
    寫法也不能出現 1e-7 這種科學記號。"""
    page = open_story(new_page, offline_url, music=False)
    page.evaluate("window.__test.story.watchFilm(36.5)")
    page.wait_for_function("window.__test.story.film().t > 36.8")
    page.evaluate("window.__test.freeze(true)")
    prev = None
    for _ in range(75):
        page.evaluate("window.__test.step(1, 1/30)")
        css = page.evaluate("document.getElementById('cv').style.transform")
        assert "e" not in css.replace("translate", "").replace("scale", ""), css
        nums = [float(x) for x in __import__("re").findall(r"-?\d+\.\d+", css)]
        assert len(nums) == 3, css
        if prev:
            assert all(abs(a - b) < .05 for a, b in zip(nums, prev)), (prev, nums)
        prev = nums
    page.evaluate("window.__test.freeze(false)")
