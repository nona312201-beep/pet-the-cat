"""在固定 viewport、瀏覽器時鐘及字型條件下比對 v2.1.0 的 83 張靜止畫面。"""

import io
import json
from pathlib import Path

import numpy as np
import pytest
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / "tests" / "baseline" / "v2.1.0"
ANIMALS = ("orange", "tabby", "black", "tux", "calico", "puma", "tiger", "serval", "leopard")
HEADS = ("head_side", "head_front_tilt", "head_side_squint", "head_side_angry", "head_bite_back")
VIEWPORT = {"width": 1280, "height": 800}
FIXED_FRAMES = """
(() => {
    localStorage.clear();
    localStorage.setItem('pet-story-mode', 'free');
    localStorage.setItem('pet-story-v1', '{"stars": {"1-1": 1, "1-2": 1, "1-3": 1, "1-4": 1, "1-5": 1, "2-1": 1, "2-2": 1, "2-3": 1, "2-4": 1, "3-1": 1}, "chapters": {"1": 1, "2": 1, "3": 1}, "ended": true, "intro": true}');
    let now = 0, nextId = 0;
    const frames = new Map();
    Object.defineProperty(performance, 'now', {value: () => now});
    window.requestAnimationFrame = callback => {
        frames.set(++nextId, callback);
        return nextId;
    };
    window.cancelAnimationFrame = id => frames.delete(id);
    window.advanceFrames = milliseconds => {
        const end = now + milliseconds;
        while (now < end) {
            const callbacks = [...frames.values()];
            frames.clear();
            now = Math.min(now + 16, end);
            for (const callback of callbacks) callback(now);
        }
    };
})();
"""


def advance(page, milliseconds):
    page.evaluate("ms => window.advanceFrames(ms)", milliseconds)


@pytest.fixture(scope="session")
def visual_results():
    results = {}
    yield results
    path = ROOT / "tests" / "report" / "baseline.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")


def load_idle(page, url, animal):
    page.goto(url)
    page.locator("#loading").wait_for(state="hidden")
    page.locator(f"[data-id='{animal}']").evaluate("(button) => button.click()")
    page.locator("#loading").wait_for(state="hidden")
    page.locator("#snd").evaluate("(button) => button.click()")
    page.mouse.move(0, 0)
    advance(page, 1000)


def set_shape(page, values):
    page.evaluate("""values => {
        for (const [id, value] of Object.entries(values)) {
            const input = document.getElementById('s-' + id);
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
        }
    }""", values)
    advance(page, 1200)


def frames(page, url, animal):
    load_idle(page, url, animal)
    page.evaluate("window.__test.freeze(true)")
    yield "idle"
    for head in HEADS:
        page.evaluate("head => window.__test.setHead(head)", head)
        advance(page, 32)
        yield head

    if animal == "orange":
        page.evaluate("window.__test.setHead('head_side')")
        advance(page, 32)
        yield "day"
        page.locator("#thm").evaluate("(button) => button.click()")
        advance(page, 32)
        yield "night"

    load_idle(page, url, animal)
    page.evaluate("window.__test.flip(true)")
    advance(page, 1200)
    page.evaluate("window.__test.freeze(true)")
    yield "belly"

    for label, values in (
        ("small", {"size": 0.75, "fat": -0.15, "len": -0.08}),
        ("large", {"size": 1.3, "fat": 0.25, "len": 0.12}),
    ):
        load_idle(page, url, animal)
        set_shape(page, values)
        page.evaluate("window.__test.freeze(true)")
        yield label


def changed_regions(mask):
    changed = set(zip(*mask.nonzero()))
    largest = (0, 0)
    while changed:
        start = changed.pop()
        queue = [start]
        top = bottom = start[0]
        left = right = start[1]
        for y, x in queue:
            top, bottom = min(top, y), max(bottom, y)
            left, right = min(left, x), max(right, x)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    point = (y + dy, x + dx)
                    if point in changed:
                        changed.remove(point)
                        queue.append(point)
        largest = (max(largest[0], right - left + 1), max(largest[1], bottom - top + 1))
    return tuple(int(value) for value in largest)


def compare_png(reference, captured):
    with Image.open(reference) as expected, Image.open(io.BytesIO(captured)) as actual:
        assert expected.size == actual.size, (expected.size, actual.size)
        pixels = np.asarray(actual.convert("RGB"), dtype=np.int16)
        baseline = np.asarray(expected.convert("RGB"), dtype=np.int16)
    delta = np.abs(pixels - baseline)
    return float(delta.mean()) / 255, changed_regions(delta.any(axis=2))


@pytest.mark.parametrize("animal", ANIMALS)
def test_visual_baseline(animal, new_page, offline_url, visual_results, pytestconfig):
    record = pytestconfig.getoption("--record-baseline")
    page = new_page(viewport=VIEWPORT)
    page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(body="", content_type="text/css"))
    page.add_init_script(FIXED_FRAMES)

    failures = []
    for label in frames(page, offline_url + "?test=1", animal):
        path = BASELINE / animal / f"{label}.png"
        screenshot = page.screenshot(animations="disabled", caret="hide", scale="css")
        if record:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(screenshot)
            continue
        average, region = compare_png(path, screenshot)
        visual_results[f"{animal}/{label}"] = {
            "mean_difference": average,
            "max_region": region,
        }
        if average >= 0.5 / 255 or max(region) > 4:
            failures.append((label, average, region))
            output = ROOT / "tests" / "report" / "baseline-differences" / animal / path.name
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(screenshot)
    assert not failures, failures
