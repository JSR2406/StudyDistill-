"""Real Chromium acceptance against built Next app; no external/provider calls."""
import json, os, shutil, subprocess, time, urllib.request
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
ORIGIN="http://127.0.0.1:4178"
FIXTURE={"summary":"Fictional notes about photosynthesis.","keyPoints":["Plants use light."],"formulas":[],"examQuestions":["What is the role of light?"]}
def check(browser,width,reduced):
    ctx=browser.new_context(viewport={"width":width,"height":900},reduced_motion=reduced,service_workers="block")
    calls=[];blocked=[]
    def route_handler(route):
        req=route.request; u=urlsplit(req.url)
        if f"{u.scheme}://{u.netloc}"!=ORIGIN:
            blocked.append(u.netloc);return route.abort()
        if u.path=="/api/summarize/text":
            body=req.post_data_json;calls.append((u.path,body));assert body["text"]=="Synthetic study notes"
            return route.fulfill(status=200,content_type="application/json",body=json.dumps(FIXTURE))
        if u.path=="/api/qa":
            body=req.post_data_json;calls.append((u.path,body));assert body["question"]=="Explain light"
            assert body["mode"]=="paper" and "Fictional notes" in body["context"]
            return route.fulfill(status=200,content_type="application/json",body='{"answer":"Synthetic answer."}')
        if u.path=="/api/summarize/url":
            calls.append((u.path,req.post_data_json))
            return route.fulfill(status=422,content_type="application/json",body='{"error":"Could not extract the source."}')
        # No other post may reach the server except the explicitly disabled research endpoint.
        if req.method not in ("GET","HEAD") and u.path!="/api/research":
            blocked.append(u.path);return route.abort()
        return route.continue_()
    ctx.route("**/*",route_handler)
    page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    try:
        page.goto(ORIGIN)
        expect(page.get_by_role("heading",name="Make sense of what you read.")).to_be_visible()
        expect(page.get_by_role("button",name="Generate study notes")).to_be_disabled()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert page.locator(".studio-brand img").evaluate("e=>e.complete && e.naturalWidth>0")
        if reduced=="reduce": assert page.locator(".workbench-card").evaluate("e=>getComputedStyle(e).animationName")=="none"
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement.textContent").strip()=="Skip to workspace"
        page.locator('input[type=file]').set_input_files({"name":"notes.pdf","mimeType":"application/pdf","buffer":b"%PDF-1.4 synthetic"})
        expect(page.get_by_text("notes.pdf",exact=True)).to_be_visible()
        page.get_by_role("button",name="Remove",exact=True).click()
        expect(page.get_by_role("button",name="Generate study notes")).to_be_disabled()
        page.get_by_role("button",name="Paste notes").click()
        page.get_by_label("Your notes").fill("Synthetic study notes")
        page.get_by_role("button",name="Research paper").click()
        page.get_by_role("button",name="Generate study notes").click()
        expect(page.get_by_role("heading",name="Study notes prepared")).to_be_visible()
        expect(page.get_by_text("Fictional notes about photosynthesis.")).to_be_visible()
        expect(page.get_by_text("No formulas identified.")).to_be_visible()
        assert calls[0][1]["mode"]=="paper"
        page.get_by_label("Your question").fill("Explain light")
        page.get_by_role("button",name="Ask",exact=True).click()
        expect(page.get_by_text("Synthetic answer.")).to_be_visible()
        page.get_by_role("button",name="Start new notes").click()
        page.get_by_role("button",name="Web link").click()
        page.get_by_label("Public URL").fill("https://example.invalid/fixture")
        page.get_by_role("button",name="Generate study notes").click()
        expect(page.locator(".studio-error[role=alert]")).to_contain_text("Could not extract the source")
        expect(page.get_by_label("Public URL")).to_have_value("https://example.invalid/fixture")
        page.get_by_role("link",name="Deep research",exact=True).click()
        expect(page.get_by_role("heading",name="Ask better research questions.")).to_be_visible()
        page.get_by_label("Research topic").fill("Fictional source question")
        page.get_by_role("button",name="Start research").click()
        expect(page.locator(".studio-error[role=alert]")).to_contain_text("Provider-backed research is disabled")
        expect(page.get_by_role("status")).to_contain_text("Not complete")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert not errors,errors
        assert not blocked,blocked
        print(f"PASS: {width}px {reduced}: PDF selection/removal, synthetic notes and QA, URL error preserving input, actual disabled research response, no overflow or provider calls")
    finally:ctx.close()

if __name__=="__main__":
    browser_path=os.getenv("BROWSER_EXECUTABLE") or shutil.which("google-chrome") or shutil.which("chromium")
    if not browser_path:raise SystemExit("Existing Chromium executable required.")
    env=dict(os.environ)
    # Unset actual credentials and enforce research off.
    env["STUDYDISTILL_ENABLE_RESEARCH"]="0"
    for key in ("OPENAI_API_KEY","OPENROUTER_API_KEY","GEMINI_API_KEY","GOOGLE_API_KEY","LANGSMITH_API_KEY"):
        env.pop(key,None)
    server=subprocess.Popen(["npm","run","start","--","--hostname","127.0.0.1","--port","4178"],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(120):
            try:
                with urllib.request.urlopen(ORIGIN,timeout=1):break
            except OSError:time.sleep(.25)
        else:raise RuntimeError("Local app did not start")
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=browser_path,headless=True,args=["--disable-background-networking","--disable-component-update","--disable-sync","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            try:
                check(browser,1440,"no-preference")
                check(browser,390,"reduce")
            finally:browser.close()
    finally:
        server.terminate()
        try:server.wait(timeout=5)
        except subprocess.TimeoutExpired:server.kill()
