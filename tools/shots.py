# Headless screenshots on the GPU.  shots.py URL OUTDIR [steps.json]   steps: [[name or null, js, wait_ms], ...]
# env: GALLIUM_DRIVER=d3d12 LD_LIBRARY_PATH=~/.local/opt/chromium-libs/root/usr/lib/x86_64-linux-gnu
import sys, os, json, time
from playwright.sync_api import sync_playwright

url, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
DEFAULT = [['start', None, 1500], ['hill', None, 2500], ['slide', None, 1300], ['belt', None, 5300], ['crate', None, 3200], ['ramp', None, 3400], ['win', None, 2500]]
steps = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else DEFAULT
W, H = (int(x) for x in os.environ.get('SIZE', '1600x900').split('x'))

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'pageerror: {e}'))
    t0 = time.time()
    pg.goto(url)
    try:
        pg.wait_for_function('window.__game', timeout=60000)
    except Exception as e:
        print('load failed:', e); print('\n'.join(logs)); b.close(); sys.exit(1)
    print(f'loaded in {time.time() - t0:.1f}s', flush=True)
    pass
    for name, js, wait in steps:
        if js:
            r = pg.evaluate(js)
            if r is not None: print(name or '-', '->', r)
        pg.wait_for_timeout(wait)
        if name:
            pg.screenshot(path=os.path.join(out, name + '.png')); print('shot', name, flush=True)
    fps = pg.evaluate("""() => new Promise(r => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); } requestAnimationFrame(f); })""")
    print('fps', fps)
    print('\n'.join(l for l in logs if 'GPU stall' not in l)[-3000:])
    b.close()
