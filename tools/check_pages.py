"""Check generated HTML, localized links and sitemap without making HTTP requests."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree
import json
import re
import sys


SITE = "https://www.lawncammw.com"
LANGS = "en zh fr pt es de ru ar".split()
FISH = "demasoni eurekared fryeri yellowlab redzebra lombardoi auratus baenschi steveni borleyi venustus electra".split()
ROUTES = ["/", "/stock-list/", "/shipping/"] + [f"/fish/{name}/" for name in FISH]


def address(code, route):
    return SITE + ("" if code == "en" else "/" + code) + route


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def get(self, name):
        return [attrs for tag, attrs in self.tags if tag == name]


def check(folder):
    # Include deferred assets, even when the first screen does not request them.
    assets = folder / "assets"
    variants = (assets / "photos/variants.js").read_text(encoding="utf-8")
    images = json.loads(variants.split("=", 1)[1].strip().rstrip(";"))
    for key, versions in images.items():
        assert versions and all((folder / src.lstrip("/")).is_file() for _, src in versions), key
    fonts = (assets / "fonts/fonts.css").read_text(encoding="utf-8")
    for src in re.findall(r"url\((/[^)]+)\)", fonts):
        assert (folder / src.lstrip("/")).is_file(), src
    entries = ElementTree.parse(folder / "sitemap.xml").getroot()
    items = {node.findtext("{*}loc"): node for node in entries.findall("{*}url")}
    assert len(items) == len(entries) == len(LANGS) * len(ROUTES)
    files = {SITE + "/" + file.relative_to(folder).as_posix()[:-len("index.html")]
             for file in folder.rglob("index.html")}
    assert files == set(items), ("Unexpected or missing page", files.symmetric_difference(items))
    page_ids, links, titles, descs = {}, [], set(), set()
    for route in ROUTES:
        expected = {code: address(code, route) for code in LANGS}
        alternates = {**expected, "x-default": expected["en"]}
        for code, here in expected.items():
            xml = items[here].findall("{*}link")
            assert len(xml) == len(alternates), here
            assert {x.get("hreflang"): x.get("href") for x in xml} == alternates, here
            html = (folder / urlsplit(here).path.lstrip("/") / "index.html").read_text(encoding="utf-8")
            page = Page(html)
            ids = [d["id"] for _, d in page.tags if "id" in d]
            page_ids[here] = set(ids)
            assert len(ids) == len(page_ids[here]), ("duplicate id", here)
            assert len(page.get("h1")) == 1, here
            cards = [tag for tag in page.get("article") if tag.get("class") == "fish"]
            assert len(cards) == {"/": 3, "/stock-list/": 12}.get(route, 0), here
            labels = [tag.get("aria-label") for tag in page.get("button") if "data-add" in tag]
            assert len(labels) == len(cards) == len(set(labels)) and all(labels), here
            assert any(a.get("href", "").startswith("tel:") for a in page.get("a")), here
            assert any(a.get("href", "").startswith("mailto:") for a in page.get("a")), here
            if cards:
                assert not page.get("template"), here
                assert len([img for img in page.get("img") if img.get("width")=="640" and img.get("loading")=="lazy"]) >= len(cards), here
                details=[x["href"] for x in page.get("a") if x.get("class")=="detail-link"]
                assert len(set(details))==len(cards), here
            if "/fish/" in route:
                assert any(t.get("class")=="specimen-note" for _,t in page.tags)
            assert all("hidden" in x for x in page.get("input") if x.get("name")=="botcheck")
            scripts = [urlsplit(x["src"]).path for x in page.get("script") if x.get("src")]
            assert scripts.index("/assets/quote-store.js") < scripts.index("/assets/enquiry.js") < scripts.index("/assets/app.js"), here
            assert "/assets/locales/" + code + ".js" in scripts and "/assets/i18n.js" not in scripts, here
            preload = [x for x in page.get("link") if x.get("as") == "image"]
            assert len(preload) == int(route in ("/", "/stock-list/")), here
            for link in page.get("link"):
                if link.get("as") == "image":
                    assert link["rel"] == "preload" and link["fetchpriority"] == "high", here
                    assert any(x.get("srcset") == link["imagesrcset"] and x.get("sizes") == link["imagesizes"]
                               for x in page.get("source")), here
                elif link["href"].startswith("/"):
                    assert (folder / urlsplit(link["href"]).path[1:]).is_file(), (here, link["href"])
            assert page.get("html")[0]["lang"] == code, here
            assert page.get("html")[0]["dir"] == ("rtl" if code == "ar" else "ltr"), here
            assert [x["href"] for x in page.get("link") if x.get("rel") == "canonical"] == [here], here
            alts = [x for x in page.get("link") if x.get("rel") == "alternate"]
            assert len(alts) == len(alternates) and {x["hreflang"]: x["href"] for x in alts} == alternates, here
            assert {x["hreflang"]: SITE + x["href"] for x in page.get("a") if "hreflang" in x} == expected, here
            assert [x["content"] for x in page.get("meta") if x.get("property") == "og:url"] == [here], here
            social = {x.get("property"): x.get("content") for x in page.get("meta") if x.get("property")}
            assert social["og:image:alt"] and social["og:image"].startswith(SITE + "/assets/photos/"), here
            assert (folder / urlsplit(social["og:image"]).path[1:]).is_file(), here
            if route in ("/", "/stock-list/"):
                kind = "home" if route == "/" else "stock"
                assert social["og:image"] == f"{SITE}/assets/photos/share/{kind}-{code}.jpg", here
                assert social["og:image:width"] == "1200" and social["og:image:height"] == "630", here
            assert [x["content"] for x in page.get("meta") if x.get("name") == "twitter:image"] == [social["og:image"]], here
            assert social["og:title"] and social["og:description"], here
            titles.add(re.search(r"<title[^>]*>(.+?)</title>", html)[1])
            descs.add(next(x["content"] for x in page.get("meta") if x.get("name") == "description"))
            schema = [json.loads(s) for s in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html)]
            assert schema[0]["@type"] == "Organization", here
            webpage, = [item for item in schema if item["@type"] == "WebPage"]
            assert webpage["inLanguage"] == code and webpage["url"] == here, here
            assert webpage["isPartOf"]["url"] == SITE + "/", here
            assert webpage["name"] == social["og:title"] and webpage["description"] == social["og:description"], here
            if route != "/":
                assert schema[-1]["@type"] == "BreadcrumbList", here
                assert schema[-1]["itemListElement"][-1]["item"] == here, here
            assert not re.search(r">undefined[< ]|/undefined/", html), here
            for a in page.get("a"):
                if a.get("href", "").startswith(("#", "/")):
                    links.append((here, urljoin(here, a["href"])))
            for _, attrs in page.tags:
                sources = [attrs.get("src", "")]
                sources += [part.strip().split(" ")[0] for part in attrs.get("srcset", "").split(",")]
                for src in sources:
                    if src.startswith("/"):
                        assert (folder / urlsplit(src).path[1:]).is_file(), (here, src)
    error = Page((folder / "404.html").read_text(encoding="utf-8"))
    assert len(error.get("section")) == len(LANGS)
    for a in error.get("a"):
        links.append(("404", urljoin(SITE, a["href"])))
    for source, target in links:
        if target == SITE + "/credits.html":
            assert (folder / "credits.html").is_file()
            continue
        path, marker, fragment = target.partition("#")
        assert path in page_ids and (not marker or fragment in page_ids[path]), (source, target)
    assert len(titles) == len(descs) == len(items)
    print(f"Verified {len(items)} pages and {len(links)} internal links, including locale alternates and sitemap.")


if __name__ == "__main__":
    check(Path(sys.argv[1] if len(sys.argv) > 1 else "_site"))
