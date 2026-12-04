import math

import pytest
from playwright.sync_api import Error


def test_step_advances_only_frozen_simulation(new_page, offline_url):
    page = new_page()
    page.goto(offline_url + "?test=1")
    page.locator("#loading").wait_for(state="hidden")
    with pytest.raises(Error, match="凍結"):
        page.evaluate("window.__test.step()")

    page.evaluate("window.__test.freeze(true); window.__test.flip(true)")
    assert page.evaluate("window.__test.state().F") == 0
    page.evaluate("window.__test.step()")
    first = page.evaluate("window.__test.state().F")
    assert first == pytest.approx(1 - math.exp(-6 / 60))
    page.wait_for_timeout(100)
    assert page.evaluate("window.__test.state().F") == first

    page.evaluate("window.__test.step(9, 1/120)")
    assert page.evaluate("window.__test.state().F") == pytest.approx(1 - math.exp(-6 * (1/60 + 9/120)))
    page.goto(offline_url)
    assert page.evaluate("typeof window.__test") == "undefined"
