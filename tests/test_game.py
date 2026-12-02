import base64
import io
import re
from time import monotonic

import pytest
from PIL import Image
from playwright.sync_api import expect


NINE_ANIMALS = ("orange", "tabby", "black", "tux", "calico", "puma", "tiger", "serval", "leopard")
FRAME = "() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))"
SAMPLE = "() => ({...window.__test.state(), message: document.querySelector('#msg').textContent})"
LINE_OF_SIGHT = re.compile("轉頭.*(?:看著|盯著)你")
ANGRY = re.compile("哈氣|低吼|不對勁")


def wait_for_cat(page):
    page.locator("#loading").wait_for(state="hidden")
    page.evaluate(FRAME)


def select_animal(page, animal):
    started = monotonic()
    button = page.locator(f"[data-id='{animal}']")
    button.click()
    wait_for_cat(page)
    elapsed_ms = round((monotonic() - started) * 1000, 1)
    expect(button).to_have_attribute("aria-pressed", "true")
    return elapsed_ms


def mouse_back_line(page, config):
    rect = page.locator("#stage").bounding_box()
    view = page.evaluate("window.__test.view()")
    y = rect["y"] + view["oy"] + view["s"] * config["backY"]
    left = rect["x"] + view["ox"] + view["s"] * (config["piv"]["x"] + 260)
    right = rect["x"] + view["ox"] + view["s"] * (config["root"] - 180)
    return (left, y), ((left + right) / 2, y), (right, y)


def capture_warnings(page, animal, config, report):
    left, middle, right = mouse_back_line(page, config)
    events = {}
    started = monotonic()
    page.mouse.move(*left)
    page.mouse.down()
    try:
        while monotonic() - started < 35:
            for point in (middle, right, middle, left):
                page.mouse.move(*point)
                page.wait_for_timeout(33)
                state = page.evaluate(SAMPLE)
                message = state["message"]
                if state["bites"]:
                    assert state["bites"] == 1
                    assert "咬！" in message
                    expect(page.locator("#sx")).to_have_text("1")
                    events["bite"] = message
                    report.capture(page, animal, "bite")
                    assert list(events) == ["look", "angry", "bite"], events
                    return events

                # 花豹的低調警告顯示尾巴尖抽動，搭配畫面中的轉頭確認反應。
                subtle_look = (
                    animal == "leopard" and "尾巴尖輕輕抽了一下" in message
                    and state["head"] == "head_front_tilt"
                )
                turned = LINE_OF_SIGHT.search(message) or subtle_look
                if "look" not in events and state["irr"] < 80 and turned:
                    events["look"] = message
                    report.capture(page, animal, "look")

                furious = state["head"] in ("head_side_angry", "head_bite_back")
                if "angry" not in events and furious and ANGRY.search(message):
                    assert "look" in events, (animal, message)
                    events["angry"] = message
                    report.capture(page, animal, "angry")
        pytest.fail(f"{animal} 在持續撫摸 35 秒後仍未咬人。已觀察到的訊號：{events}")
    finally:
        page.mouse.up()


@pytest.mark.parametrize("animal", NINE_ANIMALS)
def test_animal_reactions(animal, new_page, offline_url, config, report):
    page = new_page()
    url = f"{offline_url}?test=1"
    if animal == "orange":
        page.add_init_script("""
            if (!localStorage.getItem('pet2-animal')) {
                localStorage.setItem('pet2-animal', 'tabby');
            }
        """)
    page.goto(url)
    wait_for_cat(page)
    metrics = report.metrics[animal]
    metrics["switch_ms"] = select_animal(page, animal)
    report.capture(page, animal, "idle")
    assert metrics["switch_ms"] < 2000

    page.locator("#stage").focus()
    before = page.evaluate("window.__test.state().happy")
    page.keyboard.down("Space")
    try:
        page.wait_for_timeout(3000)
        touched = page.evaluate(SAMPLE)
        report.capture(page, animal, "pet")
    finally:
        page.keyboard.up("Space")
    metrics["happy_before"] = round(before, 2)
    metrics["happy_after"] = round(touched["happy"], 2)
    assert touched["happy"] > before and touched["bites"] == 0, touched

    page.reload()
    wait_for_cat(page)
    metrics["warning_sequence"] = capture_warnings(page, animal, config[animal], report)
    assert page.evaluate("window.__test.state().bites") == 1

    page.reload()
    wait_for_cat(page)
    page.evaluate("window.__test.flip(true)")
    page.wait_for_timeout(1200)
    report.capture(page, animal, "belly")
    assert page.evaluate("window.__test.state().F") > 0.98


@pytest.mark.parametrize("animal", NINE_ANIMALS)
@pytest.mark.parametrize("mobile", [False, True], ids=["desktop", "mobile"])
def test_shape_bounds(animal, mobile, new_page, offline_url, report):
    page = new_page(mobile=mobile)
    page.goto(f"{offline_url}?test=1")
    wait_for_cat(page)
    select_animal(page, animal)
    device = "mobile" if mobile else "desktop"

    for key, name, expected in (
        ("Home", "small", ("0.75", "-0.15", "-0.08")),
        ("End", "large", ("1.3", "0.25", "0.12")),
    ):
        page.locator("#shp").click()
        for slider, value in zip(("size", "fat", "len"), expected):
            control = page.locator(f"#s-{slider}")
            control.press(key)
            expect(control).to_have_value(value)
        page.locator("#shp").click()
        page.mouse.move(0, 0)
        page.wait_for_timeout(850)
        report.capture(page, animal, f"{device}-{name}")

        encoded = page.evaluate("window.__test.outline()").split(",", 1)[1]
        with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
            bounds = image.getchannel("A").point(lambda alpha: 255 if alpha >= 24 else 0).getbbox()
            width, height = image.size
        assert bounds is not None
        left, top, right, bottom = bounds
        report.metrics[animal][f"{device}_{name}_alpha_bounds"] = [left, top, right, bottom, width, height]
        assert 0 < left < right < width and 0 < top < bottom < height, (bounds, width, height)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_day_night_persists_without_test_hooks(new_page, offline_url):
    page = new_page()
    page.goto(offline_url)
    wait_for_cat(page)
    assert page.evaluate("typeof window.__test === 'undefined' && typeof window.__view === 'undefined'")
    theme = page.locator("html")
    expect(theme).to_have_attribute("data-theme", "light")
    page.locator("#thm").click()
    expect(theme).to_have_attribute("data-theme", "dark")
    page.reload()
    wait_for_cat(page)
    expect(theme).to_have_attribute("data-theme", "dark")
    page.locator("#thm").click()
    expect(theme).to_have_attribute("data-theme", "light")
    page.goto(f"{offline_url}?test=0")
    wait_for_cat(page)
    expect(theme).to_have_attribute("data-theme", "light")
    assert page.evaluate("typeof window.__test === 'undefined'")
