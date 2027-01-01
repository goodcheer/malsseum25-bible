#!/usr/bin/env python3
"""
Pre-deploy Mobile Device Simulation & Layout Clipping Verifier for 말씀25.

Emulates 5 real mobile device viewports (320px compact up to 412px Pixel)
with Chromium mobile viewport scaling enabled (matching Android WebView) and
asserts zero horizontal overflow, zero Blink viewport zoom-out, zero clipped
controls/buttons, and exact SplitWebView header/dock/drawer seams.

Usage:
  python3 scripts/verify-mobile-layout.py
  python3 scripts/verify-mobile-layout.py --screenshots /tmp/layout-shots
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

DEVICES = [
    ("compact_320", 320, 690, 3.0),
    ("galaxy_s24_360", 360, 780, 3.0),
    ("iphone_se_375", 375, 667, 2.0),
    ("iphone_15_390", 390, 844, 3.0),
    ("pixel_7_412", 412, 915, 2.625),
]

PORT = 18769


def wait_for_server(url: str, timeout_s: float = 10.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.15)
    raise RuntimeError(f"Local server did not start within {timeout_s}s at {url}")


def audit_screen(page, expected_w: int, expected_h: int, label: str, selectors: list[str]) -> list[str]:
    result = page.evaluate(
        """({ expectedW, expectedH, selectors }) => {
            const issues = [];
            if (window.innerWidth !== expectedW) {
                issues.push(`layout viewport expanded: innerWidth=${window.innerWidth} != ${expectedW}`);
            }
            const docW = document.documentElement.scrollWidth;
            if (docW > expectedW) {
                issues.push(`horizontal overflow: documentElement.scrollWidth=${docW} > ${expectedW}`);
            }
            const bodyW = document.body.scrollWidth;
            if (bodyW > expectedW) {
                issues.push(`body horizontal overflow: body.scrollWidth=${bodyW} > ${expectedW}`);
            }
            for (const sel of selectors) {
                const nodes = Array.from(document.querySelectorAll(sel));
                for (const el of nodes) {
                    const style = window.getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
                    const r = el.getBoundingClientRect();
                    if (r.width === 0 || r.height === 0) continue;
                    const tag = `${sel}${el.id ? '#' + el.id : ''}`;
                    if (r.left < -1) {
                        issues.push(`clipped left (${Math.round(r.left)}px): ${tag}`);
                    }
                    if (r.right > expectedW + 1) {
                        issues.push(`clipped right (${Math.round(r.right)}px > ${expectedW}px): ${tag}`);
                    }
                    if (r.top < -1) {
                        issues.push(`clipped top (${Math.round(r.top)}px): ${tag}`);
                    }
                    if (r.bottom > expectedH + 1 && style.position === 'fixed') {
                        issues.push(`fixed clipped bottom (${Math.round(r.bottom)}px > ${expectedH}px): ${tag}`);
                    }
                }
            }
            return issues;
        }""",
        {"expectedW": expected_w, "expectedH": expected_h, "selectors": selectors},
    )
    return [f"[{label}] {msg}" for msg in result]


def run_suite(shot_dir: Path | None) -> int:
    repo_root = Path(__file__).resolve().parent.parent
    env = os.environ.copy()
    env["PORT"] = str(PORT)
    server = subprocess.Popen(
        ["node", "server.js"],
        cwd=str(repo_root),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    failures: list[str] = []
    try:
        wait_for_server(f"http://127.0.0.1:{PORT}/api/health")

        with sync_playwright() as p:
            browser = p.chromium.launch()
            for dev_name, w, h, dpr in DEVICES:
                context = browser.new_context(
                    viewport={"width": w, "height": h},
                    device_scale_factor=dpr,
                    is_mobile=True,
                    has_touch=True,
                    user_agent="Mozilla/5.0 (Linux; Android 15; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
                )
                page = context.new_page()
                page.goto(f"http://localhost:{PORT}/", wait_until="domcontentloaded")
                page.wait_for_timeout(350)

                # 1) Logged-in Admin Shell + Worship List + Bottom Nav
                page.evaluate(
                    """() => {
                        const qs = document.getElementById('btn-quick-search');
                        const guide = document.getElementById('btn-open-guide');
                        if (qs) qs.style.display = '';
                        if (guide) guide.style.display = '';
                        const authHost = document.getElementById('auth-controls');
                        if (authHost) {
                            authHost.innerHTML = '<span class="role-pill"><span class="dot" style="background:var(--accent);"></span>관리자</span><button class="btn btn-sm btn-ghost" id="btn-sign-out" type="button">로그아웃</button>';
                        }
                        const bottomNav = document.getElementById('bottom-nav');
                        if (bottomNav) {
                            bottomNav.style.setProperty('--nav-cols', '6');
                            bottomNav.innerHTML = ['성경','검색','북마크','예배','찬송','관리']
                                .map((lbl, i) => `<button type="button" class="bnav-btn ${i===3?'active':''}"><span>${lbl}</span></button>`)
                                .join('');
                        }
                        const root = document.getElementById('app-root');
                        if (root) {
                            root.innerHTML = `
                              <div class="reading-col stack-md">
                                <div class="toolbar">
                                  <div class="inline-row"><h1 style="font-size:18px;font-weight:600;">가정예배지</h1><span class="soft">24</span></div>
                                  <div class="inline-row" style="gap:4px;">
                                    <button type="button" class="btn btn-sm btn-ghost">성경</button>
                                    <button type="button" class="btn btn-sm btn-ghost">찬송</button>
                                  </div>
                                </div>
                                <div class="stack-sm">
                                  <div class="search-field"><input class="input" placeholder="제목, 교회, 도메인 검색" /></div>
                                  <div class="segmented">
                                    <button type="button" class="active">전체</button>
                                    <button type="button">예장합동</button>
                                    <button type="button">예장통합</button>
                                    <button type="button">기침</button>
                                    <button type="button">기성</button>
                                    <button type="button">기타</button>
                                  </div>
                                  <div class="list-stack">
                                    <div class="list-row worship-row">
                                      <a class="worship-row-link" href="#">
                                        <div class="list-row-title worship-title">[가정예배 365-1월 1일] 부르심에 응답하는 가정과 새해의 소망</div>
                                        <div class="list-row-meta">가정예배 자료 · example.org · 초교파 · 2027-01-01</div>
                                      </a>
                                      <div class="list-row-actions worship-row-actions">
                                        <button type="button" class="icon-btn">S</button>
                                        <button type="button" class="icon-btn">B</button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            `;
                        }
                    }"""
                )
                failures.extend(
                    audit_screen(
                        page, w, h, f"{dev_name}:shell",
                        [".app-header", ".header-inner", ".brand", ".header-actions button", "#auth-controls button", ".bottom-nav", ".bnav-btn", ".worship-row"],
                    )
                )
                if shot_dir and dev_name in ("compact_320", "galaxy_s24_360"):
                    page.screenshot(path=str(shot_dir / f"{dev_name}_1_shell.png"))

                # 2) External Worship Viewer (Native SplitWebView Shell)
                page.evaluate(
                    """() => {
                        const extRoot = document.getElementById('external-viewer-root');
                        extRoot.innerHTML = `
                          <div class="ext-viewer-overlay" role="dialog" aria-modal="true">
                            <header class="ext-viewer-head">
                              <button type="button" class="icon-btn" id="btn-ext-back">&lt;</button>
                              <div class="ext-viewer-titles">
                                <div class="ext-viewer-title">[가정예배 365-1월 1일] 부르심에 응답하는 가정</div>
                                <div class="ext-viewer-sub">가정예배 원문 · example.org</div>
                              </div>
                              <div class="inline-row" style="gap:4px;flex-shrink:0;">
                                <a class="btn btn-sm btn-ghost" id="btn-ext-orig" href="#">원문 ↗</a>
                              </div>
                            </header>
                            <div class="ext-viewer-body">
                              <div class="ext-viewer-native-placeholder"><span>네이티브 분할 웹뷰 영역 (여백/겹침 0px)</span></div>
                            </div>
                            <footer class="ext-viewer-dock">
                              <button type="button" class="btn ext-viewer-dock-btn ext-dock-primary" id="btn-dock-bible"><span>고린도전서 1:1~3</span></button>
                              <button type="button" class="btn ext-viewer-dock-btn ext-dock-primary" id="btn-dock-hymn"><span>찬송 528장</span></button>
                              <button type="button" class="btn btn-ghost ext-viewer-dock-btn ext-dock-secondary" id="btn-dock-session"><span>예배지</span></button>
                            </footer>
                          </div>
                        `;
                    }"""
                )
                failures.extend(
                    audit_screen(
                        page, w, h, f"{dev_name}:ext_viewer",
                        [
                            ".ext-viewer-overlay", ".ext-viewer-head", "#btn-ext-back", "#btn-ext-orig",
                            ".ext-viewer-dock", "#btn-dock-bible", "#btn-dock-hymn", "#btn-dock-session",
                        ],
                    )
                )
                seam = page.evaluate(
                    """(expectedH) => {
                        const head = document.querySelector('.ext-viewer-head').getBoundingClientRect();
                        const body = document.querySelector('.ext-viewer-body').getBoundingClientRect();
                        const dock = document.querySelector('.ext-viewer-dock').getBoundingClientRect();
                        const gaps = [];
                        if (Math.abs(head.bottom - body.top) > 1) gaps.push(`head/body gap=${Math.round(body.top - head.bottom)}`);
                        if (Math.abs(body.bottom - dock.top) > 1) gaps.push(`body/dock gap=${Math.round(dock.top - body.bottom)}`);
                        if (Math.abs(dock.bottom - expectedH) > 1) gaps.push(`dock bottom=${Math.round(dock.bottom)} != ${expectedH}`);
                        return gaps;
                    }""",
                    h,
                )
                failures.extend([f"[{dev_name}:ext_viewer_seam] {g}" for g in seam])
                if shot_dir and dev_name in ("compact_320", "galaxy_s24_360"):
                    page.screenshot(path=str(shot_dir / f"{dev_name}_2_ext_viewer.png"))

                # 3) Companion Drawer (Bible mode) over External Viewer
                page.evaluate(
                    """() => {
                        const compRoot = document.getElementById('companion-drawer-root');
                        compRoot.innerHTML = `
                          <div class="companion-backdrop native-split" id="companion-backdrop"></div>
                          <aside class="companion-drawer" role="dialog" aria-label="빠른 성경 · 찬송">
                            <div class="companion-head">
                              <div class="segmented" role="tablist">
                                <button type="button" class="active">성경</button>
                                <button type="button">찬송</button>
                              </div>
                              <button type="button" class="icon-btn" id="btn-comp-close">✕</button>
                            </div>
                            <div class="companion-body">
                              <div class="stack-sm">
                                <form id="companion-bible-jump" class="inline-row" style="gap:6px;min-width:0;">
                                  <input class="input" id="companion-bible-input" placeholder="구절 이동 (예: 요 1:1~14, 시 23)" style="flex:1;min-width:0;height:34px;font-size:13px;" />
                                  <button type="submit" class="btn btn-sm btn-primary" id="btn-comp-jump" style="flex-shrink:0;">이동</button>
                                </form>
                                <div class="pill-row" style="gap:5px;">
                                  <button type="button" class="chip active">고린도전서 1:1~3</button>
                                  <button type="button" class="chip">요한복음 10:27</button>
                                </div>
                                <div class="between" style="gap:8px;flex-wrap:wrap;">
                                  <div class="inline-row" style="gap:6px;"><strong style="font-size:14px;">고린도전서 1장</strong><span class="badge-subtle">1~3절</span></div>
                                  <div class="inline-row" style="gap:4px;"><button type="button" class="btn btn-sm btn-ghost">장 전체</button><button type="button" class="icon-btn">&lt;</button><button type="button" class="icon-btn">&gt;</button></div>
                                </div>
                                <div class="companion-verses">
                                  <p class="scripture-font companion-verse"><span class="verse-num">1</span>하나님의 뜻을 따라 그리스도 예수의 사도로 부르심을 입은 바울과 및 형제 소스데네는</p>
                                  <p class="scripture-font companion-verse"><span class="verse-num">2</span>고린도에 있는 하나님의 교회 곧 그리스도 예수 안에서 거룩하여지고 성도라 부르심을 입은 자들과 또 각처에서 우리의 주 곧 저희와 우리의 주 되신 예수 그리스도의 이름을 부르는 모든 자들에게</p>
                                </div>
                              </div>
                            </div>
                          </aside>
                        `;
                    }"""
                )
                failures.extend(
                    audit_screen(
                        page, w, h, f"{dev_name}:companion_bible",
                        [
                            ".companion-drawer", ".companion-head", "#btn-comp-close",
                            "#companion-bible-input", "#btn-comp-jump", ".companion-verse",
                        ],
                    )
                )
                if shot_dir and dev_name in ("compact_320", "galaxy_s24_360"):
                    page.screenshot(path=str(shot_dir / f"{dev_name}_3_companion_bible.png"))

                # 4) Companion Drawer (Hymn mode)
                page.evaluate(
                    """() => {
                        const body = document.querySelector('.companion-body');
                        body.innerHTML = `
                          <div class="stack-sm">
                            <div class="search-field">
                              <input class="input" id="companion-hymn-input" placeholder="찬송가 장수 또는 제목 검색 (예: 305)" style="height:34px;font-size:13px;" />
                            </div>
                            <div class="pill-row" style="gap:5px;">
                              <button type="button" class="chip active">528장 예수가 우리를 부르는 소리</button>
                            </div>
                            <div class="between" style="gap:8px;flex-wrap:wrap;">
                              <div><strong style="font-size:14.5px;">528장 예수가 우리를 부르는 소리</strong><div class="soft" style="font-size:12px;">부르심과 영접 · 통일 318장</div></div>
                              <div class="inline-row" style="gap:4px;">
                                <a class="btn btn-sm btn-ghost" href="#">찬송가공회 ↗</a>
                                <a class="btn btn-sm btn-ghost" href="#">검색 ↗</a>
                              </div>
                            </div>
                            <div class="yt-embed-wrap"></div>
                          </div>
                        `;
                    }"""
                )
                failures.extend(
                    audit_screen(
                        page, w, h, f"{dev_name}:companion_hymn",
                        [".companion-drawer", "#companion-hymn-input", ".yt-embed-wrap", ".companion-body a"],
                    )
                )
                if shot_dir and dev_name == "galaxy_s24_360":
                    page.screenshot(path=str(shot_dir / f"{dev_name}_4_companion_hymn.png"))

                print(f"✓ {dev_name} ({w}x{h} @{dpr}x) checked")
                context.close()
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    if failures:
        print("\nLAYOUT CLIPPING / OVERFLOW FAILURES:", file=sys.stderr)
        for f in failures:
            print(f"  ✗ {f}", file=sys.stderr)
        return 1
    print(f"\nALL {len(DEVICES)} MOBILE DEVICE PROFILES PASSED WITH 0 CLIPPING & 0 OVERFLOW!")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify 말씀25 mobile layout across simulated devices")
    parser.add_argument("--screenshots", type=Path, default=None, help="Directory to save verification screenshots")
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    return run_suite(args.screenshots)


if __name__ == "__main__":
    raise SystemExit(main())
