import pytest

from test_baseline import ANIMALS


@pytest.mark.parametrize("animal", ANIMALS)
def test_belly_landmarks_with_mouse(animal, config, new_page, offline_url):
    page = new_page(viewport={"width": 1280, "height": 800})
    page.goto(offline_url + "?test=1")
    page.locator("#loading").wait_for(state="hidden")
    page.locator(f"[data-id='{animal}']").click()
    page.locator("#loading").wait_for(state="hidden")
    stage = page.locator("#stage")
    stage.scroll_into_view_if_needed()
    page.mouse.move(0, 0)
    page.evaluate("window.__test.freeze(true); window.__test.flip(true); window.__test.step(72)")
    assert page.evaluate("window.__test.state().F") > .995

    belly = config[animal]["belly"]
    points = [
        *[("paw", x, y) for x, y in belly["paws"]],
        ("head", *belly["head"]),
        ("tail", belly["tailX"] + 210, belly["cy"]),
        ("belly", (belly["head"][0] + belly["tailX"]) // 2, belly["cy"]),
    ]
    for expected, x, y in points:
        view = page.evaluate("window.__test.view()")
        rect = stage.bounding_box()
        page.mouse.click(rect["x"] + view["ox"] + view["s"] * x,
                         rect["y"] + view["oy"] + view["s"] * y)
        page.evaluate("window.__test.step()")
        assert page.evaluate("window.__test.state().zone") == expected, (animal, x, y, expected)
