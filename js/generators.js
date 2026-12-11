/* =====================================================================
   Question generators: each returns { category, prompt, correct, others[], explanation[], graph? }
   ===================================================================== */

/* ---------- Graphing & Transformations ---------- */
function gVertex(){
  const a = pick([1, 2, 3, -1, -2]), h = nzr(-5, 5), k = nzr(-5, 5);
  return {
    category: 'Graphing', prompt: `What is the vertex of the parabola  ${vertexForm(a, h, k)} ?`,
    correct: `(${nf(h)}, ${nf(k)})`,
    others: [`(${nf(-h)}, ${nf(k)})`, `(${nf(h)}, ${nf(-k)})`, `(${nf(-h)}, ${nf(-k)})`],
    explanation: [
      `The equation is in vertex form  y = a(x − h)² + k  with h = ${h} and k = ${k}.`,
      `The vertex is the point (h, k): the h and k values appear with opposite and same signs respectively inside the parentheses.`,
      `So the vertex is (${nf(h)}, ${nf(k)}).`
    ]
  };
}
function gAxis(){
  const a = pick([1, 2, 3, -1, -2]), h = nzr(-5, 5);
  let k = nzr(-5, 5);
  while (k === h || k === -h) k = nzr(-5, 5);
  return {
    category: 'Graphing', prompt: `What is the axis of symmetry of  ${vertexForm(a, h, k)} ?`,
    correct: `x = ${nf(h)}`,
    others: [`x = ${nf(k)}`, `x = ${nf(-h)}`, `y = ${nf(h)}`],
    explanation: [
      `A parabola in vertex form y = a(x − h)² + k is symmetric about the vertical line through its vertex.`,
      `The vertex x-coordinate is h = ${h}.`,
      `So the axis of symmetry is x = ${nf(h)}.`
    ]
  };
}
function gEquation(){
  const a = pick([1, 2, 3, -1, -2]), h = nzr(-4, 4), k = nzr(-4, 4);
  return {
    category: 'Graphing', prompt: 'Which equation matches the graphed parabola?',
    correct: vertexForm(a, h, k),
    others: [vertexForm(-a, h, k), vertexForm(a, -h, k), vertexForm(a, h, -k)],
    graph: { a, h, k },
    explanation: [
      `The parabola opens ${a > 0 ? 'upward, so a > 0' : 'downward, so a < 0'}, and it is ${Math.abs(a) > 1 ? 'narrower than y = x², so |a| > 1' : 'the standard width, so a = ±1'}. This gives a = ${a}.`,
      `The vertex (yellow dot) is at (${nf(h)}, ${nf(k)}), so the equation uses (x ${h > 0 ? MIN : '+'} ${Math.abs(h)})².`,
      `The parabola is shifted ${k > 0 ? 'up' : 'down'} ${Math.abs(k)}, giving the constant ${k > 0 ? '+' : MIN} ${Math.abs(k)}.`,
      `Putting it together:  y = ${co(a)}(x ${h > 0 ? MIN : '+'} ${Math.abs(h)})² ${k > 0 ? '+' : MIN} ${Math.abs(k)}.`
    ]
  };
}
function gTransform(){
  const a = pick([2, 3, -2, -3]), h = nzr(-4, 4), k = nzr(-4, 4);
  const width = Math.abs(a) > 1 ? 'narrowed' : 'widened';
  const refl = a < 0;
  const desc = (w, r, hh, kk) =>
    `${w}${r ? ', reflected over the x-axis' : ''}, shifted ${Math.abs(hh)} unit${Math.abs(hh) > 1 ? 's' : ''} ${hh > 0 ? 'right' : 'left'} and ${Math.abs(kk)} unit${Math.abs(kk) > 1 ? 's' : ''} ${kk > 0 ? 'up' : 'down'}`;
  return {
    category: 'Graphing', prompt: `Describe the transformations that turn  y = x²  into  ${vertexForm(a, h, k)} .`,
    correct: desc(width, refl, h, k),
    others: [desc(width, refl, -h, k), desc(width, refl, h, -k), desc(width, !refl, h, k)],
    graph: { a, h, k },
    explanation: [
      `|a| = ${Math.abs(a)} ${Math.abs(a) > 1 ? '> 1, so the parabola is vertically stretched (narrower)' : '= 1'}.`,
      `${refl ? 'a < 0, so the parabola is reflected over the x-axis.' : 'a > 0, so there is no reflection.'}`,
      `h = ${h}: the graph shifts ${h > 0 ? Math.abs(h) + ' right' : Math.abs(h) + ' left'}.`,
      `k = ${k}: the graph shifts ${k > 0 ? Math.abs(k) + ' up' : Math.abs(k) + ' down'}.`
    ]
  };
}

/* ---------- Solving Quadratics ---------- */
function qFactoring(){
  let r1 = nzr(-6, 6), r2 = nzr(-6, 6);
  while (r2 === r1 || r2 === -r1) r2 = nzr(-6, 6);
  const b = -(r1 + r2), c = r1 * r2;
  const key = pairKey(r1, r2);
  const cand = [[r1, r2], [-r1, -r2], [r1, -r2], [-r1, r2]].filter(p => pairKey(p[0], p[1]) !== key);
  return {
    category: 'Solving Quadratics', prompt: `Solve by factoring:  ${poly(1, b, c)} = 0`,
    correct: sols(r1, r2),
    others: cand.map(p => sols(p[0], p[1])),
    explanation: [
      `Find two numbers that multiply to c = ${c} and add to b = ${b}: those are ${r1} and ${r2}.`,
      `Factor:  x² ${b >= 0 ? '+' : MIN} ${Math.abs(b)}x ${c >= 0 ? '+' : MIN} ${Math.abs(c)} = (x ${r1 > 0 ? MIN : '+'} ${Math.abs(r1)})(x ${r2 > 0 ? MIN : '+'} ${Math.abs(r2)}) = 0.`,
      `Set each factor to zero:  x = ${nf(r1)}  or  x = ${nf(r2)}.`
    ]
  };
}
function qSqrtMethod(){
  const h = nzr(-4, 4), a = pick([2, 3, 4, 5]);
  let d = rnd(1, 5);
  while (Math.abs(h) === d) d = rnd(1, 5);
  const k = a * d * d;
  const roots = [h + d, h - d], key = pairKey(roots[0], roots[1]);
  const cand = [[-(h + d), -(h - d)], [h + d, d - h], [h + d, -(h + d)]].filter(p => pairKey(p[0], p[1]) !== key);
  return {
    category: 'Solving Quadratics', prompt: `Solve using square roots:  ${co(a)}(${inner(h)})² = ${k}`,
    correct: sols(roots[0], roots[1]),
    others: cand.map(p => sols(p[0], p[1])),
    explanation: [
      `Divide both sides by ${a}:  (${inner(h)})² = ${d * d}.`,
      `Take the square root of both sides (remember ±):  x ${h > 0 ? MIN : '+'} ${Math.abs(h)} = ±${d}.`,
      `Solve:  x = ${h} + ${d} = ${nf(h + d)}  or  x = ${h} − ${d} = ${nf(h - d)}.`
    ]
  };
}
function qCompleteSquare(){
  const b = pick([-10, -8, -6, -4, 4, 6, 8, 10]), c = nzr(-9, 9);
  const half = b / 2, add = half * half;
  return {
    category: 'Solving Quadratics', prompt: `You are solving  ${poly(1, b, c)} = 0  by completing the square. What number must be added to both sides?`,
    correct: String(add),
    others: [String(half), String(-half), String(b * b)],
    explanation: [
      `Move the constant:  x² ${b >= 0 ? '+' : MIN} ${Math.abs(b)}x = ${nf(-c)}.`,
      `Take half of the x-coefficient:  ${b} / 2 = ${half}.`,
      `Square it:  (${half})² = ${add}. That is the number that completes the square, giving (x ${half > 0 ? MIN : '+'} ${Math.abs(half)})².`
    ]
  };
}
function qQuadFormula(){
  const a = pick([1, 2, 3, -1]);
  let r1 = nzr(-5, 5), r2 = nzr(-5, 5);
  while (r2 === r1 || r2 === -r1) r2 = nzr(-5, 5);
  const A = a, B = -a * (r1 + r2), C = a * r1 * r2;
  const disc = B * B - 4 * A * C;
  const key = pairKey(r1, r2);
  const cand = [[-r1, -r2], [r1, -r2], [-r1, r2]].filter(p => pairKey(p[0], p[1]) !== key);
  return {
    category: 'Solving Quadratics', prompt: `Use the quadratic formula to solve:  ${poly(A, B, C)} = 0`,
    correct: sols(r1, r2),
    others: cand.map(p => sols(p[0], p[1])),
    explanation: [
      `Identify a = ${A}, b = ${B}, c = ${C}.`,
      `Discriminant:  b² − 4ac = ${B}² − 4(${A})(${C}) = ${disc}.`,
      `x = (−b ± √${disc}) / (2a) = (${-B} ± ${Math.sqrt(disc)}) / ${2 * A}.`,
      `x = ${nf(r1)}  or  x = ${nf(r2)}.`
    ]
  };
}

/* ---------- Complex Numbers ---------- */
function qIPower(){
  const n = rnd(3, 44), r = n % 4;
  const val = ['1', 'i', MIN + '1', MIN + 'i'][r];
  return {
    category: 'Complex Numbers', prompt: `Simplify:  i^${n}`,
    correct: val,
    others: ['1', 'i', MIN + '1', MIN + 'i'].filter(v => v !== val),
    explanation: [
      `The powers of i cycle every 4:  i¹ = i,  i² = ${MIN}1,  i³ = ${MIN}i,  i⁴ = 1.`,
      `Divide the exponent by 4:  ${n} ÷ 4 leaves remainder ${r}.`,
      `i^${n} = i^${r} = ${val}.`
    ]
  };
}
function qComplexAddSub(){
  let a, b, c, d, re, im, sub;
  do {
    a = nzr(-6, 6); b = nzr(-6, 6); c = nzr(-6, 6); d = nzr(-6, 6);
    sub = Math.random() < 0.5;
    re = sub ? a - c : a + c; im = sub ? b - d : b + d;
  } while (re === 0 || im === 0 || re === im || re === -im);
  return {
    category: 'Complex Numbers', prompt: `Simplify:  (${cpx(a, b)}) ${sub ? MIN : '+'} (${cpx(c, d)})`,
    correct: cpx(re, im),
    others: [cpx(re, -im), cpx(-re, im), cpx(im, re)],
    explanation: [
      `Combine real parts:  ${a} ${sub ? MIN : '+'} ${c} = ${nf(re)}.`,
      `Combine imaginary parts:  ${nf(b)}i ${sub ? MIN : '+'} ${nf(d)}i = ${nf(im)}i.`,
      `Result:  ${cpx(re, im)}.`
    ]
  };
}
function qComplexMult(){
  let a, b, c, d, re, im;
  do { a = nzr(-4, 4); b = nzr(-4, 4); c = nzr(-4, 4); d = nzr(-4, 4); re = a * c - b * d; im = a * d + b * c; }
  while (re === 0 || im === 0);
  return {
    category: 'Complex Numbers', prompt: `Multiply:  (${cpx(a, b)})(${cpx(c, d)})`,
    correct: cpx(re, im),
    others: [cpx(a * c + b * d, im), cpx(re, -im), cpx(-re, im)],
    explanation: [
      `Use FOIL: multiply ${cpx(a, b)} by ${cpx(c, d)} term by term, remembering i² = ${MIN}1.`,
      `Real part:  ac − bd = ${a}·${c} − (${b})(${d}) = ${nf(re)}.`,
      `Imaginary part:  ad + bc = ${a}·${d} + ${b}·${c} = ${nf(im)}.`,
      `Result:  ${cpx(re, im)}.`
    ]
  };
}
function qComplexAbs(){
  const [a, b] = pick([[3, 4], [6, 8], [5, 12], [9, 12], [8, 15]]);
  const r = Math.hypot(a, b);
  return {
    category: 'Complex Numbers', prompt: `Find the absolute value (modulus) of  ${cpx(a, b)} .`,
    correct: String(r),
    others: [String(a + b), String(a * a + b * b), String(Math.abs(a - b))],
    explanation: [
      `|a + bi| = √(a² + b²).`,
      `√(${a}² + ${b}²) = √(${a * a} + ${b * b}) = √${a * a + b * b}.`,
      `√${a * a + b * b} = ${r}.`
    ]
  };
}
function qConjugateProduct(){
  const a = nzr(2, 7);
  let b = nzr(2, 6);
  while (a === b || a === 2 * b) b = nzr(2, 6);
  return {
    category: 'Complex Numbers', prompt: `Multiply a complex number by its conjugate:  (${cpx(a, b)})(${cpx(a, -b)})`,
    correct: String(a * a + b * b),
    others: [String(a * a - b * b), String(a * a), String(2 * a * b)],
    explanation: [
      `The conjugate of ${cpx(a, b)} is ${cpx(a, -b)}. Flip the sign of the imaginary part.`,
      `(a + bi)(a − bi) = a² − (bi)² = a² − b²i² = a² + b²  (since i² = ${MIN}1).`,
      `${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}.  The product is always a real number.`
    ]
  };
}
function qSqrtNegative(){
  const k = pick([2, 3, 4, 5, 6]);
  return {
    category: 'Complex Numbers', prompt: `Simplify:  √(${MIN}${k * k})`,
    correct: `${k}i`,
    others: [MIN + `${k}i`, `${k}`, `${k * k}i`],
    explanation: [
      `√(−${k * k}) = √(−1 · ${k * k}) = √(−1) · √${k * k}.`,
      `√(−1) = i  and  √${k * k} = ${k}.`,
      `So √(−${k * k}) = ${k}i.`
    ]
  };
}

/* ---------- Polynomial Factoring ---------- */
function qDiffSquares(){
  const p = pick([2, 3, 4, 5, 6]), q = pick([2, 3, 4, 5, 6, 7]);
  const A = p * p, B = q * q;
  return {
    category: 'Factoring', prompt: `Factor completely:  ${A}x² ${MIN} ${B}`,
    correct: `(${p}x ${MIN} ${q})(${p}x + ${q})`,
    others: [`(${p}x ${MIN} ${q})²`, `(${p}x + ${q})²`, `(${A}x ${MIN} ${q})(${A}x + ${q})`],
    explanation: [
      `Both terms are perfect squares:  ${A}x² = (${p}x)²  and  ${B} = ${q}².`,
      `Difference of squares:  u² − v² = (u − v)(u + v)  with u = ${p}x, v = ${q}.`,
      `Result:  (${p}x ${MIN} ${q})(${p}x + ${q}).`
    ]
  };
}
function qTrinomial(){
  let p = nzr(-7, 7), q = nzr(-7, 7);
  while (q === p || q === -p) q = nzr(-7, 7);
  const b = -(p + q), c = p * q;
  const f = (u, v) => `(x ${u > 0 ? MIN : '+'} ${Math.abs(u)})(x ${v > 0 ? MIN : '+'} ${Math.abs(v)})`;
  return {
    category: 'Factoring', prompt: `Factor completely:  ${poly(1, b, c)}`,
    correct: f(p, q),
    others: [f(p, -q), f(-p, q), f(-p, -q)],
    explanation: [
      `Find two numbers that multiply to c = ${c} and add to ${p + q} (they flip the sign of the middle term b = ${nf(b)}): they are ${p} and ${q}.`,
      `So  ${poly(1, b, c)} = (x ${p > 0 ? MIN : '+'} ${Math.abs(p)})(x ${q > 0 ? MIN : '+'} ${Math.abs(q)}).`,
      `Check with FOIL: (x ${p > 0 ? MIN : '+'} ${Math.abs(p)})(x ${q > 0 ? MIN : '+'} ${Math.abs(q)}) = x² − (${p} + ${q})x + ${p * q} ✓`
    ]
  };
}
function qGrouping(){
  const a = pick([2, 3, 4]);
  let b = pick([2, 3, 5]);
  while (b === a) b = pick([2, 3, 5]);
  return {
    category: 'Factoring', prompt: `Factor by grouping:  ${expr([[1, 'x³'], [a, 'x²'], [b, 'x'], [a * b, '']])}`,
    correct: `(x² + ${b})(x + ${a})`,
    others: [`(x² + ${a})(x + ${b})`, `(x² ${MIN} ${b})(x + ${a})`, `(x² + ${b})(x ${MIN} ${a})`],
    explanation: [
      `Group the first two and last two terms:  (x³ + ${a}x²) + (${b}x + ${a * b}).`,
      `Factor each group:  x²(x + ${a}) + ${b}(x + ${a}).`,
      `The common binomial factor (x + ${a}) gives  (x² + ${b})(x + ${a}).`
    ]
  };
}
function qCubes(){
  const n = pick([2, 3, 4]), neg = Math.random() < 0.5;
  const N = n * n * n;
  return {
    category: 'Factoring', prompt: `Factor completely:  x³ ${neg ? MIN : '+'} ${N}`,
    correct: `(x ${neg ? '+' : MIN} ${n})(x² ${neg ? MIN : '+'} ${n}x + ${n * n})`,
    others: [
      `(x ${neg ? '+' : MIN} ${n})(x² ${neg ? '+' : MIN} ${n}x + ${n * n})`,
      `(x ${neg ? MIN : '+'} ${n})(x² ${neg ? MIN : '+'} ${n}x + ${n * n})`,
      `(x ${neg ? '+' : MIN} ${n})(x² ${neg ? MIN : '+'} ${n}x ${MIN} ${n * n})`
    ],
    explanation: [
      `Both terms are cubes:  x³ and ${neg ? MIN : ''}${N} = (${neg ? MIN : ''}${n})³.`,
      `Sum/difference of cubes:  u³ ± v³ = (u ± v)(u² ∓ uv + v²).`,
      `With u = x and v = ${n}:  (x ${neg ? '+' : MIN} ${n})(x² ${neg ? MIN : '+'} ${n}x + ${n * n}).  Note the middle factor always keeps a "+" on its last term.`
    ]
  };
}
function qGCF(){
  const table = [[6, 2, 3, 1], [6, 2, 3, 4], [8, 3, 2, 3], [12, 2, 3, 5], [10, 3, 2, 5], [4, 3, 2, 5], [14, 3, 2, 5], [8, 3, 4, 5]];
  const [g, p, q, s] = pick(table);
  const A = g * p, B = g * q, C = g * s;
  return {
    category: 'Factoring', prompt: `Factor out the GCF:  ${poly(A, B, C)}`,
    correct: `${g}(${poly(p, q, s)})`,
    others: [`${g / 2}(${poly(2 * p, 2 * q, 2 * s)})`, `${g}(${poly(p, q, 0)})`, `${g}(${poly(p, 0, s)})`],
    explanation: [
      `The greatest common factor of ${A}, ${B}, and ${C} is ${g}.`,
      `Divide every term by ${g}:  ${A}÷${g} = ${p},  ${B}÷${g} = ${q},  ${C}÷${g} = ${s}.`,
      `Result:  ${g}(${poly(p, q, s)}).`
    ]
  };
}
function qLeadCoef(){
  const p = pick([2, 3]), r = pick([2, 3]);
  const q = nzr(-5, 5);
  let s = nzr(-5, 5);
  while (s === q) s = nzr(-5, 5);
  const A = p * r, B = -(p * s + q * r), C = q * s;
  const f = (u, v, w, z) => `(${u}x ${v > 0 ? MIN : '+'} ${Math.abs(v)})(${w}x ${z > 0 ? MIN : '+'} ${Math.abs(z)})`;
  return {
    category: 'Factoring', prompt: `Factor completely:  ${poly(A, B, C)}`,
    correct: f(p, q, r, s),
    others: [f(p, -q, r, s), f(p, q, r, -s), f(p, s, r, q)],
    explanation: [
      `Look for factors of the form (px − q)(rx − s): the leading coefficients must satisfy ${p} · ${r} = ${A}, and the constants must satisfy ${q} · ${s} = ${C}.`,
      `The middle term then works out to −(${p}·${s} + ${q}·${r})x = ${nf(B)}x, which matches the polynomial.`,
      `Check by FOIL: (${p}x ${q > 0 ? MIN : '+'} ${Math.abs(q)})(${r}x ${s > 0 ? MIN : '+'} ${Math.abs(s)}) = ${poly(A, B, C)} ✓`
    ]
  };
}

/* ---------- Rational Expressions ---------- */
function qRatSimplify(){
  const a = pick([2, 3, 4, 5, 6, 7]);
  return {
    category: 'Rational Expressions', prompt: `Simplify:  (x² ${MIN} ${a * a}) / (x ${MIN} ${a})`,
    correct: `x + ${a}`,
    others: [`x ${MIN} ${a}`, `(x + ${a})²`, `x + ${a * a}`],
    explanation: [
      `Factor the numerator (difference of squares):  x² ${MIN} ${a * a} = (x ${MIN} ${a})(x + ${a}).`,
      `Cancel the common factor (x ${MIN} ${a}) with the denominator.`,
      `Result:  x + ${a}   (with x ≠ ${a}).`
    ]
  };
}
function qRatDivide(){
  let p = nzr(-6, 6);
  while (p === 1 || p === -1) p = nzr(-6, 6);
  let q = nzr(-6, 6);
  while (q === p || q === -p || q === 1) q = nzr(-6, 6);
  const b = p + q, c = p * q;
  return {
    category: 'Rational Expressions', prompt: `Simplify:  (${poly(1, b, c)}) / (x ${p >= 0 ? '+' : MIN} ${Math.abs(p)})`,
    correct: `x ${q >= 0 ? '+' : MIN} ${Math.abs(q)}`,
    others: [
      `x ${p >= 0 ? '+' : MIN} ${Math.abs(p)}`,
      q >= 0 ? `x ${MIN} ${q}` : `x + ${Math.abs(q)}`,
      c >= 0 ? `x + ${c}` : `x ${MIN} ${Math.abs(c)}`
    ],
    explanation: [
      `Factor the numerator:  ${poly(1, b, c)} = (x ${p >= 0 ? '+' : MIN} ${Math.abs(p)})(x ${q >= 0 ? '+' : MIN} ${Math.abs(q)}).`,
      `Cancel (x ${p >= 0 ? '+' : MIN} ${Math.abs(p)}) top and bottom.`,
      `Result:  x ${q >= 0 ? '+' : MIN} ${Math.abs(q)}.`
    ]
  };
}
function qRatMult(){
  const a = pick([2, 3, 4, 5]), c = pick([2, 3, 5]);
  return {
    category: 'Rational Expressions', prompt: `Multiply and simplify:  ((x² ${MIN} ${a * a}) / (x + ${c})) · ((x + ${c}) / (x ${MIN} ${a}))`,
    correct: `x + ${a}`,
    others: [`x ${MIN} ${a}`, `(x + ${a})(x ${MIN} ${a})`, `(x + ${a}) / (x ${MIN} ${a})`],
    explanation: [
      `Factor:  x² ${MIN} ${a * a} = (x ${MIN} ${a})(x + ${a}).`,
      `Cancel (x ${MIN} ${a}) and (x + ${c}) diagonally.`,
      `Result:  x + ${a}.`
    ]
  };
}
function qRatAddSub(){
  const k = pick([2, 3, 4, 5]);
  let A = nzr(-6, 6), B = nzr(-6, 6);
  const sub = Math.random() < 0.45;
  while (sub ? A === B : A === -B) B = nzr(-6, 6);
  const top = sub ? A - B : A + B;
  const xs = v => (v === 0 ? '0' : `x ${v > 0 ? '+' : MIN} ${Math.abs(v)}`);
  return {
    category: 'Rational Expressions',
    prompt: `Combine:  (${xs(A)}) / (x ${MIN} ${k}) ${sub ? MIN : '+'} (${xs(B)}) / (x ${MIN} ${k})`,
    correct: `(${xs(top)}) / (x ${MIN} ${k})`,
    others: [
      `(${xs(top)}) / (x ${MIN} ${k})²`,
      `(x² ${top >= 0 ? '+' : MIN} ${Math.abs(top)}) / (x ${MIN} ${k})`,
      `(${xs(top)}) / (2(x ${MIN} ${k}))`
    ],
    explanation: [
      `The denominators already match (x ${MIN} ${k}), so combine the numerators over that single denominator.`,
      sub
        ? `Subtracting: (${xs(A)}) − (${xs(B)}), the x terms cancel and the constants combine to ${nf(top)}.`
        : `Adding: the x terms combine to x, and the constants ${nf(A)} + ${nf(B)} = ${nf(top)}.`,
      `Result:  (${xs(top)}) / (x ${MIN} ${k}).  The denominator does NOT change when adding or subtracting fractions.`
    ]
  };
}
function qRatMono(){
  const m = pick([8, 12, 18, 20]), n = pick([2, 3, 4]);
  const Q = m / n;
  return {
    category: 'Rational Expressions', prompt: `Simplify:  (${m}x³) / (${n}x)`,
    correct: `${Q}x²`,
    others: [`${Q}x³`, `${Q}x`, `${m}x²`],
    explanation: [
      `Divide the coefficients:  ${m} / ${n} = ${Q}.`,
      `Subtract exponents on x:  x³ / x¹ = x².`,
      `Result:  ${Q}x².`
    ]
  };
}
function qRestriction(){
  const a = pick([2, 3, 4, 5]);
  return {
    category: 'Rational Expressions', prompt: `State the restrictions on the variable:  (x + ${a}) / (x² ${MIN} ${a * a})`,
    correct: `x ≠ ${a} and x ≠ ${MIN}${a}`,
    others: [`x ≠ ${a}`, `x ≠ ${MIN}${a}`, `x ≠ ${a * a}`],
    explanation: [
      `Restrictions come from the denominator:  x² ${MIN} ${a * a} ≠ 0.`,
      `Factor:  (x ${MIN} ${a})(x + ${a}) ≠ 0.`,
      `So x ≠ ${a} and x ≠ ${MIN}${a}: even though (x + ${a}) cancels, the restriction remains.`
    ]
  };
}

/* ---------- Radical Expressions ---------- */
function qSimplifyRad(){
  const k = pick([3, 4, 5, 6]), m = pick([2, 3, 5, 6, 7, 10, 11]);
  const n = k * k * m;
  return {
    category: 'Radicals', prompt: `Simplify:  √${n}`,
    correct: `${k}√${m}`,
    others: [`${k + 1}√${m}`, `${k + 2}√${m}`, `${k * k}√${m}`],
    explanation: [
      `Find the largest perfect-square factor of ${n}:  ${n} = ${k * k} · ${m}.`,
      `√${n} = √${k * k} · √${m} = ${k}√${m}.`,
      `${m} has no perfect-square factors, so this is fully simplified.`
    ]
  };
}
function qAddRad(){
  const m = pick([2, 3, 5]), a = pick([2, 3]);
  let b = pick([2, 3, 4]);
  while (a === 2 && b === 2) b = pick([2, 3, 4]);
  const A = a * a * m, B = b * b * m;
  return {
    category: 'Radicals', prompt: `Add and simplify:  √${A} + √${B}`,
    correct: `${a + b}√${m}`,
    others: [`${a * b}√${m}`, `√${A + B}`, `${(a + b) * (a + b)}√${m}`],
    explanation: [
      `Simplify each radical:  √${A} = ${a}√${m}  and  √${B} = ${b}√${m}.`,
      `Like radicals add coefficients only:  ${a}√${m} + ${b}√${m} = ${a + b}√${m}.`,
      `(You cannot add under the root: √${A} + √${B} ≠ √${A + B}.)`
    ]
  };
}
function qMultRad(){
  const m = pick([2, 3, 5]), k1 = pick([2, 3, 4]), k2 = pick([2, 3]);
  const A = k1 * k1 * m, B = k2 * k2 * m;
  const R = k1 * k2 * m;
  return {
    category: 'Radicals', prompt: `Multiply and simplify:  √${A} · √${B}`,
    correct: String(R),
    others: [`${k1 * k2}√${m}`, `${R}√${m}`, `${2 * R}`],
    explanation: [
      `√${A} · √${B} = √(${A}·${B}) = √(${k1 * k1 * k2 * k2}·${m * m}).`,
      `Both ${k1 * k1 * k2 * k2} and ${m * m} are perfect squares.`,
      `Result:  ${k1 * k2}·${m} = ${R}.`
    ]
  };
}
function qRationalize(){
  const c = pick([2, 3, 4, 5, 6, 8, 9]), m = pick([2, 3, 5, 6, 7, 10, 11]);
  return {
    category: 'Radicals', prompt: `Rationalize the denominator:  ${c} / √${m}`,
    correct: `${c}√${m} / ${m}`,
    others: [`${c}√${m}`, `${c * m}√${m}`, `√${m} / ${c}`],
    explanation: [
      `Multiply top and bottom by √${m}:  (${c} · √${m}) / (√${m} · √${m}).`,
      `The denominator becomes √${m} · √${m} = ${m}.`,
      `Result:  ${c}√${m} / ${m}.`
    ]
  };
}
function qBinomialRad(){
  const m = pick([2, 3, 5, 6, 7]), b = pick([2, 3, 4, 5]);
  const R = m - b * b;
  return {
    category: 'Radicals', prompt: `Multiply:  (√${m} + ${b})(√${m} ${MIN} ${b})`,
    correct: nf(R),
    others: [nf(b * b - m), String(m + b * b), `√${m} ${MIN} ${b * b}`],
    explanation: [
      `This is a difference of squares pattern:  (u + v)(u ${MIN} v) = u² ${MIN} v²  with u = √${m}, v = ${b}.`,
      `(√${m})² ${MIN} ${b}² = ${m} ${MIN} ${b * b}.`,
      `Result:  ${nf(R)}.`
    ]
  };
}
function qDivideRad(){
  const m = pick([2, 3, 5]), k = pick([3, 4, 5]);
  const A = k * k * m;
  return {
    category: 'Radicals', prompt: `Divide and simplify:  √${A} / √${m}`,
    correct: String(k),
    others: [`${k}√${m}`, `${k * k}`, `${k + m}`],
    explanation: [
      `Quotient rule:  √${A} / √${m} = √(${A} / ${m}) = √${k * k}.`,
      `√${k * k} = ${k}.`,
      `Result:  ${k}.`
    ]
  };
}

/* =====================================================================
   Topic-driven generation (matches the MCP server's families)
   ===================================================================== */
const FAM = [
  [['graphing','graph','transform','parabola','vertex'], gVertex, 2],
  [['graphing','graph','parabola','vertex'], gAxis, 1],
  [['graphing','graph','parabola','vertex'], gEquation, 2],
  [['graphing','graph','transform','parabola'], gTransform, 3],
  [['solving','quadratics','equations','roots'], qFactoring, 3],
  [['solving','quadratics','square roots'], qSqrtMethod, 3],
  [['solving','quadratics','completing the square'], qCompleteSquare, 3],
  [['solving','quadratics','quadratic formula'], qQuadFormula, 3],
  [['complex','imaginary'], qIPower, 2],
  [['complex','imaginary'], qComplexAddSub, 1],
  [['complex','imaginary'], qComplexMult, 2],
  [['complex','imaginary','modulus'], qComplexAbs, 1],
  [['complex','imaginary','conjugate'], qConjugateProduct, 1],
  [['complex','imaginary'], qSqrtNegative, 1],
  [['factoring','polynomials','difference of squares'], qDiffSquares, 2],
  [['factoring','polynomials','trinomials'], qTrinomial, 2],
  [['factoring','polynomials','grouping'], qGrouping, 1],
  [['factoring','polynomials','cubes'], qCubes, 1],
  [['factoring','polynomials','gcf'], qGCF, 1],
  [['factoring','polynomials'], qLeadCoef, 1],
  [['rational','expressions','fractions'], qRatSimplify, 1],
  [['rational','expressions','fractions'], qRatDivide, 1],
  [['rational','expressions','fractions'], qRatMult, 1],
  [['rational','expressions','fractions'], qRatAddSub, 2],
  [['rational','expressions','fractions'], qRatMono, 1],
  [['rational','expressions','fractions','domain'], qRestriction, 1],
  [['radical','radicals','roots','square roots'], qSimplifyRad, 2],
  [['radical','radicals'], qAddRad, 1],
  [['radical','radicals'], qMultRad, 1],
  [['radical','radicals','rationalize'], qRationalize, 1],
  [['radical','radicals'], qBinomialRad, 1],
  [['radical','radicals'], qDivideRad, 1],
];

function generateWith(fams, n){
  const base = fams.reduce((s, f) => s + f[2], 0);
  const caps = fams.map(f => Math.max(1, Math.round(f[2] / base * n)));
  const sum = () => caps.reduce((a, b) => a + b, 0);
  while (sum() > n) caps[caps.indexOf(Math.max(...caps))]--;
  while (sum() < n){
    let bi = 0;
    fams.forEach((f, i) => { if (f[2] / caps[i] > fams[bi][2] / caps[bi]) bi = i; });
    caps[bi]++;
  }
  const used = fams.map(() => 0), qs = [];
  let i = 0;
  while (qs.length < n){
    const j = i % fams.length; i++;
    if (used[j] >= caps[j] && !used.every((u, kk) => u >= caps[kk])) continue;
    try {
      const q = mc(fams[j][1]());
      if (q.options.length === 4 && q.correctIndex >= 0){ q.id = qs.length + 1; q.family = j; qs.push(q); used[j]++; }
    } catch (e){ /* retry */ }
  }
  return graphFirst(qs);
}

/* Confirmed question bank (bank.json, built by the MCP server: every question
   arithmetic-checked for 4 unique options, a valid answer, explanation steps). */
let BANK = [];
function bankFor(topics){
  const text = (Array.isArray(topics) ? topics.join(' ') : String(topics || '')).toLowerCase();
  const fams = [];
  FAM.forEach((f, j) => { if (f[0].some(t => text.includes(t))) fams.push(j); });
  return shuffle(fams.length ? BANK.filter(q => fams.includes(q.family)) : BANK);
}

/* Generate from a topics string/array: confirmed bank questions first, then
   freshly generated ones to fill up. Returns null only if both are empty. */
function generateLocal(topics, n){
  const text = (Array.isArray(topics) ? topics.join(' ') : String(topics || '')).toLowerCase();
  const matched = FAM.filter(f => f[0].some(t => text.includes(t)));
  const pool = bankFor(text);
  if (!matched.length && !pool.length) return null;
  const bankQs = pool.slice(0, Math.min(n, pool.length)).map(q => ({ ...q }));
  const need = n - bankQs.length;
  const fresh = (need > 0 && matched.length) ? generateWith(matched, need) : [];
  const out = graphFirst(shuffle(bankQs.concat(fresh)));
  out.forEach((q, i) => { q.id = i + 1; });
  return out;
}
const buildTest = (n = 50) => generateWith(FAM, n);
const isMathTopics = topics => {
  const text = (Array.isArray(topics) ? topics.join(' ') : String(topics || '')).toLowerCase();
  return FAM.some(f => f[0].some(t => text.includes(t)));
};

/* Validate/normalize an externally authored question array (MCP schema). */
function normalizeQuestions(raw){
  const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(arr) || arr.length === 0) throw new Error('Questions must be a non-empty array');
  return arr.map((q, i) => {
    let idx = q.correctIndex;
    if ((idx === undefined || idx === null) && q.correct !== undefined) idx = q.options.indexOf(q.correct);
    if (idx < 0 || idx > 3 || !Array.isArray(q.options) || q.options.length !== 4)
      throw new Error(`Question ${i + 1}: bad options/correctIndex`);
    const options = q.options.map(String);
    return {
      id: i + 1, category: q.category || 'Question', prompt: q.prompt,
      stem: typeof q.stem === 'string' ? q.stem : null,
      options, correctIndex: idx,
      explanation: [].concat(q.explanation || []).filter(Boolean),
      graph: q.graph || graphFor({ prompt: q.prompt, options, correctIndex: idx }) || null,
      family: Number.isInteger(q.family) ? q.family : null
    };
  });
}

/* Similar-question lookup: powers "I don't understand" practice mode. */
let _catFam = null;
function familyFor(q){
  if (Number.isInteger(q.family) && FAM[q.family]) return FAM[q.family][1];
  if (!_catFam){
    _catFam = {};
    FAM.forEach(f => { try { _catFam[f[1]().category] = f[1]; } catch {} });
  }
  return _catFam[q.category] || null;
}
function makeSimilar(q){
  const fn = familyFor(q);
  if (!fn) return null;
  try { const nq = mc(fn()); return nq.options.length === 4 ? nq : null; }
  catch { return null; }
}

/* Graph/parabola questions lead every set: they anchor the exam the way the
   semester reviews order them. Stable partition: relative order survives. */
let _graphFams = null;
function graphFams(){
  if (!_graphFams){
    _graphFams = new Set();
    FAM.forEach((f, j) => { if (f[0].some(t => /graph|parabola/i.test(t))) _graphFams.add(j); });
  }
  return _graphFams;
}
let _catGraph = null;
function isGraphQ(q){
  if (Number.isInteger(q.family) && FAM[q.family]) return graphFams().has(q.family);
  if (!_catGraph){
    _catGraph = {};
    FAM.forEach((f, j) => { try { const c = f[1]().category; if (!(c in _catGraph)) _catGraph[c] = graphFams().has(j); } catch {} });
  }
  return !!_catGraph[q.category];
}
function graphFirst(arr){
  return arr.filter(isGraphQ).concat(arr.filter(q => !isGraphQ(q)));
}

/* Fresh-set rotation. Every open of a test redraws it with new numbers: each
   saved question is a slot, resolved to the generator that owns its question
   type and refilled with a freshly generated question from it (confirmed-bank
   pick as fallback). Order and question types are preserved; slots no
   generator owns stay verbatim. */
/* Boilerplate shared by every prompt template, excluded from slot-to-family
   scoring so distinctive words decide which generator owns a slot. */
const FAM_STOP = new Set(('the of and or to in on for what which are is was were be been this that these those it its as at from with into then them they we you your all any each how why when where state').split(' '));
let _famProbe = null;
function famProbe(){
  if (!_famProbe){
    _famProbe = FAM.map(f => {
      try {
        const q = f[1]();
        return { cat: String(q.category || ''), words: new Set(String(q.prompt || '').toLowerCase().match(/[a-z]{3,}/g) || []) };
      } catch { return { cat: '', words: new Set() }; }
    });
  }
  return _famProbe;
}
/* Saved tests word their prompts differently from the bank templates ("find
   the sum" vs "combine"), so slot matching stems to a 6-letter prefix and
   counts synonym hits triple: a paraphrase of one template should outrank
   two coincidental shared words. */
const FAM_SYNS = { sum:'combine', difference:'combine', quotient:'multiply', dividing:'divide',
  translating:'transform', translated:'transform', reflecting:'transform', reflected:'transform', shifted:'transform' };
const P6 = w => w.slice(0, 6);
let _bankWords = null;
function bankWords(){
  if (!_bankWords) _bankWords = BANK.map(b => new Set((String(b.prompt || '').toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !FAM_STOP.has(w)).map(P6)));
  return _bankWords;
}
/* Generator index owning a saved slot's question type: stamped family, else
   the bank prompt whose stemmed words (or synonyms of them) overlap the
   slot's most, else the families whose category matches the slot's (exactly,
   then by containment), else a topic-tag score. -1 = authored, stays. */
function slotFamily(sq){
  if (Number.isInteger(sq.family) && FAM[sq.family]) return sq.family;
  const probe = famProbe();
  const all = probe.map((p, j) => j);
  let cands = all.filter(j => probe[j].cat === sq.category);
  if (!cands.length && sq.category){
    const c = String(sq.category).toLowerCase();
    cands = all.filter(j => probe[j].cat && (c.includes(probe[j].cat.toLowerCase()) || probe[j].cat.toLowerCase().includes(c)));
  }
  const inC = cands.length ? new Set(cands) : null;
  const words = new Set(String(sq.prompt || '').toLowerCase().match(/[a-z]{3,}/g) || []);
  let best = -1, bestN = 2;
  bankWords().forEach((bs, i) => {
    if (inC && !inC.has(BANK[i].family)) return;
    let n = 0;
    words.forEach(w => {
      if (FAM_STOP.has(w)) return;
      if (bs.has(P6(w))) n++;
      else if (FAM_SYNS[w] && bs.has(P6(FAM_SYNS[w]))) n += 3;
    });
    if (n > bestN){ bestN = n; best = BANK[i].family; }
  });
  if (best >= 0) return best;
  const score = j => { let n = 0; probe[j].words.forEach(w => { if (!FAM_STOP.has(w) && words.has(w)) n++; }); return n; };
  const pick = list => { let b = -1, n0 = 0; list.forEach(j => { const n = score(j); if (n > n0){ n0 = n; b = j; } }); return b; };
  best = cands.length ? pick(cands) : -1;
  if (best < 0){
    const text = (String(sq.category || '') + ' ' + String(sq.prompt || '')).toLowerCase();
    const c2 = all.filter(j => FAM[j][0].some(t => text.includes(t)));
    best = c2.length ? pick(c2) : -1;
  }
  if (best < 0 && cands.length) best = cands[0];
  return best;
}
let _lastFresh = new Set();
function freshQuestions(test){
  /* Claude/MCP-authored tests carry exact written questions with no generator
     slots — replay them verbatim. Only locally generated tests get rotation. */
  if (test && (test.source === 'claude' || test.source === 'mcp')) return test.questions;
  const used = new Set(), out = [];
  ((test && test.questions) || []).forEach(sq => {
    let q = null;
    const j = slotFamily(sq);
    if (j >= 0){
      for (let t = 0; t < 6 && !q; t++){
        let s = null;
        try { const nq = mc(FAM[j][1]()); if (nq.options.length === 4 && nq.correctIndex >= 0) s = nq; } catch {}
        if (s && s.prompt !== sq.prompt && !used.has(s.prompt) && (t < 4 ? !_lastFresh.has(s.prompt) : true)){ s.family = j; q = s; }
      }
      if (!q){
        const pool = shuffle(BANK.filter(b => b.family === j && b.prompt !== sq.prompt));
        q = pool.find(b => !used.has(b.prompt) && !_lastFresh.has(b.prompt)) || pool.find(b => !used.has(b.prompt)) || null;
        if (q) q.family = j;
      }
    }
    if (q && q !== sq) used.add(q.prompt);
    out.push(q || sq);
  });
  /* Stamp resolved families so the next open resolves exact slots instead of
     re-guessing from prompt text. Slot order is the saved exam's order. */
  const fams = out.map(q => Number.isInteger(q.family) ? q.family : slotFamily(q));
  fams.forEach((j, i) => { if (!Number.isInteger(out[i].family) && j >= 0) out[i].family = j; });
  _lastFresh = new Set(out.map(x => x.prompt));
  return out;
}

