# claude.ai 미리보기(아티팩트) 전용 복사본 만들기.
# 미리보기에는 .glb 파일을 올릴 수 없어서, 귤봇 모델을 글자(base64)로 담은 스크립트를 넣습니다.
# 페이지가 models/kenney-protagonists/... 를 요청하면 fetch 를 가로채 담아 둔 데이터를 돌려줍니다.
# 깃허브 페이지(dist/)는 그대로이고, dist-preview/ 만 따로 만듭니다.
#   npm run build:preview          # = npm run build + 이 스크립트 → dist-preview/
#   python3 scripts/make-preview.py [결과 폴더]
import base64, json, os, shutil, sys
repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(repo, 'dist-preview')
dist = os.path.join(repo, 'dist')
shutil.rmtree(out, ignore_errors=True)
# .glb 만 빼고 복사(타일 png 같은 그림은 미리보기에도 올릴 수 있음)
shutil.copytree(dist, out, ignore=shutil.ignore_patterns('*.glb', '*.fbx'))
src = os.path.join(repo, 'public/models/kenney-protagonists')
files = ['characters/character-small.glb'] + [f'animations/{n}.glb' for n in ['idle', 'run', 'jump', 'crouch']]
data = {f: base64.b64encode(open(os.path.join(src, f), 'rb').read()).decode() for f in files}
js = """(() => {
  const DATA = %s;
  const KEY = 'models/kenney-protagonists/';
  const orig = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const i = url.indexOf(KEY);
    const b64 = i >= 0 ? DATA[url.slice(i + KEY.length).split(/[?#]/)[0]] : null;
    if (!b64) return orig(input, init);
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) buf[k] = bin.charCodeAt(k);
    return Promise.resolve(new Response(buf, { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } }));
  };
})();
""" % json.dumps(data)
open(os.path.join(out, 'assets/models-embed.js'), 'w').write(js)
# 모든 페이지(첫 화면 + 보스 페이지)에 넣기
tag = '<script type="module" crossorigin'
for root, _, names in os.walk(out):
    for n in names:
        if not n.endswith('.html'):
            continue
        page = os.path.join(root, n)
        h = open(page).read()
        if tag not in h:
            continue
        rel = os.path.relpath(os.path.join(out, 'assets/models-embed.js'), root).replace(os.sep, '/')
        h = h.replace(tag, f'<script src="./{rel}"></script>\n    ' + tag, 1) if not rel.startswith('.') else h.replace(tag, f'<script src="{rel}"></script>\n    ' + tag, 1)
        open(page, 'w').write(h)
print(os.path.getsize(os.path.join(out, 'assets/models-embed.js')) // 1024, 'KB')
