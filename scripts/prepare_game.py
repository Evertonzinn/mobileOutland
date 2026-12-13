"""Fetch exact upstream commit, apply Android-only adapter, rebuild offline HTML."""
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = json.loads((ROOT / "engine.lock.json").read_text(encoding="utf-8"))

def run(*args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)

def replace_once(text, before, after):
    if text.count(before) != 1:
        raise RuntimeError("Upstream adapter anchor missing or ambiguous: " + before[:100])
    return text.replace(before, after, 1)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    commit = LOCK["commit"]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Expected a full immutable Git SHA")
    if LOCK["repository"] != "https://github.com/Evertonzinn/outlandgame.git":
        raise ValueError("Unexpected engine repository")
    with tempfile.TemporaryDirectory(prefix="outland-engine-") as directory:
        engine = Path(directory)
        run("git", "init", "-q", cwd=engine)
        run("git", "remote", "add", "origin", LOCK["repository"], cwd=engine)
        run("git", "-c", "protocol.file.allow=never", "fetch", "--depth=1", "--no-tags", "origin", commit, cwd=engine)
        run("git", "checkout", "--detach", "FETCH_HEAD", cwd=engine)
        actual = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=engine, text=True).strip()
        if actual != commit:
            raise RuntimeError("Unexpected upstream SHA")
        runtime = engine / "game/runtime.js"
        text = runtime.read_text(encoding="utf-8")
        text = replace_once(text, "touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1", "touch=true")
        text = replace_once(text, "quality=touch?'medium':'high';", "quality='mobile';")
        text = replace_once(text, "antialias:true,powerPreference:'high-performance'", "antialias:false,powerPreference:'high-performance'")
        text = replace_once(text, "function exportRaw(){", "function exportRaw(){if(window.OutlandAndroid){OutlandAndroid.exportJson('outland-recovery-raw.json',JSON.stringify({primary:safeRead(SAVE),backup:safeRead(SAVE_BAK)},null,2));return;}")
        text = replace_once(text, "let url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)]", "if(window.OutlandAndroid){OutlandAndroid.exportJson('outland-save.json',JSON.stringify(data,null,2));return;}let url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)]")
        text = replace_once(text, "if(contextLost)return;\n const rawDt=", "if(contextLost)return;\n if(window.__outlandMobileBackground){last=t;requestAnimationFrame(loop);return;}\n const rawDt=")
        anchor = "}catch(e){console.error(e);$('#error').style.display='grid';$('#errortext').textContent=String(e.message||e)}})();"
        adapter = """
window.__outlandMobileLifecycle = function(active){
 window.__outlandMobileBackground=!active;
 clearInput();frameGovernor.reset();last=performance.now();
 if(!active && mode==='play'){save(true);showPanel('pause');}
 if(!active && !['main','dead','play'].includes(mode))save(true);
};
window.__outlandMobileBack = function(){
 if(placement&&mode==='play'){cancelBuild();return true;}
 if(mode==='play'){save(true);showPanel('pause');return true;}
 if(!['main','dead'].includes(mode)){closePanel();return true;}
 return false;
};
"""
        text = replace_once(text, anchor, adapter + anchor)
        runtime.write_text(text, encoding="utf-8")
        shell = engine / "game/shell.html"
        html = shell.read_text(encoding="utf-8")
        html = replace_once(html, "OUTLAND / CHAPTER I / 0.20.0", "OUTLAND / MOBILE ALPHA")
        html = replace_once(html, "</style></head>", """
/* Native Android shell: keep controls in the safe landscape content area. */
.touchmode button{touch-action:manipulation}
.touchmode .panel{overscroll-behavior:contain;touch-action:pan-y}
</style></head>""")
        shell.write_text(html, encoding="utf-8")
        run("python3", "tools/build.py", cwd=engine)
        run("python3", "tools/build.py", "--check", cwd=engine)
        page = (engine / "index.html").read_text(encoding="utf-8")
        if "/* @include:" in page or "/* @base64:" in page:
            raise RuntimeError("Unexpanded engine source")
        scripts = re.findall(r"<script>(.*?)</script>", page, flags=re.S)
        if len(scripts) != 4:
            raise RuntimeError(f"Unexpected number of script blocks: {len(scripts)}")
        for i, script in enumerate(scripts):
            js = engine / f"mobile-syntax-{i}.js"
            js.write_text(script, encoding="utf-8")
            run("node", "--check", str(js), cwd=engine)
        args.output.mkdir(parents=True, exist_ok=True)
        payload = page.encode("utf-8")
        (args.output / "index.html").write_bytes(payload)
        (args.output / "engine-build.json").write_text(json.dumps({
            "commit": commit, "html_sha256": hashlib.sha256(payload).hexdigest(),
            "mission": LOCK["mission"], "mobile_adapter": 1
        }, indent=2) + "\n", encoding="utf-8")
        print("Android offline engine:", commit, len(payload), "bytes")

if __name__ == "__main__":
    main()
