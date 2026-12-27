# People

Builds the cast as real bodies: a human base mesh with sliders, clothes that Blender drapes as cloth, shaped locks of hair, and a face that moves. The result is one `.glb` per person in `assets/models/people/`, which `src/people.js` loads.

```sh
git clone --depth 1 https://github.com/makehumancommunity/makehuman
export MAKEHUMAN_DATA=$PWD/makehuman/makehuman/data
../.local/venv/bin/python build.py courier                  # about 30 s
../.local/venv/bin/python build.py courier --clay /tmp/clay # and pictures of the bare shape
```

The Python environment is the one that `tools3d/build.py` uses.

| File | What it does |
|---|---|
| `human.py` | reads the base mesh, sliders, bones and weights; closes the hands |
| `people.py` | who each person is, as sliders and colours |
| `cloth.py` | cuts clothes from the body, drapes them, and makes straps, pockets, bags, scarves and simple solid things |
| `hair.py` | grows locks of hair |
| `dressing.py` | puts a person together from those parts |
| `courier.py`, `skater.py`, `mechanic.py`, `lamplighter.py`, `billposter.py` | what each person wears and holds |
| `export.py` | straightens the body into the page's rest pose and writes the `.glb` with six expressions |

**Source and licence.** The base mesh, sliders, bones and weights are MakeHuman's *assets*, which are released under CC0 1.0 (its `LICENSE.md`, section C). MakeHuman's program code is AGPL; none of it is used or copied here.
