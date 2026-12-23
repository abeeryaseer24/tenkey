# Tenkey

Four scientific calculators for phone and tablet, laid out key for key like the ones on your desk. Free, no ads, no account, and it works with no connection.

| Face | Type | Follows the layout of |
| --- | --- | --- |
| 991EX | Scientific | fx-991EX |
| 991CW | Scientific | fx-991CW |
| 991ES PLUS | Scientific | fx-991ES PLUS |
| 5800P | Programmable | fx-5800P |

Choose a calculator from the first page and it opens full screen. History, formulas, a short guide and settings sit behind one button at the top right. A tablet held sideways keeps the history beside the keys.

## Install

Tap **Install Tenkey** on the first page. On iPhone and iPad it shows the steps: in Safari, tap Share, then **Add to Home Screen**. It opens like any other app and keeps working offline.

## What works

- Textbook entry and display: fractions, roots, powers, integrals, derivatives, sums
- Exact answers as fractions, surds and multiples of π, with the usual switch to decimals
- 991EX: the twelve-app MENU, OPTN, RECALL, UNDO, grouped constants and conversions
- 991CW: Calculate, Statistics, Distribution, Spreadsheet, Table, Equation, Inequality, Complex, Base-N, Matrix, Vector, Ratio and Math Box, plus CATALOG, VARIABLE, FUNCTION and FORMAT
- 991ES PLUS: COMP, CMPLX, STAT, BASE-N, EQN, MATRIX, TABLE, VECTOR, INEQ, RATIO and DIST, with CALC, SOLVE, 40 constants and 40 conversions
- 5800P: programs with `If`, `For`, `While`, `Do`, `Goto`, `Prog`, `Locate`, `Getkey`, `Dim Z` and more, and 30 built-in formulas

- Graph: draw up to three lines, drag, zoom and trace, with crossings, highest and lowest points and meeting points listed. SHIFT then the QR key sends the f(x) on the display there
- Back up memories, history and programs to a file, and restore them on another device (Settings)

## Writing programs

On the 5800P, press MODE, choose PROG, then NEW. Longer programs are easier to type or paste as text: tap the button at the top right, then **Programs**.

```
"R"?→R
πR²◢
2πR
```

`->`, `=>`, `<=`, `>=`, `<>` and `*` are converted to the calculator's own symbols when you save.

## Differences from the hardware

- Arithmetic uses 64-bit floats with exact fractions and roots on top, so the last displayed digit can occasionally differ.
- Constants are the CODATA 2018 values. Older hardware carries earlier ones.
- The 5800P has no RECUR or LINK mode, its formula list is shorter, and `Getkey` returns this app's own key codes.
- Settings such as Decimal Mark, Contrast and Digit Separator are left out.
- The QR key opens the built-in graph instead of showing a code. The spreadsheet's Min, Max and Fill Value are not included.
- An app is not accepted in exams.

## Development

No build step and no dependencies. Node 20 or later runs the tools.

```
npm start   # http://localhost:8080
npm test
```

After changing any shipped file, raise `VERSION` in `sw.js` so installed copies update.

## Trademarks

Tenkey is an independent project. It is not made, endorsed or supported by CASIO COMPUTER CO., LTD. CASIO, ClassWiz and the model names above are used only to say which layouts the faces follow. No code, firmware or artwork from any calculator is included.
