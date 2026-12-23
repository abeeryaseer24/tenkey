// Key maps and geometry. Positions are in the units of the face's own w x h
// box, so every key sits where it does on the physical unit.
// Key: [x, y, class, label, action, shiftLabel, shiftAction, alphaLabel, alphaAction, green]
// Actions: "i:tok tok" types tokens, "t:name" inserts a template, anything else is a command.

const grid = (ys, xs, cls, rows) => rows.flatMap((r, j) => r.map((k, i) => k && [xs[i], ys[j], cls, ...k])).filter(Boolean);

// ---------- high-resolution, non-programmable ----------
const X6 = [147, 308, 469, 630, 792, 954], X5 = [155, 352, 550, 748, 946];
export const CW = {
  id: 'cw', name: '991CW', kind: 'Scientific', w: 1098, h: 2300, size: { m: [104, 104], n: [132, 132], on: [88, 88], g: [104, 104] },
  lcd: { x: 112, y: 340, w: 874, h: 348, cols: 192, rows: 63, status: 0.17, ink: '#0b1210' },
  font: 'calc', lh: 15, lowerXYZ: true, start: 'home',
  keys: [
    [147, 890, 'on d', '', 'on', 'ON'], [308, 900, 'm d', '{home}', 'home', 'HOME'], [147, 1042, 'm d', '{sliders}', 'settings', 'SETTINGS'], [308, 1042, 'm d', '{back}', 'back'],
    [630, 900, 'm d nav', '{up}', 'up'], [469, 1042, 'm d nav', '{left}', 'left'], [630, 1042, 'm d nav ok', 'OK', 'ok'], [792, 1042, 'm d nav', '{right}', 'right'], [630, 1184, 'm d nav', '{down}', 'down'],
    [954, 909, 'pg pgu', '{pgup}', 'pgup'], [954, 1031, 'pg pgd', '{pgdn}', 'pgdn'],
    [147, 1211, 'm gold', '{shift}', 'shift', 'SHIFT'], [308, 1211, 'm g', '{var}', 'variable', 'VARIABLE'], [469, 1211, 'm g', 'f<i>(x)</i>', 'function', 'FUNCTION'],
    [792, 1211, 'm g', '{book}', 'catalog', 'CATALOG'], [954, 1211, 'm g', '{dots}', 'tools', 'TOOLS'],
    ...grid([1352, 1494], X6, 'm g', [
      [['<i class="big">x</i>', 'i:X', 'QR', 'qr'], ['{frac}', 't:frac', '{mixed}', 't:mixed'], ['{sqrt}', 't:sqrt', '{nroot}', 't:nroot'], ['{pow}', 't:pow', '{inv}', 'i:⁻¹'], ['{sq}', 'i:²', 'log', 'i:log('], ['{logb}', 't:logb', 'ln', 'i:ln(']],
      [['Ans', 'i:Ans'], ['sin', 'i:sin(', 'sin<sup>−1</sup>', 'i:sin⁻¹('], ['cos', 'i:cos(', 'cos<sup>−1</sup>', 'i:cos⁻¹('], ['tan', 'i:tan(', 'tan<sup>−1</sup>', 'i:tan⁻¹('], ['(', 'i:(', '=', 'i:='], [')', 'i:)', ',', 'i:,']],
    ]),
    ...grid([1651, 1817, 1981, 2147], X5, 'n g', [
      [['7', 'i:7', '<i>π</i>', 'i:π'], ['8', 'i:8', '<i>e</i>', 'i:e'], ['9', 'i:9', '<i>i</i>', 'i:i'], ['{del}', 'del', 'INS', 'ins'], ['AC', 'ac', 'OFF', 'off']],
      [['4', 'i:4', 'A', 'i:A'], ['5', 'i:5', 'B', 'i:B'], ['6', 'i:6', 'C', 'i:C'], ['×', 'i:×'], ['÷', 'i:÷']],
      [['1', 'i:1', 'D', 'i:D'], ['2', 'i:2', 'E', 'i:E'], ['3', 'i:3', 'F', 'i:F'], ['+', 'i:+', '° ’ ”', 'dms'], ['−', 'i:-', '(−)', 'i:neg']],
      [['0', 'i:0', '<i>x</i>', 'i:X'], ['<b>.</b>', 'i:.', '<i>y</i>', 'i:Y'], ['{e10}', 'e10', '<i>z</i>', 'i:Z'], ['{format}', 'format'], ['EXE', 'exe', '≈', 'approx']],
    ]),
  ],
};

// ---------- textbook display, non-programmable ----------
const ex = [213, 392, 572, 753, 932, 1112], e5 = [229, 445, 662, 880, 1097];
export const ES = {
  id: 'es', name: '991ES', kind: 'Scientific', w: 1325, h: 2650, size: { s: [158, 126], k: [155, 95], n: [188, 130] },
  lcd: { x: 160, y: 380, w: 1000, h: 395, cols: 96, rows: 31, status: 0.18, ink: '#1c2160' },
  font: 'main', lh: 8, start: 'calc',
  keys: [
    [200, 1008, 's v vl', '', 'shift', 'SHIFT', null], [383, 1030, 's v vl', '', 'alpha', null, null, 'ALPHA'], [938, 1027, 's v vr', '', 'mode', 'SETUP', 'setup', null, null, null, 'MODE'], [1120, 1000, 's v vr', '', 'on', null, null, null, null, null, 'ON'],
    [660, 975, 'rp rpu', '{tup}', 'up'], [545, 1090, 'rp rpl', '{tleft}', 'left'], [775, 1090, 'rp rpr', '{tright}', 'right'], [660, 1205, 'rp rpd', '{tdown}', 'down'],
    ...grid([1222, 1377, 1532, 1687], ex, 'k b', [
      [['CALC', 'calc', 'SOLVE', 'solve', '=', 'i:='], ['{int}', 't:int', '{diff}', 't:diff', ':', 'i::'], null, null, ['<i>x</i><sup>−1</sup>', 'i:⁻¹', '<i>x</i>!', 'i:!'], ['{logb}', 't:logb', '{sum}', 't:sum']],
      [['{frac}', 't:frac', '{mixed}', 't:mixed'], ['{sqrt}', 't:sqrt', '{cbrt}', 't:cbrt'], ['<i>x</i><sup>2</sup>', 'sq', '<i>x</i><sup>3</sup>', 'i:³', null, null, 'DEC'], ['<i>x</i>{pw}', 'xp', '{nroot}', 't:nroot', null, null, 'HEX'], ['log', 'lg', '10{pw}', 'ten', null, null, 'BIN'], ['ln', 'nl', '<i>e</i>{pw}', 'exp', null, null, 'OCT']],
      [['(−)', 'i:neg', '∠', 'i:∠', 'A', 'i:A'], ['° ’ ”', 'dms', '←', 'fact', 'B', 'i:B'], ['hyp', 'hyp', 'Abs', 't:abs', 'C', 'i:C'], ['sin', 'i:sin(', 'sin<sup>−1</sup>', 'i:sin⁻¹(', 'D', 'i:D'], ['cos', 'i:cos(', 'cos<sup>−1</sup>', 'i:cos⁻¹(', 'E', 'i:E'], ['tan', 'i:tan(', 'tan<sup>−1</sup>', 'i:tan⁻¹(', 'F', 'i:F']],
      [['RCL', 'rcl', 'STO', 'sto'], ['ENG', 'eng', '←', 'engb', '<i>i</i>', 'i:i'], ['(', 'i:(', '%', 'i:%'], [')', 'i:)', ',', 'i:,', 'X', 'i:X'], ['S⇔D', 'sd', '{abc}', 'abc', 'Y', 'i:Y'], ['M+', 'mplus', 'M−', 'mminus', 'M', 'i:M']],
    ]),
    ...grid([1867, 2055, 2243, 2428], e5, 'n w', [
      [['7', 'i:7', 'CONST', 'const'], ['8', 'i:8', 'CONV', 'conv'], ['9', 'i:9', 'CLR', 'clr'], ['DEL', 'del', 'INS', 'ins'], ['AC', 'ac', 'OFF', 'off']],
      [['4', 'i:4', 'MATRIX', 'matmenu'], ['5', 'i:5', 'VECTOR', 'vctmenu'], ['6', 'i:6'], ['×', 'i:×', '<i>n</i>P<i>r</i>', 'i:nPr'], ['÷', 'i:÷', '<i>n</i>C<i>r</i>', 'i:nCr']],
      [['1', 'i:1', 'STAT', 'statmenu'], ['2', 'i:2', 'CMPLX', 'cplxmenu'], ['3', 'i:3', 'BASE', 'basemenu'], ['+', 'i:+', 'Pol', 'i:Pol('], ['−', 'i:-', 'Rec', 'i:Rec(']],
      [['0', 'i:0', 'Rnd', 'i:Rnd('], ['<b>•</b>', 'i:.', 'Ran#', 'i:Ran#', 'RanInt', 'i:RanInt('], ['×10<sup><i>x</i></sup>', 'i:ᴇ', '<i>π</i>', 'i:π', '<i>e</i>', 'i:e'], ['Ans', 'i:Ans', 'DRG▸', 'drg'], ['=', 'exe']],
    ]),
  ],
};

// ---------- programmable ----------
const px = [223, 405, 585, 764, 944, 1125], p5 = [238, 455, 672, 889, 1106];
export const PRG = {
  id: 'prg', name: '5800P', kind: 'Programmable', w: 1348, h: 2715, size: { r: [146, 146], k: [147, 92], n: [187, 128] },
  lcd: { x: 145, y: 290, w: 1025, h: 498, cols: 96, rows: 32, status: 0.16, ink: '#0f1a14' },
  font: 'main', lh: 8, start: 'calc', allComplex: true,
  keys: [
    [225, 1045, 'r d', '', 'mode', 'SETUP', 'setup', null, null, null, 'MODE'], [430, 1128, 'r d', '', 'function', null, null, null, null, null, 'FUNCTION'],
    [895, 990, 'pd pdu', '{oup}', 'up'], [681, 1070, 'pd pdl', '{oleft}', 'left'], [1110, 1070, 'pd pdr', '{oright}', 'right'], [895, 1153, 'pd pdd', '{odown}', 'down'],
    ...grid([1332, 1488, 1640, 1797], px, 'k c', [
      [['SHIFT', 'shift'], ['ALPHA', 'alpha', '<u>A</u>-LOCK', 'alock'], ['EXIT', 'back'], ['FMLA', 'fmla'], ['CALC', 'calc'], ['SOLVE', 'solve']],
      [['FILE', 'file', 'Prog', 'i:Prog '], ['{sqrt}', 't:sqrt', ':', 'i::', '”', 'i:"'], ['<i>x</i><sup>2</sup>', 'sq', '◢', 'i:◢', null, null, 'DEC'], ['log', 'lg', '10{pw}', 'ten', null, null, 'HEX'], ['ln', 'nl', '<i>e</i>{pw}', 'exp', '[', 'i:[', 'BIN'], ['<i>x</i>{pw}', 'xp', '{nroot}', 't:nroot', ']', 'i:]', 'OCT']],
      [['<i class="big">i</i>', 'i:i', '∠', 'i:∠', 'A', 'i:A'], ['{frac}', 't:frac', '{mixed}', 't:mixed', 'B', 'i:B'], ['° ’ ”', 'dms', '←', 'fact', 'C', 'i:C'], ['sin', 'i:sin(', 'sin<sup>−1</sup>', 'i:sin⁻¹(', 'D', 'i:D'], ['cos', 'i:cos(', 'cos<sup>−1</sup>', 'i:cos⁻¹(', 'E', 'i:E'], ['tan', 'i:tan(', 'tan<sup>−1</sup>', 'i:tan⁻¹(', 'F', 'i:F']],
      [['RCL', 'rcl', 'STO', 'sto', '=', 'i:='], ['S⇔D', 'sd', '{abc}', 'abc'], ['(', 'i:(', '{cbrt}', 't:cbrt', 'G', 'i:G'], [')', 'i:)', '<i>x</i><sup>−1</sup>', 'i:⁻¹', 'H', 'i:H'], [',', 'i:,', '%', 'i:%', 'I', 'i:I'], ['M+', 'mplus', 'M−', 'mminus', 'J', 'i:J']],
    ]),
    ...grid([1980, 2168, 2358, 2545], p5, 'n k2', [
      [['7', 'i:7', null, null, 'K', 'i:K'], ['8', 'i:8', null, null, 'L', 'i:L'], ['9', 'i:9', null, null, 'M', 'i:M'], ['DEL', 'del', 'INS', 'ins'], ['AC<small>/ON</small>', 'ac', 'OFF', 'off']],
      [['4', 'i:4', null, null, 'N', 'i:N'], ['5', 'i:5', null, null, 'O', 'i:O'], ['6', 'i:6', null, null, 'P', 'i:P'], ['×', 'i:×', '<s>ENG</s>', 'engb', 'Q', 'i:Q'], ['÷', 'i:÷', 'ENG', 'eng', 'R', 'i:R']],
      [['1', 'i:1', null, null, 'S', 'i:S'], ['2', 'i:2', null, null, 'T', 'i:T'], ['3', 'i:3', null, null, 'U', 'i:U'], ['+', 'i:+', 'Pol', 'i:Pol(', 'V', 'i:V'], ['−', 'i:-', 'Rec', 'i:Rec(', 'W', 'i:W']],
      [['0', 'i:0', 'Rnd', 'i:Rnd(', 'X', 'i:X'], ['<b>•</b>', 'i:.', 'Dim Z', 'i:DimZ', 'Y', 'i:Y'], ['×10<sup><i>x</i></sup>', 'i:ᴇ', '<i>π</i>', 'i:π', 'Z', 'i:Z'], ['(−)', 'i:neg', 'Ans', 'i:Ans', 'SPACE', 'i: '], ['EXE', 'exe']],
    ]),
  ],
};

// ---------- high-resolution with MENU and OPTN ----------
const mx = [139, 302, 466, 630, 794, 957], m5 = [152, 348, 543, 740, 937];
export const EX = {
  id: 'ex', name: '991EX', kind: 'Scientific', w: 1092, h: 2348, size: { r: [84, 84], xp: [366, 246], f: [138, 82], n: [160, 107] },
  lcd: { x: 109, y: 325, w: 874, h: 382, cols: 192, rows: 63, status: 0.16, ink: '#101a16' },
  font: 'calc', lh: 15, lowerXYZ: true, start: 'calc',
  keys: [
    [134, 920, 'r', '', 'shift', 'SHIFT'], [281, 920, 'r', '', 'alpha', null, null, 'ALPHA'], [815, 920, 'r', '', 'mode', 'SETUP', 'setup', null, null, null, 'MENU'], [962, 920, 'r', '', 'on', null, null, null, null, null, 'ON'],
    [546, 990, 'xp xpu', '', 'up'], [546, 990, 'xp xpl', '', 'left'], [546, 990, 'xp xpr', '', 'right'], [546, 990, 'xp xpd', '', 'down'],
    [139, 1098, 'f cl', 'OPTN', 'tools', 'QR', 'qr'], [302, 1098, 'f', 'CALC', 'calc', 'SOLVE', 'solve', '=', 'i:='], [794, 1098, 'f', '{int}', 't:int', '{diff}', 't:diff', ':', 'i::'], [957, 1098, 'f cr', '<i class="big">x</i>', 'i:X', '{sum}', 't:sum'],
    ...grid([1231, 1369, 1500], mx, 'f', [
      [['{frac}', 't:frac', '{mixed}', 't:mixed'], ['{sqrt}', 't:sqrt', '{cbrt}', 't:cbrt'], ['<i>x</i><sup>2</sup>', 'sq', '<i>x</i><sup>3</sup>', 'i:³', null, null, 'DEC'], ['<i>x</i>{pw}', 'xp', '{nroot}', 't:nroot', null, null, 'HEX'], ['{logb}', 't:logb', '10{pw}', 'ten', null, null, 'BIN'], ['ln', 'nl', '<i>e</i>{pw}', 'exp', null, null, 'OCT']],
      [['(−)', 'i:neg', 'log', 'i:log(', 'A', 'i:A'], ['° ’ ”', 'dms', 'FACT', 'fact', 'B', 'i:B'], ['<i>x</i><sup>−1</sup>', 'i:⁻¹', '<i>x</i>!', 'i:!', 'C', 'i:C'], ['sin', 'i:sin(', 'sin<sup>−1</sup>', 'i:sin⁻¹(', 'D', 'i:D'], ['cos', 'i:cos(', 'cos<sup>−1</sup>', 'i:cos⁻¹(', 'E', 'i:E'], ['tan', 'i:tan(', 'tan<sup>−1</sup>', 'i:tan⁻¹(', 'F', 'i:F']],
      [['STO', 'sto', 'RECALL', 'recalllist'], ['ENG', 'eng', '←', 'angeng', '<i>i</i>', 'i:i'], ['(', 'i:(', 'Abs', 't:abs'], [')', 'i:)', ',', 'i:,', '<i>x</i>', 'i:X'], ['S⇔D', 'sd', '{abc}', 'abc', '<i>y</i>', 'i:Y'], ['M+', 'mplus', 'M−', 'mminus', 'M', 'i:M']],
    ]),
    ...grid([1659, 1821, 1980, 2142], m5, 'n', [
      [['7', 'i:7', 'CONST', 'const'], ['8', 'i:8', 'CONV', 'conv'], ['9', 'i:9', 'RESET', 'clr'], ['DEL', 'del', 'INS', 'ins', 'UNDO', 'undo'], ['AC', 'ac', 'OFF', 'off']],
      [['4', 'i:4'], ['5', 'i:5'], ['6', 'i:6'], ['×', 'i:×', '<i>n</i>P<i>r</i>', 'i:nPr'], ['÷', 'i:÷', '<i>n</i>C<i>r</i>', 'i:nCr']],
      [['1', 'i:1'], ['2', 'i:2'], ['3', 'i:3'], ['+', 'i:+', 'Pol', 'i:Pol('], ['−', 'i:-', 'Rec', 'i:Rec(']],
      [['0', 'i:0', 'Rnd', 'i:Rnd('], ['<b>•</b>', 'i:.', 'Ran#', 'i:Ran#', 'RanInt', 'i:RanInt('], ['×10<sup><i>x</i></sup>', 'i:ᴇ', '<i>π</i>', 'i:π', '<i>e</i>', 'i:e'], ['Ans', 'i:Ans', '%', 'i:%'], ['=', 'exe', '≈', 'approx']],
    ]),
  ],
};
export const FACES = [EX, CW, ES, PRG];
