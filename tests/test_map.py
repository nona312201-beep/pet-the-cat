"""封面、開場轉場與關卡大地圖；自由撫摸全破才解鎖。"""

import json

from playwright.sync_api import expect

LEVELS = ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")


def open_page(new_page, url, save=None):
    page = new_page(story=True, viewport={"width": 1280, "height": 800})
    script = "localStorage.setItem('pet-story-mode','story');"
    if save is not None:
        script += f"localStorage.setItem('pet-story-v1', {json.dumps(json.dumps(save))});"
    page.add_init_script(f"if (!sessionStorage.getItem('seeded')) {{ {script} sessionStorage.setItem('seeded','1'); }}")
    page.goto(url + "?test=1")
    page.wait_for_function("window.__test && !document.getElementById('loading')")
    return page


def test_cover_prologue_and_map_on_first_visit(new_page, offline_url):
    page = open_page(new_page, offline_url)
    cover = page.locator(".cover")
    expect(cover).to_be_visible()
    expect(cover.locator(".ctitle")).to_contain_text("摸摸看")
    # 大標題畫在畫布上、阿橘的後面：封面時淡入，離開封面後淡出。
    page.wait_for_function("window.__test.story.cover().title >= 1")
    title_area = page.evaluate("""(() => { const v = window.__test.view(), c = document.getElementById('cv'), g = c.getContext('2d');
        const k = c.width / document.getElementById('stage').clientWidth;
        const x = (v.ox + 1500 * v.s) * k, y = (v.oy + 300 * v.s) * k;
        const d = g.getImageData(x - 4, y - 4, 8, 8).data; let lum = 0; for (let i = 0; i < d.length; i += 4) lum += d[i] + d[i + 1] + d[i + 2];
        return lum / (d.length / 4) / 3; })()""")
    assert title_area > 150, title_area
    expect(cover.locator(".ccats span")).to_have_count(9)
    expect(cover.locator(".cstart")).to_have_text("開始故事")
    # 封面時可以先摸阿橘。
    assert page.evaluate("window.__test.story.state().phase") == "cover"
    page.locator(".cover .cstart").click()
    expect(page.locator(".wcap")).to_contain_text("港邊小鎮")
    assert page.evaluate("window.__test.story.cover().intro")
    page.locator(".wskip").click()
    expect(page.locator("#wmap")).to_have_class("wmap fadein nodes-on")
    page.wait_for_function("window.__test.story.cover().title === 0")
    expect(page.locator(".wnode")).to_have_count(len(LEVELS))
    expect(page.locator(".wnode.next")).to_have_count(1)
    expect(page.locator(".wnode.next")).to_have_attribute("data-level", "1-1")
    expect(page.locator(".wnode.locked")).to_have_count(len(LEVELS) - 1)
    # 開場結束後自動打開第一關的卡片。
    expect(page.locator(".wpop")).to_contain_text("第一次見面")
    assert page.evaluate("JSON.parse(localStorage.getItem('pet-story-v1')).intro") is True

    page.reload()
    page.wait_for_function("window.__test && !document.getElementById('loading')")
    assert page.evaluate("JSON.parse(localStorage.getItem('pet-story-v1')).intro") is True, "重新整理後存檔裡沒有 intro"
    expect(page.locator(".cover .cstart")).to_have_text("開始故事")
    page.locator(".cover .cstart").click()
    page.wait_for_timeout(300)
    assert not page.evaluate("window.__test.story.cover().intro")
    expect(page.locator(".wcap")).to_be_hidden()
    expect(page.locator("#wmap")).to_have_class("wmap fadein nodes-on")


def test_map_node_starts_level_and_returns_to_map(new_page, offline_url):
    page = open_page(new_page, offline_url, {"stars": {"1-1": 2}, "chapters": {"1": 1}, "intro": True})
    expect(page.locator(".cover .cstart")).to_have_text("繼續故事")
    page.locator(".cover .cstart").click()
    expect(page.locator(".wnode.nodes-on, #wmap.nodes-on")).to_have_count(1)
    expect(page.locator(".wnode[data-level='1-1'] .wst")).to_contain_text("★★")
    page.locator(".wnode[data-level='2-1']").click()
    expect(page.locator(".wpop")).to_contain_text("完成前一關後解鎖")
    expect(page.locator(".wpop button.primary")).to_have_count(0)
    page.locator(".wpop").get_by_role("button", name="關閉").click()
    page.locator(".wnode[data-level='1-2']").click()
    page.locator(".wpop button.primary").click()
    page.wait_for_function("window.__test.story.state().phase === 'intro'")
    expect(page.locator("#wmap")).to_be_hidden()
    expect(page.locator("#dlg")).to_be_visible()
    page.evaluate("window.__test.story.skip()")
    page.locator("#storyPanel").get_by_role("button", name="回到地圖").click()
    expect(page.locator("#wmap")).to_be_visible()
    assert page.evaluate("window.__test.story.state().phase") == "map"


def test_free_mode_unlocks_after_final_level(new_page, offline_url):
    save = {"stars": {lv: 1 for lv in LEVELS[:-1]}, "chapters": {"1": 1, "2": 1, "3": 1}, "intro": True}
    page = open_page(new_page, offline_url, save)
    expect(page.locator(".modebtn[data-mode='free']")).to_be_disabled()
    page.evaluate("window.__test.story.setMode('free')")
    assert page.evaluate("window.__test.story.state().mode") == "story"
    page.evaluate("window.__test.story.start('3-1')")
    page.wait_for_function("window.__test.story.state().phase === 'intro'")
    page.evaluate("window.__test.story.skip()")
    page.evaluate("window.__test.freeze(true)")
    for _ in range(400):
        if page.evaluate("window.__test.story.state().phase") != "play":
            break
        page.evaluate("""window.__test.state().F > .6 ? window.__test.pet('belly', 30)
            : (window.__test.state().irr > 20 ? window.__test.rest(60) : window.__test.pet('chin', 24))""")
    page.evaluate("window.__test.freeze(false)")
    page.get_by_role("button", name="繼續").click()
    page.get_by_role("button", name="略過對話").click()
    # 最後一關結束先播片尾動畫，略過後才是結算卡。
    page.wait_for_function("window.__test.story.state().phase === 'film'")
    expect(page.locator(".film")).to_be_visible()
    page.get_by_role("button", name="略過片尾 ▸▸").click()
    ending = page.locator(".sov-card.ending")
    expect(ending).to_contain_text("「自由撫摸」解鎖了")
    expect(page.locator(".modebtn[data-mode='free']")).to_be_enabled()
    ending.get_by_role("button", name="自由撫摸").click()
    expect(page.locator("#g2 .chip")).to_have_count(4)
