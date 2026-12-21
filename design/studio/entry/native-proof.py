"""Combine real Flutter picker captures into a compact, offline review."""
from base64 import b64encode
from pathlib import Path
import sys

source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'out' / 'quick-add-flutter.html'
output.parent.mkdir(exist_ok=True)
shots = [
    ('01-options', 'Suggestions', 'Suggestions for “2 oat”', 358, 780, 47, 280),
    ('02-added', 'After adding', 'Two cartons of unsweetened oat milk added', 358, 780, 47, 280),
    ('03-existing', 'Saved match', 'Searching for “Oat milk” again', 358, 780, 47, 280),
    ('match-320', 'Large type', 'German at 200% in dark mode', 320, 667, 20, 260),
]
buttons = []
frames = []
for i, (file, label, caption, w, h, top, keyboard) in enumerate(shots):
    # Clip only the blank safe-area and keyboard insets in the test window.
    data = b64encode((source / f'market-{file}.png').read_bytes()).decode()
    active = i == 2
    buttons.append(
        f'<button type="button" aria-pressed="{str(active).lower()}" '
        f'aria-controls="f{i}">{label}</button>'
    )
    frames.append(
        f'<figure id="f{i}" {"" if active else "hidden"}>'
        f'<div style="width:min(100%,{w}px);aspect-ratio:{w}/{h-top-keyboard}">'
        f'<img src="data:image/png;base64,{data}" alt="{caption}" '
        f'style="transform:translateY(-{100*top/h:.5f}%)"></div>'
        f'<figcaption>{caption} · {w} px</figcaption></figure>'
    )

output.write_text("""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Snacklist · Flutter Quick Add</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;width:min(100%,460px);color-scheme:light dark;
font:14px/1.35 var(--font-sans,system-ui);color:var(--foreground,CanvasText)}
header{display:flex;align-items:center;justify-content:space-between;margin:9px 5px 13px}
strong{font-size:19px;letter-spacing:-.7px}small,figcaption{opacity:.78}
nav{display:flex;gap:3px;margin:0 2px 12px}
button{color:inherit;font:600 clamp(11px,3.3vw,13px)/1.2 var(--font-sans,system-ui);cursor:pointer;background:transparent;
border:0;flex:1 1 auto;padding:7px 3px;min-height:44px;border-radius:12px 5px}
button[aria-pressed=true]{background:var(--foreground,CanvasText);color:var(--background,Canvas)}
button:hover{outline:1px solid currentColor}
figure{margin:0;text-align:center}figure div{overflow:hidden;margin:auto;border-radius:20px 20px 9px 9px;
outline:1px solid var(--border,ButtonBorder)}img{display:block;width:100%}figcaption{margin:10px 0}
</style>
<header><strong>Quick Add</strong><small>Flutter · Test captures</small></header>
<nav aria-label="View a capture">""" + ''.join(buttons) + '</nav>' + ''.join(frames) + """
<script>
const buttons=document.querySelectorAll('button')
buttons.forEach(b=>b.onclick=()=>{
  buttons.forEach(el=>{
    el.setAttribute('aria-pressed',el===b)
    document.getElementById(el.getAttribute('aria-controls')).hidden=el!==b
  })
})
</script></html>""")
print(output)
