# tools/admin

`build.py` makes the two lists behind the admin:

- `admin/resources.json`: what the Resources tab shows (logo, brand, Hunters, Boki, film and screenshots, links).
- `admin/search-index.json`: what the search bar finds (pages, headings, resources, Hunters, Boki, links).

It also adds the search bar script to every page under `admin/` and puts a new `?v=` on the admin files when they change.

Run it through `tools/minify/run.sh`, which calls it last, because picture names change there. On its own: `python3 tools/admin/build.py`. `--check` only says if something is out of date.

Never edit the two lists by hand.

- New logo file: `tools/brand/logos.py`, then the logo group in `build.py`.
- New link: the links group in `build.py`. Mark it `a:1` if only admins may open it.
- Hunters, Boki and screenshots are read from the public pages, so only what is live on the website shows up.
- Both lists are public files. Never put anything private in them.
- To choose where the search bar sits on a page, put `<div data-admin-search></div>` there.
