import pytest
from playwright.sync_api import expect


WATCH_HAND = """
(() => {
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    window.handDraws = [];
    CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        if (this.canvas.id === 'cv' && image instanceof HTMLImageElement) {
            window.handDraws.push(this.globalAlpha);
        }
        return drawImage.apply(this, [image, ...args]);
    };
})();
"""


@pytest.mark.parametrize("mobile", [False, True], ids=["desktop", "mobile"])
def test_controls_stay_above_cat(mobile, new_page, offline_url):
    page = new_page(mobile=mobile)
    page.goto(offline_url)
    controls = page.get_by_role("group", name="遊戲控制")
    stage = page.locator("#stage")
    assert controls.bounding_box()["y"] + controls.bounding_box()["height"] <= stage.bounding_box()["y"]

    settings_button = controls.get_by_role("button", name="調整")
    settings_button.click()
    expect(settings_button).to_have_attribute("aria-expanded", "true")
    panel = page.locator("#shapeP")
    assert panel.bounding_box()["y"] + panel.bounding_box()["height"] <= stage.bounding_box()["y"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for selector in ("#shp", "#snd", "#thm", "#shapeP"):
        assert stage.locator(selector).count() == 0

    settings_button.click()
    expect(panel).to_be_hidden()
    sound = controls.get_by_role("button", name="聲音")
    sound.click()
    expect(sound).to_have_attribute("aria-pressed", "false")


def test_hand_opacity_changes_rendering_and_is_saved(new_page, offline_url):
    page = new_page()
    page.add_init_script(WATCH_HAND)
    page.goto(offline_url)
    page.locator("#loading").wait_for(state="hidden")
    settings_button = page.get_by_role("button", name="調整")
    slider = page.get_by_role("slider", name="手的透明度")

    def show_hand():
        stage = page.locator("#stage").bounding_box()
        page.mouse.move(stage["x"] + stage["width"] / 2, stage["y"] + stage["height"] / 2)

    settings_button.click()
    expect(slider).to_have_value("50")
    settings_button.click()
    show_hand()
    page.mouse.down()
    try:
        page.wait_for_function("window.handDraws.includes(0.5)")
    finally:
        page.mouse.up()

    settings_button.click()
    slider.press("Home")
    expect(page.locator("#o-hand")).to_have_text("0%")
    settings_button.click()
    page.evaluate("window.handDraws.length = 0")
    show_hand()
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    assert page.evaluate("window.handDraws.length === 0")

    settings_button.click()
    slider.press("End")
    slider.press("ArrowLeft")
    expect(page.locator("#o-hand")).to_have_text("95%")
    settings_button.click()
    page.reload()
    page.locator("#loading").wait_for(state="hidden")
    page.locator("[data-id='tiger']").click()
    page.locator("#loading").wait_for(state="hidden")
    settings_button.click()
    expect(slider).to_have_value("95")
    settings_button.click()
    show_hand()
    page.wait_for_function("window.handDraws.some(value => Math.abs(value - 0.95) < 0.001)")
