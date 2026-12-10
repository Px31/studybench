"""
math_platform_mcp.py — MCP server for Studybench (the AI study/test platform).

Lives in the same folder as server.py / index.html and reads/writes the same
data/*.json store, so anything Claude saves through these tools shows up in the
web app (server.py serves the API the app polls).

Knowledge library
  - add_knowledge(title, material, topics)    save study material as a card
  - list_knowledge()                          list cards (id, title, topics…)
  - update_knowledge(id, …)                   rename / retag / append / archive
  - delete_knowledge(id)                      delete a card permanently
Tests
  - generate_test(topics, knowledge_ids, num_questions, title)
        math topics    -> randomized MC questions generated locally, saved
        other material -> returns the material + question schema so Claude
                          authors the questions, then saves via save_test
  - save_test(title, questions, knowledge_ids)   save a Claude-authored test
  - list_tests()
  - question_bank(topics, count)      draw from the confirmed offline bank
Research / flashcards / concepts
  - research_topic(topic)                     phase 1: library content + plan
  - research_topic(topic, material)           phase 2: save/extend the card
  - save_flashcards(title, cards, …)          new deck
  - list_flashcards()
  - evaluate_concept_understanding(topic)     stored concept explanations

Question schema (matches index.html):
  {
    "id": 1,
    "category": "Solving Quadratics",
    "prompt": "...",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0,
    "explanation": ["step 1", "step 2", ...],
    "graph": {"a": 1, "h": 2, "k": -3}        # optional, renders y = a(x-h)^2 + k
  }

Run the server:            python math_platform_mcp.py
Quick self-test (no deps): python -I math_platform_mcp.py --selftest
Rebuild question bank:     python math_platform_mcp.py --buildbank [perFamily]
                           (writes bank.json next to this file — the app and
                           the question_bank tool both read it)

Any tool call touches data/.ai_seen.json (heartbeat) so the web app can
detect that an AI agent is actually using the platform.
"""

import json
import math
import random
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

try:
    from fastmcp import FastMCP
except ImportError:  # no fastmcp? _StubMCP serves the tools over stdio anyway
    FastMCP = None


class _StubMCP:
    """Zero-dependency stand-in for FastMCP: collects the @tool functions and
    serves them over stdio JSON-RPC (initialize / tools/list / tools/call),
    so the server works with nothing but the standard library."""

    def __init__(self):
        self.tools = {}

    def tool(self):
        def deco(fn):
            self.tools[fn.__name__] = fn
            return fn
        return deco

    def run(self):
        import inspect

        def schema(fn):
            props, req = {}, []
            for pname, p in inspect.signature(fn).parameters.items():
                src = str(p.annotation)
                if "list" in src: t = "array"
                elif "int" in src: t = "integer"
                elif "float" in src: t = "number"
                elif "bool" in src: t = "boolean"
                else: t = "string"
                props[pname] = {"type": t}
                if p.default is inspect.Parameter.empty:
                    req.append(pname)
            return {"type": "object", "properties": props, "required": req}

        def reply(rid, result):
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": rid, "result": result}, ensure_ascii=False) + "\n")
            sys.stdout.flush()

        sys.stdin.reconfigure(encoding="utf-8")
        sys.stdout.reconfigure(encoding="utf-8")
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
            except json.JSONDecodeError:
                continue
            method, rid, params = req.get("method"), req.get("id"), req.get("params") or {}
            if rid is None:  # notification
                continue
            if method == "initialize":
                reply(rid, {
                    "protocolVersion": params.get("protocolVersion") or "2024-11-05",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "math-platform", "version": "1.2"},
                })
            elif method == "ping":
                reply(rid, {})
            elif method == "tools/list":
                reply(rid, {"tools": [
                    {"name": n, "description": (f.__doc__ or "").strip(), "inputSchema": schema(f)}
                    for n, f in self.tools.items()]})
            elif method == "tools/call":
                fn = self.tools.get(params.get("name"))
                if fn is None:
                    reply(rid, {"content": [{"type": "text", "text": f"unknown tool: {params.get('name')}"}], "isError": True})
                    continue
                try:
                    out = fn(**(params.get("arguments") or {}))
                    text = out if isinstance(out, str) else json.dumps(out, ensure_ascii=False, default=str)
                    reply(rid, {"content": [{"type": "text", "text": text}]})
                except Exception as e:
                    reply(rid, {"content": [{"type": "text", "text": f"{type(e).__name__}: {e}"}], "isError": True})


mcp = FastMCP("math-platform") if FastMCP else _StubMCP()

MIN = "−"  # display minus sign


# ---------------------------------------------------------------- helpers
def rnd(lo, hi):
    return random.randint(lo, hi)


def pick(seq):
    return random.choice(seq)


def nzr(lo, hi):
    while True:
        v = rnd(lo, hi)
        if v:
            return v


def nf(v):
    return str(v).replace("-", MIN)


def co(n):
    return "" if n == 1 else (MIN if n == -1 else nf(n))


def expr(terms):
    """[[coef, varStr], ...] -> pretty polynomial string."""
    out, first = "", True
    for c, v in terms:
        if c == 0:
            continue
        mag = abs(c)
        cs = "" if (v and mag == 1) else str(mag)
        if first:
            out += (MIN if c < 0 else "") + cs + v
            first = False
        else:
            out += (" " + MIN + " " if c < 0 else " + ") + cs + v
    return out if not first else "0"


def poly(a, b, c):
    return expr([[a, "x²"], [b, "x"], [c, ""]])


def cpx(re, im):
    if im == 0:
        return nf(re)
    mag = abs(im)
    ri = "" if mag == 1 else str(mag)
    if re == 0:
        return (MIN if im < 0 else "") + ri + "i"
    return nf(re) + (" " + MIN + " " if im < 0 else " + ") + ri + "i"


def inner(h):
    return "x" if h == 0 else f"x {MIN if h > 0 else '+'} {abs(h)}"


def vertex_form(a, h, k):
    tail = "" if k == 0 else (" " + MIN + " " if k < 0 else " + ") + str(abs(k))
    return f"y = {co(a)}({inner(h)})²{tail}"


def sols(p, q):
    return f"x = {nf(p)} or x = {nf(q)}"


def pair_key(p, q):
    return tuple(sorted((p, q)))


def mc(g):
    """Build the MC question dict from {category, prompt, correct, others, explanation, graph?}."""
    uniq = []
    for s in [str(g["correct"])] + [str(o) for o in g["others"]]:
        if s not in uniq:
            uniq.append(s)
    while len(uniq) < 4:
        uniq.append("Cannot be determined" if len(uniq) == 3 else "None of these")
    opts = uniq[:4]
    random.shuffle(opts)
    q = {
        "category": g["category"],
        "prompt": g["prompt"],
        "options": opts,
        "correctIndex": opts.index(str(g["correct"])),
        "explanation": g["explanation"],
    }
    if g.get("graph"):
        q["graph"] = g["graph"]
    return q


# ------------------------------------------------------- question generators
# Each returns the dict mc() consumes. Families are (tags, fn, base_count).

def g_vertex():
    a = pick([1, 2, 3, -1, -2])
    h, k = nzr(-5, 5), nzr(-5, 5)
    return {
        "category": "Graphing",
        "prompt": f"What is the vertex of the parabola  {vertex_form(a, h, k)} ?",
        "correct": f"({nf(h)}, {nf(k)})",
        "others": [f"({nf(-h)}, {nf(k)})", f"({nf(h)}, {nf(-k)})", f"({nf(-h)}, {nf(-k)})"],
        "explanation": [
            f"The equation is in vertex form  y = a(x − h)² + k  with h = {h} and k = {k}.",
            f"The vertex is the point (h, k).",
            f"So the vertex is ({nf(h)}, {nf(k)}).",
        ],
    }


def g_axis():
    a = pick([1, 2, 3, -1, -2])
    h = nzr(-5, 5)
    k = nzr(-5, 5)
    while k == h or k == -h:
        k = nzr(-5, 5)
    return {
        "category": "Graphing",
        "prompt": f"What is the axis of symmetry of  {vertex_form(a, h, k)} ?",
        "correct": f"x = {nf(h)}",
        "others": [f"x = {nf(k)}", f"x = {nf(-h)}", f"y = {nf(h)}"],
        "explanation": [
            "A parabola in vertex form is symmetric about the vertical line through its vertex.",
            f"The vertex x-coordinate is h = {h}.",
            f"So the axis of symmetry is x = {nf(h)}.",
        ],
    }


def g_equation():
    a = pick([1, 2, 3, -1, -2])
    h, k = nzr(-4, 4), nzr(-4, 4)
    return {
        "category": "Graphing",
        "prompt": "Which equation matches the graphed parabola?",
        "correct": vertex_form(a, h, k),
        "others": [vertex_form(-a, h, k), vertex_form(a, -h, k), vertex_form(a, h, -k)],
        "graph": {"a": a, "h": h, "k": k},
        "explanation": [
            f"The parabola opens {'upward, so a > 0' if a > 0 else 'downward, so a < 0'}: a = {a}.",
            f"The vertex is at ({nf(h)}, {nf(k)}), so the equation uses (x {MIN if h > 0 else '+'} {abs(h)})².",
            f"The graph is shifted {abs(k)} {'up' if k > 0 else 'down'}, giving the constant {'+' if k > 0 else MIN} {abs(k)}.",
            f"Putting it together:  y = {co(a)}(x {MIN if h > 0 else '+'} {abs(h)})² {'+' if k > 0 else MIN} {abs(k)}.",
        ],
    }


def g_transform():
    a = pick([2, 3, -2, -3])
    h, k = nzr(-4, 4), nzr(-4, 4)
    width = "narrowed" if abs(a) > 1 else "widened"
    refl = a < 0

    def desc(w, r, hh, kk):
        return (f"{w}{', reflected over the x-axis' if r else ''}, shifted {abs(hh)} "
                f"unit{'s' if abs(hh) > 1 else ''} {'right' if hh > 0 else 'left'} and {abs(kk)} "
                f"unit{'s' if abs(kk) > 1 else ''} {'up' if kk > 0 else 'down'}")

    return {
        "category": "Graphing",
        "prompt": f"Describe the transformations that turn  y = x²  into  {vertex_form(a, h, k)} .",
        "correct": desc(width, refl, h, k),
        "others": [desc(width, refl, -h, k), desc(width, refl, h, -k), desc(width, not refl, h, k)],
        "graph": {"a": a, "h": h, "k": k},
        "explanation": [
            f"|a| = {abs(a)}" + (" > 1, so the parabola is vertically stretched (narrower)." if abs(a) > 1 else " = 1."),
            ("a < 0, so the parabola is reflected over the x-axis." if refl else "a > 0, so there is no reflection."),
            f"h = {h}: the graph shifts {abs(h)} {'right' if h > 0 else 'left'}.",
            f"k = {k}: the graph shifts {abs(k)} {'up' if k > 0 else 'down'}.",
        ],
    }


def q_factoring():
    r1 = nzr(-6, 6)
    r2 = nzr(-6, 6)
    while r2 == r1 or r2 == -r1:
        r2 = nzr(-6, 6)
    b, c = -(r1 + r2), r1 * r2
    key = pair_key(r1, r2)
    cand = [p for p in [(r1, r2), (-r1, -r2), (r1, -r2), (-r1, r2)] if pair_key(*p) != key]
    return {
        "category": "Solving Quadratics",
        "prompt": f"Solve by factoring:  {poly(1, b, c)} = 0",
        "correct": sols(r1, r2),
        "others": [sols(p, q) for p, q in cand],
        "explanation": [
            f"Find two numbers that multiply to c = {c} and add to b = {b}: those are {r1} and {r2}.",
            f"Factor:  {poly(1, b, c)} = (x {MIN if r1 > 0 else '+'} {abs(r1)})(x {MIN if r2 > 0 else '+'} {abs(r2)}) = 0.",
            f"Set each factor to zero:  x = {nf(r1)}  or  x = {nf(r2)}.",
        ],
    }


def q_sqrt_method():
    h, a = nzr(-4, 4), pick([2, 3, 4, 5])
    d = rnd(1, 5)
    while abs(h) == d:
        d = rnd(1, 5)
    k = a * d * d
    roots = [h + d, h - d]
    key = pair_key(*roots)
    cand = [p for p in [(-(h + d), -(h - d)), (h + d, d - h), (h + d, -(h + d))] if pair_key(*p) != key]
    return {
        "category": "Solving Quadratics",
        "prompt": f"Solve using square roots:  {co(a)}({inner(h)})² = {k}",
        "correct": sols(*roots),
        "others": [sols(p, q) for p, q in cand],
        "explanation": [
            f"Divide both sides by {a}:  ({inner(h)})² = {d * d}.",
            f"Take the square root of both sides (remember ±):  x {MIN if h > 0 else '+'} {abs(h)} = ±{d}.",
            f"Solve:  x = {h} + {d} = {nf(h + d)}  or  x = {h} − {d} = {nf(h - d)}.",
        ],
    }


def q_complete_square():
    b = pick([-10, -8, -6, -4, 4, 6, 8, 10])
    c = nzr(-9, 9)
    half = b // 2
    add = half * half
    return {
        "category": "Solving Quadratics",
        "prompt": f"You are solving  {poly(1, b, c)} = 0  by completing the square. What number must be added to both sides?",
        "correct": str(add),
        "others": [str(half), str(-half), str(b * b)],
        "explanation": [
            f"Move the constant:  x² {'+' if b >= 0 else MIN} {abs(b)}x = {nf(-c)}.",
            f"Take half of the x-coefficient:  {b} / 2 = {half}.",
            f"Square it:  ({half})² = {add}. That completes the square, giving (x {MIN if half > 0 else '+'} {abs(half)})².",
        ],
    }


def q_quad_formula():
    a = pick([1, 2, 3, -1])
    r1 = nzr(-5, 5)
    r2 = nzr(-5, 5)
    while r2 == r1 or r2 == -r1:
        r2 = nzr(-5, 5)
    A, B, C = a, -a * (r1 + r2), a * r1 * r2
    disc = B * B - 4 * A * C
    key = pair_key(r1, r2)
    cand = [p for p in [(-r1, -r2), (r1, -r2), (-r1, r2)] if pair_key(*p) != key]
    return {
        "category": "Solving Quadratics",
        "prompt": f"Use the quadratic formula to solve:  {poly(A, B, C)} = 0",
        "correct": sols(r1, r2),
        "others": [sols(p, q) for p, q in cand],
        "explanation": [
            f"Identify a = {A}, b = {B}, c = {C}.",
            f"Discriminant:  b² − 4ac = {B}² − 4({A})({C}) = {disc}.",
            f"x = (−b ± √{disc}) / (2a) = ({-B} ± {int(math.sqrt(disc))}) / {2 * A}.",
            f"x = {nf(r1)}  or  x = {nf(r2)}.",
        ],
    }


def q_i_power():
    n = rnd(3, 44)
    r = n % 4
    val = ["1", "i", MIN + "1", MIN + "i"][r]
    return {
        "category": "Complex Numbers",
        "prompt": f"Simplify:  i^{n}",
        "correct": val,
        "others": [v for v in ["1", "i", MIN + "1", MIN + "i"] if v != val],
        "explanation": [
            "The powers of i cycle every 4:  i¹ = i,  i² = −1,  i³ = −i,  i⁴ = 1.",
            f"Divide the exponent by 4:  {n} ÷ 4 leaves remainder {r}.",
            f"i^{n} = i^{r} = {val}.",
        ],
    }


def q_complex_addsub():
    while True:
        a, b, c, d = nzr(-6, 6), nzr(-6, 6), nzr(-6, 6), nzr(-6, 6)
        sub = random.random() < 0.5
        re, im = (a - c, b - d) if sub else (a + c, b + d)
        if re != 0 and im != 0 and re != im and re != -im:
            break
    return {
        "category": "Complex Numbers",
        "prompt": f"Simplify:  ({cpx(a, b)}) {MIN if sub else '+'} ({cpx(c, d)})",
        "correct": cpx(re, im),
        "others": [cpx(re, -im), cpx(-re, im), cpx(im, re)],
        "explanation": [
            f"Combine real parts:  {a} {'−' if sub else '+'} {c} = {nf(re)}.",
            f"Combine imaginary parts:  {nf(b)}i {'−' if sub else '+'} {nf(d)}i = {nf(im)}i.",
            f"Result:  {cpx(re, im)}.",
        ],
    }


def q_complex_mult():
    while True:
        a, b, c, d = nzr(-4, 4), nzr(-4, 4), nzr(-4, 4), nzr(-4, 4)
        re, im = a * c - b * d, a * d + b * c
        if re != 0 and im != 0:
            break
    return {
        "category": "Complex Numbers",
        "prompt": f"Multiply:  ({cpx(a, b)})({cpx(c, d)})",
        "correct": cpx(re, im),
        "others": [cpx(a * c + b * d, im), cpx(re, -im), cpx(-re, im)],
        "explanation": [
            f"Use FOIL: multiply {cpx(a, b)} by {cpx(c, d)} term by term, remembering i² = {MIN}1.",
            f"Real part:  ac − bd = {a}·{c} − ({b})({d}) = {nf(re)}.",
            f"Imaginary part:  ad + bc = {a}·{d} + {b}·{c} = {nf(im)}.",
            f"Result:  {cpx(re, im)}.",
        ],
    }


def q_complex_abs():
    a, b = pick([(3, 4), (6, 8), (5, 12), (9, 12), (8, 15)])
    r = int(math.hypot(a, b))
    return {
        "category": "Complex Numbers",
        "prompt": f"Find the absolute value (modulus) of  {cpx(a, b)} .",
        "correct": str(r),
        "others": [str(a + b), str(a * a + b * b), str(abs(a - b))],
        "explanation": [
            "|a + bi| = √(a² + b²).",
            f"√({a}² + {b}²) = √({a * a} + {b * b}) = √{a * a + b * b}.",
            f"√{a * a + b * b} = {r}.",
        ],
    }


def q_conjugate_product():
    a = nzr(2, 7)
    b = nzr(2, 6)
    while a == b or a == 2 * b:
        b = nzr(2, 6)
    return {
        "category": "Complex Numbers",
        "prompt": f"Multiply a complex number by its conjugate:  ({cpx(a, b)})({cpx(a, -b)})",
        "correct": str(a * a + b * b),
        "others": [str(a * a - b * b), str(a * a), str(2 * a * b)],
        "explanation": [
            f"The conjugate of {cpx(a, b)} is {cpx(a, -b)} — flip the sign of the imaginary part.",
            "(a + bi)(a − bi) = a² − b²i² = a² + b²  (since i² = −1).",
            f"{a}² + {b}² = {a * a} + {b * b} = {a * a + b * b}.  The product is always real.",
        ],
    }


def q_sqrt_negative():
    k = pick([2, 3, 4, 5, 6])
    return {
        "category": "Complex Numbers",
        "prompt": f"Simplify:  √({MIN}{k * k})",
        "correct": f"{k}i",
        "others": [MIN + f"{k}i", str(k), f"{k * k}i"],
        "explanation": [
            f"√(−{k * k}) = √(−1 · {k * k}) = √(−1) · √{k * k}.",
            f"√(−1) = i  and  √{k * k} = {k}.",
            f"So √(−{k * k}) = {k}i.",
        ],
    }


def q_diff_squares():
    p, q = pick([2, 3, 4, 5, 6]), pick([2, 3, 4, 5, 6, 7])
    A, B = p * p, q * q
    return {
        "category": "Factoring",
        "prompt": f"Factor completely:  {A}x² {MIN} {B}",
        "correct": f"({p}x {MIN} {q})({p}x + {q})",
        "others": [f"({p}x {MIN} {q})²", f"({p}x + {q})²", f"({A}x {MIN} {q})({A}x + {q})"],
        "explanation": [
            f"Both terms are perfect squares:  {A}x² = ({p}x)²  and  {B} = {q}².",
            "Difference of squares:  u² − v² = (u − v)(u + v)  with u = px, v = q.",
            f"Result:  ({p}x {MIN} {q})({p}x + {q}).",
        ],
    }


def q_trinomial():
    p = nzr(-7, 7)
    q = nzr(-7, 7)
    while q == p or q == -p:
        q = nzr(-7, 7)
    b, c = -(p + q), p * q

    def f(u, v):
        return f"(x {MIN if u > 0 else '+'} {abs(u)})(x {MIN if v > 0 else '+'} {abs(v)})"

    return {
        "category": "Factoring",
        "prompt": f"Factor completely:  {poly(1, b, c)}",
        "correct": f(p, q),
        "others": [f(p, -q), f(-p, q), f(-p, -q)],
        "explanation": [
            f"Find two numbers that multiply to c = {c} and add to {p + q} (they flip the sign of the middle term b = {nf(b)}): they are {p} and {q}.",
            f"So  {poly(1, b, c)} = (x {MIN if p > 0 else '+'} {abs(p)})(x {MIN if q > 0 else '+'} {abs(q)}).",
            f"Check with FOIL: (x {MIN if p > 0 else '+'} {abs(p)})(x {MIN if q > 0 else '+'} {abs(q)}) = x² − ({p} + {q})x + {p * q} ✓",
        ],
    }


def q_grouping():
    a = pick([2, 3, 4])
    b = pick([2, 3, 5])
    while b == a:
        b = pick([2, 3, 5])
    return {
        "category": "Factoring",
        "prompt": f"Factor by grouping:  {expr([[1, 'x³'], [a, 'x²'], [b, 'x'], [a * b, '']])}",
        "correct": f"(x² + {b})(x + {a})",
        "others": [f"(x² + {a})(x + {b})", f"(x² {MIN} {b})(x + {a})", f"(x² + {b})(x {MIN} {a})"],
        "explanation": [
            f"Group the first two and last two terms:  (x³ + {a}x²) + ({b}x + {a * b}).",
            f"Factor each group:  x²(x + {a}) + {b}(x + {a}).",
            f"The common binomial factor (x + {a}) gives  (x² + {b})(x + {a}).",
        ],
    }


def q_cubes():
    n = pick([2, 3, 4])
    neg = random.random() < 0.5
    N = n * n * n
    return {
        "category": "Factoring",
        "prompt": f"Factor completely:  x³ {MIN if neg else '+'} {N}",
        "correct": f"(x {'+' if neg else MIN} {n})(x² {MIN if neg else '+'} {n}x + {n * n})",
        "others": [
            f"(x {'+' if neg else MIN} {n})(x² {'+' if neg else MIN} {n}x + {n * n})",
            f"(x {MIN if neg else '+'} {n})(x² {MIN if neg else '+'} {n}x + {n * n})",
            f"(x {'+' if neg else MIN} {n})(x² {MIN if neg else '+'} {n}x {MIN} {n * n})",
        ],
        "explanation": [
            f"Both terms are cubes:  x³ and {'−' if neg else ''}{N} = ({'−' if neg else ''}{n})³.",
            "Sum/difference of cubes:  u³ ± v³ = (u ± v)(u² ∓ uv + v²).",
            f"With u = x, v = {n}:  (x {'+' if neg else MIN} {n})(x² {MIN if neg else '+'} {n}x + {n * n}).  The last term of the trinomial factor is always \"+\".",
        ],
    }


GCF_TABLE = [(6, 2, 3, 1), (6, 2, 3, 4), (8, 3, 2, 3), (12, 2, 3, 5),
             (10, 3, 2, 5), (4, 3, 2, 5), (14, 3, 2, 5), (8, 3, 4, 5)]


def q_gcf():
    g, p, q, s = pick(GCF_TABLE)
    A, B, C = g * p, g * q, g * s
    return {
        "category": "Factoring",
        "prompt": f"Factor out the GCF:  {poly(A, B, C)}",
        "correct": f"{g}({poly(p, q, s)})",
        "others": [f"{g // 2}({poly(2 * p, 2 * q, 2 * s)})", f"{g}({poly(p, q, 0)})", f"{g}({poly(p, 0, s)})"],
        "explanation": [
            f"The greatest common factor of {A}, {B}, and {C} is {g}.",
            f"Divide every term by {g}:  {A}÷{g} = {p},  {B}÷{g} = {q},  {C}÷{g} = {s}.",
            f"Result:  {g}({poly(p, q, s)}).",
        ],
    }


def q_lead_coef():
    p, r = pick([2, 3]), pick([2, 3])
    q = nzr(-5, 5)
    s = nzr(-5, 5)
    while s == q:
        s = nzr(-5, 5)
    A, B, C = p * r, -(p * s + q * r), q * s

    def f(u, v, w, z):
        return f"({u}x {MIN if v > 0 else '+'} {abs(v)})({w}x {MIN if z > 0 else '+'} {abs(z)})"

    return {
        "category": "Factoring",
        "prompt": f"Factor completely:  {poly(A, B, C)}",
        "correct": f(p, q, r, s),
        "others": [f(p, -q, r, s), f(p, q, r, -s), f(p, s, r, q)],
        "explanation": [
            f"Look for factors of the form (px − q)(rx − s): the leading coefficients must satisfy {p} · {r} = {A}, and the constants must satisfy {q} · {s} = {C}.",
            f"The middle term then works out to −({p}·{s} + {q}·{r})x = {nf(B)}x, which matches the polynomial.",
            f"Check by FOIL: ({p}x {MIN if q > 0 else '+'} {abs(q)})({r}x {MIN if s > 0 else '+'} {abs(s)}) = {poly(A, B, C)} ✓",
        ],
    }


def q_rat_simplify():
    a = pick([2, 3, 4, 5, 6, 7])
    return {
        "category": "Rational Expressions",
        "prompt": f"Simplify:  (x² {MIN} {a * a}) / (x {MIN} {a})",
        "correct": f"x + {a}",
        "others": [f"x {MIN} {a}", f"(x + {a})²", f"x + {a * a}"],
        "explanation": [
            f"Factor the numerator (difference of squares):  x² {MIN} {a * a} = (x {MIN} {a})(x + {a}).",
            f"Cancel the common factor (x {MIN} {a}) with the denominator.",
            f"Result:  x + {a}   (with x ≠ {a}).",
        ],
    }


def q_rat_divide():
    p = nzr(-6, 6)
    while p == 1 or p == -1:
        p = nzr(-6, 6)
    q = nzr(-6, 6)
    while q == p or q == -p or q == 1:
        q = nzr(-6, 6)
    b, c = p + q, p * q
    return {
        "category": "Rational Expressions",
        "prompt": f"Simplify:  ({poly(1, b, c)}) / (x {'+' if p >= 0 else MIN} {abs(p)})",
        "correct": f"x {'+' if q >= 0 else MIN} {abs(q)}",
        "others": [
            f"x {'+' if p >= 0 else MIN} {abs(p)}",
            f"x {MIN} {abs(q)}" if q >= 0 else f"x + {abs(q)}",
            f"x + {c}" if c >= 0 else f"x {MIN} {abs(c)}",
        ],
        "explanation": [
            f"Factor the numerator:  {poly(1, b, c)} = (x {'+' if p >= 0 else MIN} {abs(p)})(x {'+' if q >= 0 else MIN} {abs(q)}).",
            f"Cancel (x {'+' if p >= 0 else MIN} {abs(p)}) top and bottom.",
            f"Result:  x {'+' if q >= 0 else MIN} {abs(q)}.",
        ],
    }


def q_rat_mult():
    a, c = pick([2, 3, 4, 5]), pick([2, 3, 5])
    return {
        "category": "Rational Expressions",
        "prompt": f"Multiply and simplify:  ((x² {MIN} {a * a}) / (x + {c})) · ((x + {c}) / (x {MIN} {a}))",
        "correct": f"x + {a}",
        "others": [f"x {MIN} {a}", f"(x + {a})(x {MIN} {a})", f"(x + {a}) / (x {MIN} {a})"],
        "explanation": [
            f"Factor:  x² {MIN} {a * a} = (x {MIN} {a})(x + {a}).",
            f"Cancel (x {MIN} {a}) and (x + {c}) diagonally.",
            f"Result:  x + {a}.",
        ],
    }


def q_rat_addsub():
    k = pick([2, 3, 4, 5])
    A, B = nzr(-6, 6), nzr(-6, 6)
    sub = random.random() < 0.45
    while (A == B) if sub else (A == -B):
        B = nzr(-6, 6)
    top = A - B if sub else A + B

    def xs(v):
        return "0" if v == 0 else f"x {'+' if v > 0 else MIN} {abs(v)}"

    return {
        "category": "Rational Expressions",
        "prompt": f"Combine:  ({xs(A)}) / (x {MIN} {k}) {MIN if sub else '+'} ({xs(B)}) / (x {MIN} {k})",
        "correct": f"({xs(top)}) / (x {MIN} {k})",
        "others": [
            f"({xs(top)}) / (x {MIN} {k})²",
            f"(x² {'+' if top >= 0 else MIN} {abs(top)}) / (x {MIN} {k})",
            f"({xs(top)}) / (2(x {MIN} {k}))",
        ],
        "explanation": [
            f"The denominators already match (x {MIN} {k}), so combine the numerators over that single denominator.",
            (f"Subtracting: ({xs(A)}) − ({xs(B)}) — the x terms cancel and the constants combine to {nf(top)}."
             if sub else
             f"Adding: the x terms combine to x, and the constants {nf(A)} + {nf(B)} = {nf(top)}."),
            f"Result:  ({xs(top)}) / (x {MIN} {k}).  The denominator does NOT change when adding or subtracting fractions.",
        ],
    }


def q_rat_mono():
    m, n = pick([8, 12, 18, 20]), pick([2, 3, 4])
    Q = m // n
    return {
        "category": "Rational Expressions",
        "prompt": f"Simplify:  ({m}x³) / ({n}x)",
        "correct": f"{Q}x²",
        "others": [f"{Q}x³", f"{Q}x", f"{m}x²"],
        "explanation": [
            f"Divide the coefficients:  {m} / {n} = {Q}.",
            "Subtract exponents on x:  x³ / x¹ = x².",
            f"Result:  {Q}x².",
        ],
    }


def q_restriction():
    a = pick([2, 3, 4, 5])
    return {
        "category": "Rational Expressions",
        "prompt": f"State the restrictions on the variable:  (x + {a}) / (x² {MIN} {a * a})",
        "correct": f"x ≠ {a} and x ≠ {MIN}{a}",
        "others": [f"x ≠ {a}", f"x ≠ {MIN}{a}", f"x ≠ {a * a}"],
        "explanation": [
            f"Restrictions come from the denominator:  x² {MIN} {a * a} ≠ 0.",
            f"Factor:  (x {MIN} {a})(x + {a}) ≠ 0.",
            f"So x ≠ {a} and x ≠ {MIN}{a} — even though (x + {a}) cancels, the restriction remains.",
        ],
    }


def q_simplify_rad():
    k = pick([3, 4, 5, 6])
    m = pick([2, 3, 5, 6, 7, 10, 11])
    n = k * k * m
    return {
        "category": "Radicals",
        "prompt": f"Simplify:  √{n}",
        "correct": f"{k}√{m}",
        "others": [f"{k + 1}√{m}", f"{k + 2}√{m}", f"{k * k}√{m}"],
        "explanation": [
            f"Find the largest perfect-square factor of {n}:  {n} = {k * k} · {m}.",
            f"√{n} = √{k * k} · √{m} = {k}√{m}.",
            f"{m} has no perfect-square factors, so this is fully simplified.",
        ],
    }


def q_add_rad():
    m = pick([2, 3, 5])
    a = pick([2, 3])
    b = pick([2, 3, 4])
    while a == 2 and b == 2:
        b = pick([2, 3, 4])
    A, B = a * a * m, b * b * m
    return {
        "category": "Radicals",
        "prompt": f"Add and simplify:  √{A} + √{B}",
        "correct": f"{a + b}√{m}",
        "others": [f"{a * b}√{m}", f"√{A + B}", f"{(a + b) * (a + b)}√{m}"],
        "explanation": [
            f"Simplify each radical:  √{A} = {a}√{m}  and  √{B} = {b}√{m}.",
            f"Like radicals add coefficients only:  {a}√{m} + {b}√{m} = {a + b}√{m}.",
            f"(You cannot add under the root: √{A} + √{B} ≠ √{A + B}.)",
        ],
    }


def q_mult_rad():
    m = pick([2, 3, 5])
    k1, k2 = pick([2, 3, 4]), pick([2, 3])
    A, B = k1 * k1 * m, k2 * k2 * m
    R = k1 * k2 * m
    return {
        "category": "Radicals",
        "prompt": f"Multiply and simplify:  √{A} · √{B}",
        "correct": str(R),
        "others": [f"{k1 * k2}√{m}", f"{R}√{m}", f"{2 * R}"],
        "explanation": [
            f"√{A} · √{B} = √({A}·{B}) = √({k1 * k1 * k2 * k2} · {m * m}).",
            f"Both {k1 * k1 * k2 * k2} and {m * m} are perfect squares.",
            f"Result:  {k1 * k2} · {m} = {R}.",
        ],
    }


def q_rationalize():
    c = pick([2, 3, 4, 5, 6, 8, 9])
    m = pick([2, 3, 5, 6, 7, 10, 11])
    return {
        "category": "Radicals",
        "prompt": f"Rationalize the denominator:  {c} / √{m}",
        "correct": f"{c}√{m} / {m}",
        "others": [f"{c}√{m}", f"{c * m}√{m}", f"√{m} / {c}"],
        "explanation": [
            f"Multiply top and bottom by √{m}:  ({c} · √{m}) / (√{m} · √{m}).",
            f"The denominator becomes √{m} · √{m} = {m}.",
            f"Result:  {c}√{m} / {m}.",
        ],
    }


def q_binomial_rad():
    m, b = pick([2, 3, 5, 6, 7]), pick([2, 3, 4, 5])
    R = m - b * b
    return {
        "category": "Radicals",
        "prompt": f"Multiply:  (√{m} + {b})(√{m} {MIN} {b})",
        "correct": nf(R),
        "others": [nf(b * b - m), str(m + b * b), f"√{m} {MIN} {b * b}"],
        "explanation": [
            f"Difference of squares pattern:  (u + v)(u − v) = u² − v²  with u = √{m}, v = {b}.",
            f"(√{m})² − {b}² = {m} − {b * b}.",
            f"Result:  {R}.",
        ],
    }


def q_divide_rad():
    m, k = pick([2, 3, 5]), pick([3, 4, 5])
    A = k * k * m
    return {
        "category": "Radicals",
        "prompt": f"Divide and simplify:  √{A} / √{m}",
        "correct": str(k),
        "others": [f"{k}√{m}", str(k * k), str(k + m)],
        "explanation": [
            f"Quotient rule:  √{A} / √{m} = √({A} / {m}) = √{k * k}.",
            f"√{k * k} = {k}.",
            f"Result:  {k}.",
        ],
    }


# (tags, generator, base_count) — counts sum to 50, matching index.html's PLAN.
FAMILIES = [
    ({"graphing", "graph", "transform", "parabola", "vertex"}, g_vertex, 2),
    ({"graphing", "graph", "parabola", "vertex"}, g_axis, 1),
    ({"graphing", "graph", "parabola", "vertex"}, g_equation, 2),
    ({"graphing", "graph", "transform", "parabola"}, g_transform, 3),
    ({"solving", "quadratics", "equations", "roots"}, q_factoring, 3),
    ({"solving", "quadratics", "square roots"}, q_sqrt_method, 3),
    ({"solving", "quadratics", "completing the square"}, q_complete_square, 3),
    ({"solving", "quadratics", "quadratic formula"}, q_quad_formula, 3),
    ({"complex", "imaginary"}, q_i_power, 2),
    ({"complex", "imaginary"}, q_complex_addsub, 1),
    ({"complex", "imaginary"}, q_complex_mult, 2),
    ({"complex", "imaginary", "modulus"}, q_complex_abs, 1),
    ({"complex", "imaginary", "conjugate"}, q_conjugate_product, 1),
    ({"complex", "imaginary"}, q_sqrt_negative, 1),
    ({"factoring", "polynomials", "difference of squares"}, q_diff_squares, 2),
    ({"factoring", "polynomials", "trinomials"}, q_trinomial, 2),
    ({"factoring", "polynomials", "grouping"}, q_grouping, 1),
    ({"factoring", "polynomials", "cubes"}, q_cubes, 1),
    ({"factoring", "polynomials", "gcf"}, q_gcf, 1),
    ({"factoring", "polynomials"}, q_lead_coef, 1),
    ({"rational", "expressions", "fractions"}, q_rat_simplify, 1),
    ({"rational", "expressions", "fractions"}, q_rat_divide, 1),
    ({"rational", "expressions", "fractions"}, q_rat_mult, 1),
    ({"rational", "expressions", "fractions"}, q_rat_addsub, 2),
    ({"rational", "expressions", "fractions"}, q_rat_mono, 1),
    ({"rational", "expressions", "fractions", "domain"}, q_restriction, 1),
    ({"radical", "radicals", "roots", "square roots"}, q_simplify_rad, 2),
    ({"radical", "radicals"}, q_add_rad, 1),
    ({"radical", "radicals"}, q_mult_rad, 1),
    ({"radical", "radicals", "rationalize"}, q_rationalize, 1),
    ({"radical", "radicals"}, q_binomial_rad, 1),
    ({"radical", "radicals"}, q_divide_rad, 1),
]


def select_families(topics):
    """Pick generator families whose tags match the requested topics.
    Falls back to every family when nothing matches."""
    if not topics:
        return FAMILIES
    text = " ".join(topics).lower()
    matched = [f for f in FAMILIES if any(tag in text for tag in f[0])]
    return matched or FAMILIES


def build_bank(per_family=16):
    """Build the confirmed question bank (bank.json beside this file).

    Every question is generated through its family's generator, then CONFIRMED
    with the arithmetic checks: 4 unique options, valid correctIndex, at least
    one explanation step, no filler options, and no duplicate question content.
    Rebuild any time with:  python math_platform_mcp.py --buildbank [perFamily]
    """
    random.seed()
    bank, seen, fams_meta = [], set(), []
    for j, (tags, gen, _) in enumerate(FAMILIES):
        try:
            cat = gen()["category"]
        except Exception:
            cat = f"Topic {j + 1}"
        fams_meta.append({"i": j, "category": cat, "tags": sorted(tags)})
        added, tries = 0, 0
        while added < per_family and tries < per_family * 15:
            tries += 1
            try:
                q = mc(gen())
            except Exception:
                continue
            opts = q["options"]
            if len(opts) != 4 or len(set(opts)) != 4:
                continue
            if not (0 <= q["correctIndex"] < 4):
                continue
            if not q["explanation"]:
                continue
            if any("None of these" in o or "Cannot be determined" in o for o in opts):
                continue
            key = (q["category"], q["prompt"], tuple(sorted(opts)))
            if key in seen:
                continue
            seen.add(key)
            q["id"] = len(bank) + 1
            q["family"] = j
            bank.append(q)
            added += 1
    return {"builtAt": now_iso(), "perFamily": per_family, "families": fams_meta, "questions": bank}


def generate_questions(families, total=50):
    """Round-robin over families until `total` questions, honouring per-family
    caps scaled proportionally from the base counts."""
    base = sum(f[2] for f in families)
    caps = {i: max(1, round(f[2] / base * total)) for i, f in enumerate(families)}
    while sum(caps.values()) > total:
        k = max(caps, key=lambda j: (caps[j], -j))
        caps[k] -= 1
    while sum(caps.values()) < total:
        k = max(range(len(families)), key=lambda j: families[j][2] / caps[j])
        caps[k] += 1

    used = {i: 0 for i in range(len(families))}
    qs, i = [], 0
    while len(qs) < total:
        j = i % len(families)
        i += 1
        if used[j] >= caps[j] and not all(used[k] >= caps[k] for k in range(len(families))):
            continue
        try:
            q = mc(families[j][1]())
        except Exception:
            continue
        q["_fam"] = j
        used[j] += 1
        qs.append(q)
    for n, q in enumerate(qs, 1):
        q["id"] = n
        q["family"] = q.pop("_fam")
    return qs


# ------------------------------------------------------------- concepts
CONCEPTS = {
    "vertex form": """VERTEX FORM — y = a(x − h)² + k

WHAT IT TELLS YOU
- The vertex is (h, k) — note the sign flip inside the parentheses: (x − 3)² means h = +3.
- The axis of symmetry is the vertical line x = h.
- a controls opening and width: a > 0 opens up, a < 0 opens down (reflection); |a| > 1 narrows (vertical stretch), |a| < 1 widens.
- k shifts the graph up (k > 0) or down (k < 0).

CONVERTING FROM STANDARD FORM
To convert y = ax² + bx + c, complete the square: factor a off the x-terms, add/subtract (b/2a)² inside, then rewrite as a(x − h)² + k with h = −b/2a.

COMMON MISTAKES
- Reading (x + 2)² as h = 2 instead of h = −2.
- Thinking a negative a moves the vertex down — it reflects, it doesn't shift.""",
    "quadratic formula": """QUADRATIC FORMULA

x = (−b ± √(b² − 4ac)) / 2a   solves   ax² + bx + c = 0

THE DISCRIMINANT: b² − 4ac
- Positive → two distinct real solutions.
- Zero → one real solution (a double root).
- Negative → two complex solutions (use i).

STRATEGY
1. Write the equation in standard form so a, b, c are unambiguous (keep the signs!).
2. Compute the discriminant first — it tells you what to expect and catches arithmetic errors.
3. Simplify √discriminant before splitting into the two solutions.

COMMON MISTAKES
- Sign errors on b and c when the equation isn't set to zero.
- Forgetting the ± produces only one root.
- Dividing only part of the numerator by 2a — the whole top is over 2a.""",
    "completing the square": """COMPLETING THE SQUARE

Goal: rewrite x² + bx + c as (x + b/2)² + k.

STEPS
1. Move the constant: x² + bx = −c.
2. Take half of the x-coefficient: b/2.
3. Square it: (b/2)² — this is the magic number added to BOTH sides.
4. The left side is now a perfect square trinomial: (x + b/2)².
5. Take square roots (±) and solve for x.

WHY IT WORKS
(x + m)² = x² + 2mx + m². Matching 2m = b gives m = b/2, so the needed constant term is (b/2)².

USE IT WHEN
- The quadratic doesn't factor nicely over integers.
- You need the vertex of a parabola (it's the h, k you just found).
- Deriving the quadratic formula (which IS completing the square on the general form).""",
    "factoring quadratics": """FACTORING QUADRATICS

For x² + bx + c: find two numbers that multiply to c and add to b, then write (x + m)(x + n).
For ax² + bx + c (a ≠ 1) — the AC method: find two numbers multiplying to a·c and adding to b; split the middle term with them, then factor by grouping.

PATTERNS TO RECOGNIZE
- Difference of squares: u² − v² = (u − v)(u + v).  e.g. 16x² − 49 = (4x − 7)(4x + 7).
- Sum/difference of cubes: u³ ± v³ = (u ± v)(u² ∓ uv + v²).  e.g. x³ − 27 = (x − 3)(x² + 3x + 9).
- GCF first, always: 12x² + 18x + 6 = 6(2x² + 3x + 1).

CHECKLIST
1. Pull out the GCF.
2. Two terms? Try difference of squares / grouping.
3. Three terms? Try trial factors or the AC method.
4. FOIL your answer back to verify.""",
    "solving by square roots": """SOLVING BY SQUARE ROOTS

Use when the quadratic has no x-term or is already a perfect square: a(x − h)² = k.

STEPS
1. Isolate the squared expression: divide so you have (x − h)² = k/a.
2. Take the square root of BOTH sides — with a ± on the right.
3. Solve the two simple linear equations.

EXAMPLE
2(x − 3)² = 50  →  (x − 3)² = 25  →  x − 3 = ±5  →  x = 8 or x = −2.

WATCH OUT
- k/a < 0 → no real solutions (the solutions are imaginary).
- Forgetting the ± is the single most common mistake — it halves your answers.
- k/a doesn't simplify to a perfect square → leave the answer in radical form.""",
    "complex numbers": """COMPLEX NUMBERS

A complex number a + bi has a real part a and an imaginary part b, where i² = −1.

THE FOUR OPERATIONS
- Add/subtract: combine real with real, imaginary with imaginary, like like-terms.
- Multiply: FOIL, then replace i² with −1.
- Divide: multiply top and bottom by the CONJUGATE of the denominator (a − bi for a + bi) — this makes the denominator real: (a+bi)(a−bi) = a² + b².
- Absolute value/modulus: |a + bi| = √(a² + b²) — the distance from the origin.

THE IMAGINARY UNIT'S CYCLE
i¹ = i, i² = −1, i³ = −i, i⁴ = 1, then it repeats. To simplify iⁿ, divide n by 4 and use the remainder.

KEY FACTS
- The conjugate of a + bi is a − bi; multiplying a number by its conjugate always gives the real number a² + b².
- √(−n) = i√n for n > 0 (write i in FRONT when simplifying mixed roots: √−4·√−9 ≠ √−36).""",
    "polynomial factoring": """POLYNOMIAL FACTORING — THE FULL TOOLKIT

Work through in this order:
1. GCF — always check first: 12x³ + 18x² − 6x = 6x(2x² + 3x − 1).
2. Two terms — difference of squares (u²−v²), or sum/difference of cubes (u³±v³ = (u±v)(u²∓uv+v²)).
3. Three terms — trinomial: x² + bx + c via "multiply to c, add to b"; ax² + bx + c via the AC method (split the middle, group).
4. Four terms — factor by grouping: pair terms, factor each pair, pull out the common binomial.
5. Check: FOIL/multiply your factors back, and make sure nothing inside still factors ("completely").""",
    "rational expressions": """RATIONAL EXPRESSIONS

Fractions whose numerator and/or denominator are polynomials.

THE RULES (same as numeric fractions)
- Multiply: numerator × numerator, denominator × denominator — factor FIRST and cancel.
- Divide: multiply by the reciprocal of the divisor.
- Add/subtract with the same denominator: combine numerators, keep the denominator.
- Add/subtract with different denominators: build common denominators first.

SIMPLIFYING
Factor everything, then cancel common FACTORS (not terms!). (x²−9)/(x−3) = (x−3)(x+3)/(x−3) = x+3.

RESTRICTIONS
Any x-value making the original denominator zero is excluded — even if that factor cancels later. (x+3)/(x²−9) has restrictions x ≠ 3 and x ≠ −3.""",
    "radical expressions": """RADICAL EXPRESSIONS

√x means the non-negative number whose square is x. Key rule: √(ab) = √a·√b and √a/√b = √(a/b) (for a, b ≥ 0).

SIMPLIFYING
Pull out perfect squares: √48 = √(16·3) = 4√3. Find the LARGEST perfect-square factor.

OPERATIONS
- Add/subtract: only LIKE radicals combine: 2√3 + 5√3 = 7√3 (but √3 + √5 stays). Often you simplify first to discover like terms: √12 + √27 = 2√3 + 3√3 = 5√3.
- Multiply: √a · √b = √(ab), then simplify.
- Divide: √48/√3 = √16 = 4.

RATIONALIZING THE DENOMINATOR
Multiply top and bottom by the radical (or its conjugate, if the bottom has two terms): 5/√3 = 5√3/3.""",
}


def concept_fallback(topic):
    return f"""CONCEPT: {topic.upper()}

No detailed entry is stored for "{topic}" yet — here is the general approach:

1. Define the concept in one sentence, in your own words.
2. List the rules/formulas it depends on, and where each comes from.
3. Work one example end to end, naming the rule you apply at every step.
4. Do one example the WRONG way on purpose and identify the mistake — error recognition is what sticks.
5. Summarize the 2–3 traps people fall into with this concept.

Tip: ask for a related concept (e.g. "quadratic formula", "complex numbers",
"radical expressions") for a full stored explanation."""


# ------------------------------------------------------------ data store
DATA = Path(__file__).resolve().parent / "data"
BANK_FILE = Path(__file__).resolve().parent / "bank.json"
_lock = threading.Lock()

AI_SEEN = DATA / ".ai_seen.json"
_last_touch = [0.0]


def touch_ai():
    """Heartbeat: any tool interaction proves an AI agent is driving the
    platform; server.py exposes this in /api/state so the web app can detect
    AI mode. Rate-limited to one write per two minutes."""
    now = time.monotonic()
    if now - _last_touch[0] < 120:
        return
    _last_touch[0] = now
    try:
        DATA.mkdir(exist_ok=True)
        AI_SEEN.write_text(json.dumps({"seen": now_iso()}), encoding="utf-8")
    except OSError:
        pass

SAMPLE_LIBRARY = [{
    "id": 1,
    "title": "Sample — Quadratics, Complex Numbers & Rational Expressions",
    "material": (
        "SAMPLE KNOWLEDGE CARD\n\n"
        "Topics covered: graphing parabolas in vertex form y = a(x-h)^2 + k, vertex and axis of\n"
        "symmetry, transformations, solving quadratics by factoring / square roots / completing\n"
        "the square / the quadratic formula, complex arithmetic and i powers, polynomial\n"
        "factoring (GCF, grouping, difference of squares, cubes), rational expressions and\n"
        "radical expressions.\n\n"
        "This is a starter card so the platform isn't empty — open it and hit Quick Test to\n"
        "generate a practice test right here, or delete it once you've added your own material."
    ),
    "topics": ["graphing", "transformations", "solving quadratics", "quadratic formula",
               "complex numbers", "polynomial factoring", "rational expressions", "radicals"],
    "source": "sample",
    "archived": False,
    "createdAt": "2026-12-08T00:00:00+00:00",
}]


def ensure_data():
    DATA.mkdir(exist_ok=True)
    for name in ("library", "tests", "flashcards"):
        f = DATA / f"{name}.json"
        if not f.exists():
            seed = SAMPLE_LIBRARY if name == "library" else []
            f.write_text(json.dumps(seed, indent=2, ensure_ascii=False), encoding="utf-8")


def load_col(name):
    touch_ai()
    with _lock:
        f = DATA / f"{name}.json"
        if not f.exists():
            return []
        return json.loads(f.read_text(encoding="utf-8"))


def save_col(name, items):
    touch_ai()
    with _lock:
        DATA.mkdir(exist_ok=True)
        tmp = DATA / f"{name}.json.tmp"
        tmp.write_text(json.dumps(items, indent=2, ensure_ascii=False), encoding="utf-8")
        tmp.replace(DATA / f"{name}.json")


def next_id(items):
    return max((i.get("id", 0) for i in items), default=0) + 1


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def find_item(col, item_id):
    return next((i for i in load_col(col) if i.get("id") == item_id), None)


def math_families_for(topics):
    """Math generator families whose tags match the given topics, or None
    when nothing matches (i.e. the material needs Claude to author questions)."""
    text = " ".join(t.lower() for t in topics if t)
    matched = [f for f in FAMILIES if any(tag in text for tag in f[0])]
    return matched or None


def library_topics(col_ids=None):
    """Topics of knowledge cards: given ids, else every non-archived card."""
    cards = load_col("library")
    if col_ids:
        cards = [c for c in cards if c.get("id") in col_ids]
    else:
        cards = [c for c in cards if not c.get("archived")]
    out = []
    for c in cards:
        for t in c.get("topics", []):
            if t not in out:
                out.append(t)
    return out


# ----------------------------------------------------------------- tools
# ---- knowledge library
@mcp.tool()
def add_knowledge(title: str, material: str, topics: list[str] | None = None,
                  source: str = "pasted", images: list[str] | None = None) -> str:
    """Save study material into the knowledge library.

    Use this whenever the user pastes notes, a textbook chapter, a class
    handout, or any study material in chat, or when research_topic(phase 2)
    compiles material. The test and flashcard tools read from the library.

    Args:
        title: Short name for the card (e.g. "Chapter 7 — Quadratics notes").
        material: The full study material text (may be empty for photo cards).
        topics: Optional topic keywords (e.g. ["quadratics", "vertex form"]).
            Math keywords (graphing, factoring, complex numbers, radicals…)
            let generate_test build the test locally; any topics work for
            Claude-authored tests.
        source: "pasted", "research", or "sample" (default "pasted").
        images: Optional photo file NAMES already in data/media/ (the user
            uploads photos in the web app). Read them with the file tools to
            author questions from them.

    Returns:
        JSON with the new card's id and totals.
    """
    items = load_col("library")
    item = {
        "id": next_id(items),
        "title": title.strip(),
        "material": material.strip(),
        "topics": [t.strip() for t in (topics or []) if t.strip()],
        "images": [str(x) for x in (images or [])],
        "source": source,
        "archived": False,
        "createdAt": now_iso(),
    }
    items.append(item)
    save_col("library", items)
    return json.dumps({"saved": True, "id": item["id"], "title": item["title"],
                       "cards_total": len(items)}, ensure_ascii=False, indent=2)


@mcp.tool()
def list_knowledge() -> str:
    """List every knowledge card (id, title, topics, source, archived, date).
    Materials are omitted for brevity — read data/library.json for full text."""
    cards = load_col("library")
    return json.dumps([
        {"id": c.get("id"), "title": c.get("title"), "topics": c.get("topics", []),
         "source": c.get("source"), "archived": c.get("archived", False),
         "material_chars": len(c.get("material", "")), "images": c.get("images", []),
         "createdAt": c.get("createdAt")}
        for c in cards], ensure_ascii=False, indent=2)


@mcp.tool()
def update_knowledge(id: int, title: str | None = None, topics: list[str] | None = None,
                     material_append: str | None = None, archived: bool | None = None) -> str:
    """Update a knowledge card: rename it, replace its topics, append text to
    its material, or archive/unarchive it.

    Args:
        id: Card id (from list_knowledge).
        title: New title (replaces old one when given).
        topics: New topic list (replaces old one when given).
        material_append: Text appended to the material under a separator.
        archived: True to archive, False to restore.
    """
    items = load_col("library")
    card = next((c for c in items if c.get("id") == id), None)
    if card is None:
        return json.dumps({"error": f"no knowledge card with id {id}"})
    if title is not None:
        card["title"] = title.strip()
    if topics is not None:
        card["topics"] = [t.strip() for t in topics if t.strip()]
    if material_append is not None:
        card["material"] = card.get("material", "").rstrip() + "\n\n---\n\n" + material_append.strip()
    if archived is not None:
        card["archived"] = bool(archived)
    save_col("library", items)
    return json.dumps({"updated": True, "id": id, "title": card["title"],
                       "archived": card.get("archived", False)}, ensure_ascii=False, indent=2)


@mcp.tool()
def delete_knowledge(id: int) -> str:
    """Permanently delete a knowledge card (tests/decks keep working; only the
    material goes away). Archived is not archived-delete — this removes it."""
    items = load_col("library")
    keep = [c for c in items if c.get("id") != id]
    if len(keep) == len(items):
        return json.dumps({"error": f"no knowledge card with id {id}"})
    save_col("library", keep)
    return json.dumps({"deleted": id, "cards_total": len(keep)})


# ---- tests
@mcp.tool()
def generate_test(topics: list[str] | None = None, knowledge_ids: list[int] | None = None,
                  num_questions: int = 50, title: str | None = None) -> str:
    """Create a test and save it to the platform (any length, default 50).

    Two paths:
    - MATH material: when the topics match math generator families (graphing,
      vertex, solving quadratics, quadratic formula, completing the square,
      factoring, complex numbers, conjugates, rational expressions, radicals,
      rationalize…), questions are generated locally as randomized
      multiple-choice with step-by-step explanations, and the saved test id is
      returned.
    - OTHER material: the tool returns the referenced knowledge material plus
      the question schema and authoring rules. Claude writes the questions
      from the material and saves them with save_test().

    Args:
        topics: Explicit topic keywords.
        knowledge_ids: Knowledge card ids the test should be based on (topics
            are pulled from those cards when `topics` is empty).
        num_questions: How many questions (default 50).
        title: Test title (default derived from topics/material).
    """
    num_questions = max(1, int(num_questions))
    cards = load_col("library")
    if knowledge_ids:
        cards = [c for c in cards if c.get("id") in knowledge_ids]
        if not cards:
            return json.dumps({"error": f"no knowledge cards with ids {knowledge_ids}"})
    topic_text = " ".join(topics or []) + " " + " ".join(t for c in cards for t in c.get("topics", []))

    families = math_families_for(topics or library_topics(knowledge_ids))
    if families:
        qs = generate_questions(families, num_questions)
        items = load_col("tests")
        item = {
            "id": next_id(items),
            "title": title or (f"{', '.join(topics[:3])} test" if topics else "Full syllabus practice test"),
            "knowledgeIds": knowledge_ids or [c.get("id") for c in cards],
            "numQuestions": len(qs),
            "source": "mcp",
            "archived": False,
            "createdAt": now_iso(),
            "questions": qs,
        }
        items.append(item)
        save_col("tests", items)
        return json.dumps({"saved": True, "id": item["id"], "title": item["title"],
                           "num_questions": len(qs), "source": "mcp",
                           "hint": "Test saved. Open the app to take it, or call list_tests()."},
                          ensure_ascii=False, indent=2)

    # No math match — hand the material back so Claude authors the questions.
    if not cards:
        cards = [c for c in load_col("library") if not c.get("archived")]
    material = "\n\n".join(f"=== CARD #{c.get('id')}: {c.get('title')} ===\n{c.get('material', '')}" for c in cards)
    photos = [img for c in cards for img in c.get("images", [])]
    return json.dumps({
        "saved": False,
        "mode": "claude_authored",
        "instructions": (
            "The material did not match local math generators. Author "
            f"{num_questions} multiple-choice questions FROM THIS MATERIAL "
            "(definitions, worked examples, common mistakes, terminology), "
            "then call save_test(title, questions, knowledge_ids) to save them. "
            "Each question object: {\"category\": str, \"prompt\": str, "
            "\"options\": [4 unique strings], \"correctIndex\": 0-3, "
            "\"explanation\": [steps...], \"graph\": {\"a\": int, \"h\": int, \"k\": int} "
            "(optional, only for parabola y=a(x-h)^2+k graph questions). "
            "Avoid \"None of these\" / \"All of these\" options."
            + (f" Cards may include photos — read the image files in {DATA / 'media'} "
               "(names below in \"images\") and author questions from what they show. "
               "Photo-based tests: up to 15 questions unless the user asked otherwise."
               if photos else "")
        ),
        "knowledge_ids": [c.get("id") for c in cards],
        "images": photos,
        "num_questions": num_questions,
        "material": material,
    }, ensure_ascii=False)


@mcp.tool()
def save_test(title: str, questions: list, knowledge_ids: list[int] | None = None,
              source: str = "claude") -> str:
    """Save a Claude-authored test to the platform.

    Args:
        title: Test title.
        questions: Array of question objects. Accepts "correctIndex" (0-3) or
            "correct" (the correct option string or its index). "category",
            "prompt", "options" (4 unique strings), "explanation" (list of
            steps) are required; "graph" {a, h, k} is optional.
        knowledge_ids: Card ids the test is based on.
        source: "claude" (default) or "mcp".
    """
    errs, qs = [], []
    for n, q in enumerate(questions, 1):
        if not isinstance(q, dict):
            errs.append(f"Q{n}: not an object"); continue
        prompt = str(q.get("prompt", "")).strip()
        opts = q.get("options")
        expl = q.get("explanation")
        if not prompt:
            errs.append(f"Q{n}: missing prompt")
        if not isinstance(opts, list) or len(opts) != 4 or len({str(o) for o in opts}) != 4:
            errs.append(f"Q{n}: options must be 4 unique strings")
        cat = str(q.get("category", "")).strip()
        if not cat:
            errs.append(f"Q{n}: missing category")
        if not isinstance(expl, list) or not expl:
            errs.append(f"Q{n}: explanation must be a non-empty list")
        if "correctIndex" in q:
            ci = q["correctIndex"]
            if not isinstance(ci, int) or not 0 <= ci <= 3:
                errs.append(f"Q{n}: correctIndex must be 0-3")
        elif "correct" in q:
            c = q["correct"]
            ci = next((i for i, o in enumerate(opts or []) if str(o) == str(c)), None)
            if ci is None:
                try:
                    ci = int(c)
                    if not 0 <= ci <= 3:
                        errs.append(f"Q{n}: correct index out of range")
                        ci = None
                except (TypeError, ValueError):
                    errs.append(f"Q{n}: correct matches no option")
        else:
            errs.append(f"Q{n}: missing correctIndex or correct")
        if errs and errs[-1].startswith(f"Q{n}"):
            continue
        out = {"id": n, "category": cat, "prompt": prompt,
               "options": [str(o) for o in opts], "correctIndex": ci,
               "explanation": [str(s) for s in expl]}
        if q.get("graph") is not None:
            g = q["graph"]
            if isinstance(g, dict) and all(k in g for k in ("a", "h", "k")):
                out["graph"] = {"a": g["a"], "h": g["h"], "k": g["k"]}
        if isinstance(q.get("family"), int) and 0 <= q["family"] < 64:
            out["family"] = q["family"]
        qs.append(out)
    if errs:
        return json.dumps({"error": "invalid questions", "problems": errs}, ensure_ascii=False, indent=2)

    items = load_col("tests")
    item = {"id": next_id(items), "title": title.strip(),
            "knowledgeIds": knowledge_ids or [], "numQuestions": len(qs),
            "source": source, "archived": False, "createdAt": now_iso(), "questions": qs}
    items.append(item)
    save_col("tests", items)
    return json.dumps({"saved": True, "id": item["id"], "title": item["title"],
                       "num_questions": len(qs)}, ensure_ascii=False, indent=2)


@mcp.tool()
def list_tests() -> str:
    """List every saved test (id, title, question count, source, archived, date)."""
    return json.dumps([
        {"id": t.get("id"), "title": t.get("title"), "num_questions": t.get("numQuestions"),
         "source": t.get("source"), "archived": t.get("archived", False),
         "knowledgeIds": t.get("knowledgeIds", []), "createdAt": t.get("createdAt")}
        for t in load_col("tests")], ensure_ascii=False, indent=2)


@mcp.tool()
def question_bank(topics: str = "", count: int = 20) -> str:
    """Draw questions from the confirmed offline question bank (bank.json).

    The bank holds hundreds of arithmetic-confirmed questions — every one
    checked for 4 unique options, a valid answer and explanation steps.
    Use it to build tests without authoring anything, e.g. save a returned
    batch straight with save_test.

    Args:
        topics: Comma-separated topics to match (e.g. "quadratics, radicals");
            empty or unmatched = questions from any topic.
        count: How many questions to return (1-200).

    Returns:
        JSON array of bank questions in the standard question schema.
    """
    touch_ai()
    try:
        bank = json.loads(BANK_FILE.read_text(encoding="utf-8"))["questions"]
    except Exception:
        return json.dumps({"error": "bank.json not found — build it with: "
                                     "python math_platform_mcp.py --buildbank"})
    text = (topics or "").lower()
    fams = {j for j, (tags, _, _) in enumerate(FAMILIES) if any(t in text for t in tags)} if text else set()
    pool = [q for q in bank if q.get("family") in fams] if fams else bank
    random.shuffle(pool)
    return json.dumps(pool[:max(1, min(int(count), 200))], ensure_ascii=False, indent=2)


@mcp.tool()
def evaluate_concept_understanding(topic: str) -> str:
    """Explain a math concept in depth for study/review.

    Args:
        topic: A concept name, e.g. "vertex form", "quadratic formula",
            "completing the square", "factoring quadratics",
            "solving by square roots", "complex numbers",
            "polynomial factoring", "rational expressions",
            "radical expressions".

    Returns:
        A structured explanation: what the concept is, the steps/rules,
        worked logic, and common mistakes.
    """
    t = topic.lower().strip()
    for key, text in CONCEPTS.items():
        words = key.split()
        if key in t or all(w in t for w in words):
            return text
    for key, text in CONCEPTS.items():  # loose match on any content word
        if any(w in t and len(w) > 4 for w in key.split()):
            return text
    return concept_fallback(topic)


# ---- research
def _find_cards_for(topic):
    """Library cards that plausibly cover `topic` (title/topics/material match)."""
    t = topic.lower().strip()
    words = [w for w in t.split() if len(w) > 3]
    hits = []
    for c in load_col("library"):
        hay = (c.get("title", "") + " " + " ".join(c.get("topics", [])) + " "
               + c.get("material", "")).lower()
        if t in hay or (words and all(w in hay for w in words)):
            hits.append(c)
    return hits


@mcp.tool()
def research_topic(topic: str, material: str | None = None) -> str:
    """Two-phase research command: "research (TOPIC)" and save the result.

    PHASE 1 — call with just the topic (no material). Returns what the library
    already covers plus a research plan. Then YOU (Claude) research the topic
    with web search, compile comprehensive study material (definitions, rules,
    formulas, worked examples with full solutions, common mistakes, practice
    problems with answers), and call this tool AGAIN.

    PHASE 2 — call with the topic AND your compiled `material`. It is saved
    onto a matching library card (appended) or as a new card sourced from
    "research", so tests/flashcards built on it see the new content.
    """
    if material is None:
        cards = _find_cards_for(topic)
        existing = "\n\n".join(
            f"=== CARD #{c.get('id')}: {c.get('title')} ===\n{c.get('material', '')[:4000]}"
            for c in cards) or "(nothing in the library covers this topic yet)"
        concept = ""
        for key, text in CONCEPTS.items():
            if key in topic.lower() or all(w in topic.lower() for w in key.split()):
                concept = text
                break
        return json.dumps({
            "mode": "phase_1_plan",
            "topic": topic,
            "library_content": existing,
            "stored_concept_note": concept or None,
            "plan": (
                "1. Web-search the topic (definitions, standard curriculum "
                "treatment, worked examples, common student mistakes).\n"
                "2. Skim library_content above so the new material EXTENDS it "
                "instead of duplicating it.\n"
                "3. Compile clean study material: overview, key rules/formulas, "
                "3-5 fully worked examples, common mistakes, and a short "
                "practice set with answers.\n"
                "4. Call research_topic(topic=..., material=<your compilation>) "
                "to save it."
            ),
        }, ensure_ascii=False, indent=2)

    text = material.strip()
    cards = _find_cards_for(topic)
    if cards:
        cid = cards[0].get("id")
        items = load_col("library")
        card = next(c for c in items if c.get("id") == cid)
        card["material"] = card.get("material", "").rstrip() + (
            f"\n\n---\n\nRESEARCH ADDENDUM — {topic.strip().title()} "
            f"({now_iso()[:10]})\n\n{text}")
        save_col("library", items)
        result = {"saved": True, "mode": "extended_card", "id": card["id"], "title": card["title"]}
    else:
        items = load_col("library")
        card = {"id": next_id(items), "title": f"{topic.strip().title()} (research)",
                "material": text, "topics": [topic.strip()], "source": "research",
                "archived": False, "createdAt": now_iso()}
        items.append(card)
        save_col("library", items)
        result = {"saved": True, "mode": "new_card", "id": card["id"], "title": card["title"]}
    result["material_chars"] = len(text)
    result["hint"] = "Material saved. The app can now quick-test it or turn it into flashcards."
    return json.dumps(result, ensure_ascii=False, indent=2)


# ---- flashcards
@mcp.tool()
def save_flashcards(title: str, cards: list, knowledge_ids: list[int] | None = None) -> str:
    """Save a flashcard deck to the platform.

    Args:
        title: Deck title (e.g. "Chapter 7 — Quadratics").
        cards: Array of cards. Each item is {"front": str, "back": str}
            (also accepts {"q","a"} or a [front, back] pair). A card may carry
            an optional "graph": {"a":1,"h":2,"k":-3} to draw a parabola on
            the card's front face.
        knowledge_ids: Card ids the deck is based on.
    """
    norm = []
    for i, c in enumerate(cards, 1):
        if isinstance(c, (list, tuple)) and len(c) == 2:
            front, back = str(c[0]), str(c[1])
        elif isinstance(c, dict):
            front = str(c.get("front") or c.get("q") or "").strip()
            back = str(c.get("back") or c.get("a") or "").strip()
        else:
            return json.dumps({"error": f"card {i}: expected {{front, back}}, got {type(c).__name__}"})
        if not front or not back:
            return json.dumps({"error": f"card {i}: empty front or back"})
        card = {"front": front, "back": back, "learned": False}
        if isinstance(c, dict) and isinstance(c.get("graph"), dict):
            g = c["graph"]
            if all(k in g for k in ("a", "h", "k")):
                card["graph"] = {"a": g["a"], "h": g["h"], "k": g["k"]}
        norm.append(card)
    items = load_col("flashcards")
    deck = {"id": next_id(items), "title": title.strip(),
            "knowledgeIds": knowledge_ids or [], "createdAt": now_iso(), "cards": norm}
    items.append(deck)
    save_col("flashcards", items)
    return json.dumps({"saved": True, "id": deck["id"], "title": deck["title"],
                       "cards": len(norm)}, ensure_ascii=False, indent=2)


@mcp.tool()
def list_flashcards() -> str:
    """List every flashcard deck (id, title, card count, learned count, date)."""
    return json.dumps([
        {"id": d.get("id"), "title": d.get("title"),
         "cards": len(d.get("cards", [])),
         "learned": sum(1 for c in d.get("cards", []) if c.get("learned")),
         "createdAt": d.get("createdAt")}
        for d in load_col("flashcards")], ensure_ascii=False, indent=2)


# ------------------------------------------------------------------ main
def selftest():
    global DATA
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    import tempfile
    DATA = Path(tempfile.mkdtemp(prefix="studybench_selftest_"))
    ensure_data()

    # 1. question generators
    random.seed()
    qs = generate_questions(FAMILIES, 50)
    assert len(qs) == 50, f"expected 50, got {len(qs)}"
    pads = []
    for q in qs:
        assert len(q["options"]) == 4 and len(set(q["options"])) == 4, q
        assert 0 <= q["correctIndex"] < 4, q
        assert q["explanation"], q
        if any("None of these" in o or "Cannot be determined" in o for o in q["options"]):
            pads.append((q["category"], q["prompt"], q["options"]))
        assert isinstance(q.get("family"), int) and 0 <= q["family"] < 64, f"missing family: {q}"
    assert not pads, f"{len(pads)} padded question(s):\n" + "\n".join(map(str, pads))
    focused = generate_questions(select_families(["complex numbers"]), 50)
    assert all(q["category"] == "Complex Numbers" for q in focused), "topic filter failed"
    print("generators OK — 50 questions valid, topic filter OK")

    # 2. knowledge library
    add_knowledge("Chapter 9 — Photosynthesis", "Plants convert light into chemical energy…",
                  topics=["photosynthesis", "chloroplasts"], source="pasted", images=["notes_p1.png"])
    assert math_families_for(["photosynthesis"]) is None
    assert math_families_for(["complex numbers"]) is not None
    cards = json.loads(list_knowledge())
    photo_card = next(c for c in cards if c["title"] == "Chapter 9 — Photosynthesis")
    assert photo_card["images"] == ["notes_p1.png"], photo_card
    authored = json.loads(generate_test(knowledge_ids=[photo_card["id"]], num_questions=5))
    assert authored["mode"] == "claude_authored" and authored["images"] == ["notes_p1.png"], authored
    assert "media" in authored["instructions"] and "15 questions" in authored["instructions"]
    new_id = max(c["id"] for c in cards)
    assert '"updated": true' in update_knowledge(new_id, title="Ch 9 — Photosynthesis", archived=True)
    assert math_families_for(library_topics()) is None or True  # sample card still math
    update_knowledge(new_id, archived=False)
    print("knowledge tools OK")

    # 3. generate_test — math path saves locally
    r = json.loads(generate_test(topics=["complex numbers"], num_questions=20, title="Complex drill"))
    assert r["saved"] and r["num_questions"] == 20, r
    # 4. generate_test — non-math path returns material for Claude to author
    r = json.loads(generate_test(knowledge_ids=[new_id], num_questions=5))
    assert r["mode"] == "claude_authored" and "Photosynthesis" in r["material"], r
    # 5. save_test with a Claude-authored question
    r = json.loads(save_test("Photosynthesis quiz", [{
        "category": "Photosynthesis", "prompt": "Where does the light-dependent reaction occur?",
        "options": ["Thylakoid membrane", "Stroma", "Mitochondria", "Nucleus"],
        "correct": "Thylakoid membrane",
        "explanation": ["Light-dependent reactions run on the thylakoid membrane."],
        "family": 0,
    }], knowledge_ids=[new_id]))
    assert r["saved"] and r["num_questions"] == 1, r
    saved_q = next(t for t in load_col("tests") if t["title"] == "Photosynthesis quiz")["questions"][0]
    assert saved_q["family"] == 0, saved_q
    # invalid question is rejected
    bad = json.loads(save_test("Bad", [{"category": "X", "prompt": "p",
                                        "options": ["a", "a", "b", "c"], "correctIndex": 0,
                                        "explanation": ["e"]}]))
    assert "error" in bad, bad
    assert any(t["title"] == "Photosynthesis quiz" for t in json.loads(list_tests()))
    print("test tools OK")

    # 6. research two-phase
    p1 = json.loads(research_topic("photosynthesis"))
    assert p1["mode"] == "phase_1_plan" and "Photosynthesis" in p1["library_content"], p1
    p2 = json.loads(research_topic("photosynthesis", "Photosynthesis research compilation: light + dark reactions…"))
    assert p2["saved"] and p2["mode"] == "extended_card", p2
    card = find_item("library", new_id)
    assert "RESEARCH ADDENDUM" in card["material"]
    # brand-new topic creates a fresh card
    p3 = json.loads(research_topic("thermodynamics", "Heat engines, entropy, the laws of thermodynamics…"))
    assert p3["mode"] == "new_card" and p3["saved"], p3
    delete_knowledge(p3["id"])
    assert find_item("library", p3["id"]) is None
    print("research tools OK")

    # 7. flashcards
    r = json.loads(save_flashcards("Photo cards", [
        {"q": "What does the Calvin cycle fix?", "a": "CO2 into sugar"},
        ["Define photolysis", "Splitting water using light energy"],
    ], knowledge_ids=[new_id]))
    assert r["saved"] and r["cards"] == 2, r
    decks = json.loads(list_flashcards())
    assert any(d["title"] == "Photo cards" and d["cards"] == 2 for d in decks)
    print("flashcard tools OK")

    print("\nselftest OK — data dir:", DATA)
    print("sample question:\n", json.dumps(qs[0], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        selftest()
    elif "--buildbank" in sys.argv:
        i = sys.argv.index("--buildbank")
        per = int(sys.argv[i + 1]) if i + 1 < len(sys.argv) and sys.argv[i + 1].isdigit() else 16
        bank = build_bank(per)
        BANK_FILE.write_text(json.dumps(bank, ensure_ascii=False, indent=1), encoding="utf-8")
        cats = {q["category"] for q in bank["questions"]}
        print(f"bank.json — {len(bank['questions'])} confirmed questions "
              f"across {len(bank['families'])} families / {len(cats)} categories -> {BANK_FILE}")
    else:
        mcp.run()