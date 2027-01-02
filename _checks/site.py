"""Run with Python 3 from any directory before publishing the static hub."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://chw3021.github.io"
REPOS = {
    "site": "chw3021.github.io",
    "sprunki-jump": "chw3021.github.io",
    "survivor-arena": "survivor-arena",
    "company-defense": "CompanyDefense",
    "choice-game": "choice-game",
    "rpgskills": "rpgskills-releases",
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf8"))
        self.close()
        ids = [a["id"] for _, a in self.tags if "id" in a]
        self.ids = set(ids)
        assert len(ids) == len(self.ids), ("Duplicate IDs", path)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def values(self, key, **select):
        return [a[key] for _, a in self.tags if key in a and select.items() <= a.items()]


paths = [ROOT / "support/admin/index.html", ROOT / "index.html", ROOT / "support/index.html", *ROOT.glob("posts/*/index.html")]
for lang in ("ko", "en"):
    paths.extend((ROOT / lang).rglob("index.html"))
pages = {"/" + path.relative_to(ROOT).as_posix()[:-10]: Page(path) for path in paths}
pages["/404.html"] = Page(ROOT / "404.html")
listed = [loc.text for loc in ElementTree.parse(ROOT / "sitemap.xml").iterfind(".//{*}loc")]
localized = {SITE + path for path in pages if path.startswith(("/ko/", "/en/")) and not path.endswith("/support/admin/")}
assert sorted(listed) == sorted(localized), "Sitemap and localized pages differ"

checks = 0
for path, page in pages.items():
    if path.endswith("/support/admin/"):
        assert page.values("content", name="robots") == ["noindex,nofollow"]
    elif path != "/404.html":
        assert page.values("href", rel="canonical") == [SITE + path], path
        assert page.values("content", property="og:url") == [SITE + path], path
        neutral = path[3:] if path.startswith(("/ko/", "/en/")) else path
        for lang, prefix in (("ko", "/ko"), ("en", "/en"), ("x-default", "")):
            assert page.values("href", rel="alternate", hreflang=lang) == [SITE + prefix + neutral], path
            assert prefix + neutral in pages, path
    for link in page.values("href") + page.values("src"):
        url = urlsplit(urljoin(SITE + path, link))
        if url.netloc != urlsplit(SITE).netloc:
            continue
        if url.path.startswith(("/CompanyDefense/", "/choice-game/", "/survivor-arena/", "/rpgskills-site/")):
            continue
        if url.path in pages:
            assert not url.fragment or url.fragment in pages[url.path].ids, (path, link)
        else:
            assert (ROOT / url.path.lstrip("/")).is_file(), (path, link)
        checks += 1

faq_ids = []
for lang in ("ko", "en"):
    prefix = "/" + lang + "/"
    # Direct links must still work if the locale script is blocked.
    assert prefix in pages["/"].values("href")
    for slug in REPOS.keys() - {"site"}:
        neutral = "/posts/" + slug + "/"
        localized_guide = "/" + lang + neutral
        assert localized_guide in pages["/"].values("href")
        assert localized_guide in pages[neutral].values("href")
        assert localized_guide in {urlsplit(link).path for link in pages[prefix].values("href", **{"class": "read-guide"})}
    odds = pages[prefix + "posts/choice-game/"]
    assert {"odds", "target", "modifier", "odds-inputs", "odds-result"} <= odds.ids
    assert "/odds.js" in odds.values("src")
    support = pages[prefix + "support/"]
    assert support.values("type", id="notify-email") == ["email"]
    assert all("required" not in a for _, a in support.tags if a.get("id") == "notify-email")
    assert {a["value"]: a["data-repo"] for _, a in support.tags if "data-repo" in a} == REPOS
    assert set(support.values("data-filter")) == set(REPOS) | {""}
    assert set(support.values("data-links")) == set(REPOS)
    assert set(support.values("data-project")) == set(REPOS)
    faq_ids.append({a["id"]: a["data-project"] for _, a in support.tags if "data-project" in a})
    for slug in REPOS.keys() - {"site"}:
        guide = pages[prefix + "posts/" + slug + "/"]
        assert prefix + "support/?project=" + slug in guide.values("href")
    for page in (pages[prefix], support, pages[prefix + "posts/company-defense/"]):
        company_links = [v for v in page.values("href") if v.startswith("/CompanyDefense")]
        assert company_links and set(company_links) == {"/CompanyDefense/"}
    for page in (pages[prefix], support, pages[prefix + "posts/survivor-arena/"]):
        assert "/survivor-arena/" in page.values("href")
        assert "/survivor-arena/play.html" not in page.values("href")
assert faq_ids[0] == faq_ids[1], "FAQ anchors or project assignments differ"
print(f"OK: {len(pages)} pages, {checks} internal references, {len(listed)} sitemap URLs, "
      f"{len(faq_ids[0])} FAQs per language, {len(REPOS)} report routes.")
