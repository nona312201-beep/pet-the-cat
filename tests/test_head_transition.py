import pytest

from test_baseline import ANIMALS, FIXED_FRAMES, VIEWPORT, advance, load_idle


@pytest.mark.parametrize("animal", ANIMALS)
def test_transition_duration_and_interrupt(animal, new_page, offline_url):
    page = new_page(viewport=VIEWPORT)
    page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(body="", content_type="text/css"))
    page.add_init_script(FIXED_FRAMES)
    load_idle(page, offline_url + "?test=1", animal)
    page.evaluate("""() => {
        const hooks = window.__test;
        hooks.freeze(true);
        hooks.setHead('head_side');
        hooks.step();
        hooks.setHead('head_side_angry', true);
        hooks.step();
    }""")
    assert page.evaluate("window.__test.state().headFraction") == 0
    page.evaluate("window.__test.step(7)")
    fraction = page.evaluate("window.__test.state().headFraction")
    assert 0 < fraction < 1
    before = page.evaluate("window.__test.headLayer()")
    page.evaluate("window.__test.setHead('head_bite_back', true)")
    advance(page, 16)
    assert page.evaluate("window.__test.state().head") == "head_bite_back"
    assert page.evaluate("window.__test.state().headFraction") == 0
    assert page.evaluate("window.__test.headLayer()") == before
    page.evaluate("window.__test.step(15)")
    assert page.evaluate("window.__test.state().headFraction") == 1
