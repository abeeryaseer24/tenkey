# Tenkey

Three scientific calculators for phone and tablet, laid out key for key like the ones on your desk. Free, no ads, no account, and it works with no connection.

| Face | Type | Follows the layout of |
| --- | --- | --- |
| 991CW | Scientific | fx-991CW |
| 991ES PLUS | Scientific | fx-991ES PLUS |
| 5800P | Programmable | fx-5800P |

A phone shows one calculator, full screen. Tap the name at the top left to switch. A tablet held sideways shows all three.

## Install

Open the site in Safari (iPhone, iPad) or Chrome (Android), then choose **Add to Home Screen**. It opens like any other app and keeps working offline.

## What works

- Textbook entry and display: fractions, roots, powers, integrals, derivatives, sums
- Exact answers as fractions, surds and multiples of π, with the usual switch to decimals
- 991CW: Calculate, Statistics, Distribution, Spreadsheet, Table, Equation, Inequality, Complex, Base-N, Matrix, Vector, Ratio and Math Box, plus CATALOG, VARIABLE, FUNCTION and FORMAT
- 991ES PLUS: COMP, CMPLX, STAT, BASE-N, EQN, MATRIX, TABLE, VECTOR, INEQ, RATIO and DIST, with CALC, SOLVE, 40 constants and 40 conversions
- 5800P: programs with `If`, `For`, `While`, `Do`, `Goto`, `Prog`, `Locate`, `Getkey`, `Dim Z` and more, and 30 built-in formulas

## Writing programs

On the 5800P, press MODE, choose PROG, then NEW. Longer programs are easier to type or paste as text: tap the calculator's name, then **Edit 5800P programs as text**.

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
- QR codes, and the spreadsheet's Min, Max and Fill Value, are not included.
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
