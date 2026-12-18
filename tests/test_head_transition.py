import json
from itertools import permutations

import pytest

from test_baseline import ANIMALS, FIXED_FRAMES, HEADS, ROOT, VIEWPORT, advance, load_idle


SAMPLE_WEIGHTS = """
({before, after, offset}) => {
    const hooks = window.__test;
    hooks.freeze(true);
    hooks.setHead(before);
    hooks.step();
    hooks.setHead(after, true);
    hooks.step();
    const frames = [];
    let elapsed = 0;
    for (let index = 0; index <= 19; index++) {
        frames.push({ms: elapsed*1000, weights: hooks.headWeights()});
        if (hooks.state().headFraction === 1) return frames;
        const dt = index === 0 && offset ? offset : 1/60;
        hooks.step(1, dt);
        elapsed += dt;
    }
    throw new Error('超過 300 毫秒仍未完成表情切換。');
}
"""


@pytest.fixture(scope="session")
def blend_results():
    results = {}
    yield results
    path = ROOT / "tests" / "report" / "head_weights.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")


def open_scene(new_page, offline_url, animal):
    page = new_page(viewport=VIEWPORT)
    page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(body="", content_type="text/css"))
    page.add_init_script(FIXED_FRAMES)
    load_idle(page, offline_url + "?test=1", animal)
    page.evaluate("window.__test.freeze(true)")
    return page


@pytest.mark.parametrize("animal", ANIMALS)
def test_transition_weight_window(animal, new_page, offline_url, blend_results):
    page = open_scene(new_page, offline_url, animal)
    results = {}
    blend_results[animal] = results
    for before, after in permutations(HEADS, 2):
        offsets = {}
        results[f"{before}→{after}"] = offsets
        for label, offset in (("60fps", 0), ("offset_8_33_ms", 1/120)):
            frames = page.evaluate(SAMPLE_WEIGHTS, {"before": before, "after": after, "offset": offset})
            weights = [list(frame["weights"].values()) for frame in frames]
            significant = sum(sum(0.15 <= value <= 0.85 for value in row) >= 2 for row in weights)
            mixed = sum(sum(value > 0 for value in row) >= 2 for row in weights)
            offsets[label] = {"mixed": mixed, "significant": significant, "frames": frames}
            assert all(sum(row) == pytest.approx(1) for row in weights), (animal, before, after, label)
            assert significant <= 3 and mixed <= 3, (animal, before, after, label, mixed, significant)
            assert frames[0]["weights"] == {before: 1}
            assert frames[-1]["weights"] == {after: 1}
            assert frames[-1]["ms"] <= 300
            if animal != "orange" and {before, after} == {"head_side", "head_side_squint"}:
                assert significant > 0
            else:
                assert mixed == 0


@pytest.mark.parametrize("animal", ANIMALS)
def test_transition_interrupt_keeps_last_drawn_frame(animal, new_page, offline_url):
    page = open_scene(new_page, offline_url, animal)
    page.evaluate("""() => {
        const hooks = window.__test;
        hooks.setHead('head_side');
        hooks.step();
        hooks.setHead('head_side_squint', true);
        hooks.step();
        hooks.step(1, .125);
    }""")
    last_weights = page.evaluate("window.__test.headWeights()")
    if animal == "orange":
        assert last_weights == {"head_side_squint": 1}
    else:
        assert last_weights == pytest.approx({"head_side": .5, "head_side_squint": .5})
    previous = page.evaluate("window.__test.headLayer()")
    page.evaluate("window.__test.setHead('head_bite_back', true)")
    advance(page, 16)
    assert page.evaluate("window.__test.state().headFraction") == 0
    assert page.evaluate("window.__test.headWeights()") == last_weights
    assert page.evaluate("window.__test.headLayer()") == previous
    page.evaluate("window.__test.step()")
    assert len(page.evaluate("window.__test.headWeights()")) == 1
    page.evaluate("window.__test.step(14)")
    assert page.evaluate("window.__test.state().headFraction") == 1
    assert page.evaluate("window.__test.headWeights()") == {"head_bite_back": 1}
