import json, asyncio
from playwright.async_api import async_playwright
sizes=json.load(open("sizes.json"))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        for k,(w,h) in sizes.items():
            pg=await b.new_page(viewport={"width":w,"height":h})
            await pg.goto("file://"+__import__("os").path.abspath(f"{k}.html"))
            await pg.screenshot(path=f"{k}.png", omit_background=(k=="icon-foreground"))
        await b.close()
asyncio.run(main())
