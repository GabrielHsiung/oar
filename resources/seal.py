# 產生拍拍海豹的靜態 SVG（具體色碼），給 App 圖示／啟動畫面用
SEA400="#4cb0fb"; SEA500="#1f95f2"; SEA700="#0f5fa6"; SEA50="#eef8ff"; INK="#172331"; CORAL="#ff6b5e"; SUN="#ffcc1a"
def seal(shadow=True):
    return f'''
{'<ellipse cx="100" cy="184" rx="58" ry="8" fill="'+SEA700+'" opacity="0.14"/>' if shadow else ''}
<path d="M146 166 C164 160 178 164 184 174 C172 174 162 176 154 180 Z" fill="{SEA500}"/>
<path d="M100 28 C146 28 168 66 168 112 C168 156 140 180 100 180 C60 180 32 156 32 112 C32 66 54 28 100 28 Z" fill="{SEA400}"/>
<path d="M100 96 C130 96 146 118 146 142 C146 166 126 178 100 178 C74 178 54 166 54 142 C54 118 70 96 100 96 Z" fill="{SEA50}"/>
<path d="M70 46 C80 38 94 35 104 36" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.45"/>
<g stroke="{INK}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M64 78 Q74 66 84 78"/><path d="M116 78 Q126 66 136 78"/></g>
<ellipse cx="58" cy="98" rx="11" ry="6.5" fill="{CORAL}" opacity="0.28"/><ellipse cx="142" cy="98" rx="11" ry="6.5" fill="{CORAL}" opacity="0.28"/>
<ellipse cx="100" cy="90" rx="9" ry="6" fill="{INK}"/><ellipse cx="97" cy="88" rx="2.6" ry="1.6" fill="#fff" opacity="0.7"/>
<path d="M88 99 Q94 108 100 100 Q106 108 112 99" stroke="{INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<g fill="#394657" opacity="0.45"><circle cx="84" cy="94" r="1.6"/><circle cx="80" cy="99" r="1.6"/><circle cx="116" cy="94" r="1.6"/><circle cx="120" cy="99" r="1.6"/></g>
<path d="M36 116 C50 108 74 114 90 132 C82 145 56 148 38 138 Z" fill="{SEA500}"/>
<path d="M164 116 C150 108 126 114 110 132 C118 145 144 148 162 138 Z" fill="{SEA500}"/>
<path d="M100 118 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill="{SUN}"/>'''
def page(w,h,body,bg="transparent"):
    return f'<html><body style="margin:0;background:{bg}"><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg></body></html>'
sun_bg=f'<defs><radialGradient id="b" cx="35%" cy="25%" r="90%"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="{SUN}"/></radialGradient></defs>'
out={}
# 完整圖示（方形、背景陽光黃，系統會自己裁圓角）
out["icon-only"]=(1024,1024,f'{sun_bg}<rect width="1024" height="1024" fill="url(#b)"/><g transform="translate(72,50) scale(4.4)">{seal()}</g>')
# Android 自適應：前景（安全區 66%）＋背景
out["icon-foreground"]=(1024,1024,f'<g transform="translate(272,262) scale(2.4)">{seal()}</g>')
out["icon-background"]=(1024,1024,f'{sun_bg}<rect width="1024" height="1024" fill="url(#b)"/>')
# 網頁 PWA 圖示
out["web-512"]=(512,512,f'{sun_bg}<rect width="512" height="512" rx="0" fill="url(#b)"/><g transform="translate(36,25) scale(2.2)">{seal()}</g>')
out["web-maskable"]=(512,512,f'{sun_bg}<rect width="512" height="512" fill="url(#b)"/><g transform="translate(136,132) scale(1.2)">{seal()}</g>')
def splash(bg, text):
    return f'<rect width="2732" height="2732" fill="{bg}"/><g transform="translate(1066,880) scale(3)">{seal()}</g><text x="1366" y="1650" font-size="170" font-weight="900" text-anchor="middle" fill="{text}" font-family="PingFang TC, Noto Sans TC, sans-serif">拍拍</text>'
out["splash"]=(2732,2732,splash("#f5f9fd",SEA500))
out["splash-dark"]=(2732,2732,splash("#0f2a44","#ffffff"))
import json
for k,(w,h,b) in out.items():
    open(f"{k}.html","w").write(page(w,h,b))
json.dump({k:[w,h] for k,(w,h,b) in out.items()}, open("sizes.json","w"))
