"""背景音樂：互動後開始、依場合換曲、可關閉，以及放入錄好的曲子時改用檔案。"""

import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parents[1]
# build/audio/ 有錄好的曲子時，建置會內嵌它們，封面與地圖播的是檔案而不是合成音樂。
RECORDED = {p.stem for p in (ROOT / "build" / "audio").glob("*.mp3")} if (ROOT / "build" / "audio").is_dir() else set()
ALL = {"stars": {lv: 1 for lv in ("1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-3", "2-4", "3-1")}, "chapters": {"1": 1, "2": 1, "3": 1}, "intro": True}


def open_page(new_page, url):
    page = new_page(story=True)
    page.add_init_script(f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('pet-story-mode','story'); localStorage.setItem('pet-story-v1', {json.dumps(json.dumps(ALL))}); sessionStorage.setItem('s','1'); }}")
    page.goto(url + "?test=1")
    page.wait_for_function("window.__test && !document.getElementById('loading')")
    return page


def music(page):
    return page.evaluate("window.__test.music.state()")


def test_music_follows_the_story(new_page, offline_url):
    page = open_page(new_page, offline_url)
    assert music(page)["track"] is None
    page.locator(".cover .cstart").click()
    page.wait_for_function("window.__test.music.state().track === 'title'")
    page.wait_for_timeout(500)
    state = music(page)
    assert state["source"] == ("file" if "title" in RECORDED else "synth"), state
    assert sorted(state["files"]) == sorted(RECORDED)
    for level, track in (("1-1", "town"), ("1-3", "night"), ("2-1", "reserve")):
        page.evaluate("id => window.__test.story.start(id)", level)
        page.wait_for_function("['intro','chapter'].includes(window.__test.story.state().phase)")
        page.wait_for_function("t => window.__test.music.state().track === t", arg=track)
        page.evaluate("window.__test.story.toMap()")
        page.wait_for_function("window.__test.music.state().track === 'title'")


def test_music_can_be_switched_off(new_page, offline_url):
    page = open_page(new_page, offline_url)
    page.locator(".cover .cstart").click()
    page.wait_for_function("window.__test.music.state().track === 'title'")
    page.locator("#shp").click()
    button = page.locator("#musicBtn")
    button.click()
    expect(button).to_have_attribute("aria-pressed", "false")
    assert music(page)["on"] is False and music(page)["track"] is None
    page.reload()
    page.wait_for_function("!document.getElementById('loading')")
    page.locator(".cover .cstart").click()
    page.wait_for_timeout(300)
    assert music(page)["on"] is False and music(page)["track"] is None


@pytest.mark.parametrize("track", ["title", "town", "reserve", "night"])
def test_each_track_renders_without_clipping(track, new_page, offline_url):
    page = new_page()
    page.goto(offline_url + "?test=1")
    page.wait_for_function("window.__test")
    left, right = page.evaluate(f"window.__test.music.render('{track}', 12, 16000)")
    audio = np.array([left, right])
    assert 0.05 < np.abs(audio).max() < 0.95
    assert np.sqrt((audio ** 2).mean()) > 0.005


def test_recorded_track_replaces_synth(new_page, tmp_path):
    audio = tmp_path / "audio"
    audio.mkdir()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=3",
                    "-b:a", "64k", str(audio / "town.mp3")], check=True)
    (audio / "loops.json").write_text('{"town": [0.5, 2.5]}', encoding="utf-8")
    output = tmp_path / "web" / "index.html"
    env = dict(os.environ, PET_AUDIO_DIR=str(audio))
    result = subprocess.run([sys.executable, str(ROOT / "tools" / "build.py"), "--output", str(output)],
                            check=True, env=env, capture_output=True, text=True, encoding="utf-8")
    assert "town.mp3" in result.stdout
    page = open_page(new_page, output.as_uri())
    assert music(page)["files"] == ["town"]
    page.locator(".cover .cstart").click()
    page.evaluate("window.__test.story.start('1-2')")
    page.wait_for_function("window.__test.music.state().track === 'town'")
    page.wait_for_timeout(400)
    assert music(page)["source"] == "file"
