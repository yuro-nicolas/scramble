/* Every algorithm here was checked by running it on the cube engine. */
const ALGS = (() => {
  const rows = (set, text) => text.trim().split('\n').map(l => {
    const [id, group, alg, name] = l.split('|').map(s => s.trim());
    return { id: set + ' ' + id, set, no: id, group, alg, name: name || '' };
  });
  const F2L = rows('F2L', `
1|Basic inserts|U R U' R'
2|Basic inserts|U' F' U F
3|Basic inserts|F' U' F
4|Basic inserts|R U R'
5|Corner and edge on top|U' R U R' U2 R U' R'
6|Corner and edge on top|U F' U' F U2 F' U F
7|Corner and edge on top|U' R U2 R' U2 R U' R'
8|Corner and edge on top|U F' U2 F U2 F' U F
9|Corner and edge on top|U F' U' F U' F' U' F
10|Corner and edge on top|U' R U R' U R U R'
11|Corner and edge on top|U' R U2 R' U F' U' F
12|Corner and edge on top|U F' U2 F U' R U R'
13|Corner and edge on top|U F' U F U' F' U' F
14|Corner and edge on top|U' R U' R' U R U R'
15|Corner and edge on top|F' U F U2 R U R'
16|Corner and edge on top|R U' R' U2 F' U' F
17|White faces up|R U2 R' U' R U R'
18|White faces up|F' U2 F U F' U' F
19|White faces up|U R U2 R' U R U' R'
20|White faces up|U' F' U2 F U' F' U F
21|White faces up|U2 R U R' U R U' R'
22|White faces up|U2 F' U' F U' F' U F
23|White faces up|U R U' R' U' R U' R' U R U' R'
24|White faces up|U' F' U F U F' U F U' F' U F
25|Corner in the slot|U' F' U F U R U' R'
26|Corner in the slot|U R U' R' U' F' U F
27|Corner in the slot|R U' R' U R U' R'
28|Corner in the slot|F' U F U' F' U F
29|Corner in the slot|F' U' F U F' U' F
30|Corner in the slot|R U R' U' R U R'
31|Edge in the slot|U' R' F R F' R U' R'
32|Edge in the slot|U R U' R' U R U' R' U R U' R'
33|Edge in the slot|U' R U' R' U2 R U' R'
34|Edge in the slot|U F' U F U2 F' U F
35|Edge in the slot|U' R U R' U F' U' F
36|Edge in the slot|U F' U' F U' R U R'
37|Both in the slot|R2 U2 F R2 F' U2 R' U R'
38|Both in the slot|R U' R' U' R U R' U2 R U' R'
39|Both in the slot|R U' R' U R U2 R' U R U' R'
40|Both in the slot|r U' r' U2 r U r' R U R'
41|Both in the slot|R U' R' r U' r' U2 r U r'`);
  const OLL = rows('OLL', `
1|Dot|R U2 R2 F R F' U2 R' F R F'
2|Dot|F R U R' U' F' f R U R' U' f'
3|Dot|f R U R' U' f' U' F R U R' U' F'
4|Dot|f R U R' U' f' U F R U R' U' F'
5|Square|r' U2 R U R' U r
6|Square|r U2 R' U' R U' r'
7|Small lightning|r U R' U R U2 r'
8|Small lightning|r' U' R U' R' U2 r
9|Fish|R U R' U' R' F R2 U R' U' F'
10|Fish|R U R' U R' F R F' R U2 R'
11|Small lightning|r U R' U R' F R F' R U2 r'
12|Small lightning|M' R' U' R U' R' U2 R U' R r'
13|Knight move|F U R U' R2 F' R U R U' R'
14|Knight move|R' F R U R' F' R F U' F'
15|Knight move|r' U' r R' U' R U r' U r
16|Knight move|r U r' R U R' U' r U' r'
17|Dot|F R' F' R2 r' U R U' R' U' M'
18|Dot|r U R' U R U2 r2 U' R U' R' U2 r
19|Dot|M U R U R' U' M' R' F R F'
20|Dot|r U R' U' M2 U R U' R' U' M'
21|Cross|R U2 R' U' R U R' U' R U' R'|H
22|Cross|R U2 R2 U' R2 U' R2 U2 R|Pi
23|Cross|R2 D' R U2 R' D R U2 R|Headlights
24|Cross|r U R' U' r' F R F'|Chameleon
25|Cross|F' r U R' U' r' F R|Bowtie
26|Cross|R U2 R' U' R U' R'|Antisune
27|Cross|R U R' U R U2 R'|Sune
28|Corners done|r U R' U' r' R U R U' R'
29|Awkward|R U R' U' R U' R' F' U' F R U R'
30|Awkward|F R' F R2 U' R' U' R U R' F2
31|P shape|R' U' F U R U' R' F' R
32|P shape|L U F' U' L' U L F L'
33|T shape|R U R' U' R' F R F'
34|C shape|R U R2 U' R' F R U R U' F'
35|Fish|R U2 R2 F R F' R U2 R'
36|W shape|L' U' L U' L' U L U L F' L' F
37|Fish|F R' F' R U R U' R'
38|W shape|R U R' U R U' R' U' R' F R F'
39|Big lightning|L F' L' U' L U F U' L'
40|Big lightning|R' F R U R' U' F' U R
41|Awkward|R U R' U R U2 R' F R U R' U' F'
42|Awkward|R' U' R U' R' U2 R F R U R' U' F'
43|P shape|F' U' L' U L F
44|P shape|F U R U' R' F'
45|T shape|F R U R' U' F'
46|C shape|R' U' R' F R F' U R
47|Small L|R' U' R' F R F' R' F R F' U R
48|Small L|F R U R' U' R U R' U' F'
49|Small L|r U' r2 U r2 U r2 U' r
50|Small L|r' U r2 U' r2 U' r2 U r'
51|Line|f R U R' U' R U R' U' f'
52|Line|R U R' U R U' B U' B' R'
53|Small L|r' U' R U' R' U R U' R' U2 r
54|Small L|r U R' U R U' R' U R U2 r'
55|Line|R' F R U R U' R2 F' R2 U' R' U R U R'
56|Line|r' U' r U' R' U R U' R' U R r' U r
57|Corners done|R U R' U' M' U R U' r'`);
  const PLL = rows('PLL', `
Aa|Corners only|x R' U R' D2 R U' R' D2 R2 x'
Ab|Corners only|x R2 D2 R U R' D2 R U' R x'
E|Corners only|x' R U' R' D R U R' D' R U R' D R U' R' D' x
Ua|Edges only|M2 U M U2 M' U M2
Ub|Edges only|M2 U' M U2 M' U' M2
H|Edges only|M2 U M2 U2 M2 U M2
Z|Edges only|M' U M2 U M2 U M' U2 M2 U'
T|Swap two neighbours|R U R' U' R' F R2 U' R' U' R U R' F'
F|Swap two neighbours|R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R
Ja|Swap two neighbours|x R2 F R F' R U2 r' U r U2 x'
Jb|Swap two neighbours|R U R' F' R U R' U' R' F R2 U' R' U'
Ra|Swap two neighbours|R U' R' U' R U R D R' U' R D' R' U2 R' U'
Rb|Swap two neighbours|R2 F R U R U' R' F' R U2 R' U2 R U
Y|Swap a diagonal|F R U' R' U' R U R' F' R U R' U' R' F R F'
V|Swap a diagonal|R' U R' U' y R' F' R2 U' R' U R' F R F
Na|Swap a diagonal|R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'
Nb|Swap a diagonal|R' U R U' R' F' U' F R U R' F R' F' R U' R
Ga|G cycles|R2 U R' U R' U' R U' R2 U' D R' U R D'
Gb|G cycles|R' U' R U D' R2 U R' U R U' R U' R2 D
Gc|G cycles|R2 U' R U' R U R' U R2 U D' R U' R' D
Gd|G cycles|R U R' U' D R2 U' R U' R' U R' U R2 D'`);
  /* The short road: 16 algorithms that finish any last layer in four looks. */
  const pick = (from, no, group) => ({ ...from.find(a => a.no === no), group });
  const EO = rows('Edges', `
line|1. Make the yellow cross|F R U R' U' F'
L|1. Make the yellow cross|f R U R' U' f'
dot|1. Make the yellow cross|F R U R' U' F' f R U R' U' f'`).map(a => ({ ...a, partial: true }));
  const EASY = [...EO, ...['21', '22', '23', '24', '25', '26', '27'].map(n => pick(OLL, n, '2. Turn the top yellow')),
    ...['T', 'Y'].map(n => pick(PLL, n, '3. Place the corners')), ...['Ua', 'Ub', 'H', 'Z'].map(n => pick(PLL, n, '4. Place the edges'))];
  return { F2L, OLL, PLL, EASY, EO };
})();
if (typeof module !== 'undefined') module.exports = ALGS;
