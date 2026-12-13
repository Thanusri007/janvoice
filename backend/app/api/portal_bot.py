"""Bounded, headless, read-only portal inspection. Never submits a complaint."""
from urllib.parse import urlparse
from playwright.async_api import async_playwright
ALLOWED_HOSTS={"grs.ulbharyana.gov.in","prajavani.cgg.gov.in","pgportal.gov.in","www.ghmc.gov.in","gwmc.gov.in"}
async def inspect_public_portal(url:str)->dict:
 host=urlparse(url).hostname
 if host not in ALLOWED_HOSTS:raise ValueError("Portal host is not on the approved domain list")
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  try:
   page=await browser.new_page()
   async def guard(request):
    if urlparse(request.url).hostname in ALLOWED_HOSTS: await request.continue_()
    else: await request.abort()
   await page.route("**/*",guard)
   await page.goto(url,wait_until="domcontentloaded",timeout=12000)
   return {"url":page.url,"title":await page.title(),"requires_human":True,"submitted":False}
  finally:await browser.close()
