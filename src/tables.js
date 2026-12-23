// CODATA 2018 values, in the order printed inside the calculator lid.
export const CONSTANTS = [
  ['mp', 1.67262192369e-27, 'Proton mass'], ['mn', 1.67492749804e-27, 'Neutron mass'],
  ['me', 9.1093837015e-31, 'Electron mass'], ['mμ', 1.883531627e-28, 'Muon mass'],
  ['a0', 5.29177210903e-11, 'Bohr radius'], ['h', 6.62607015e-34, 'Planck const'],
  ['μN', 5.0507837461e-27, 'Nuclear magneton'], ['μB', 9.2740100783e-24, 'Bohr magneton'],
  ['ħ', 1.054571817e-34, 'Planck/2π'], ['α', 7.2973525693e-3, 'Fine-structure'],
  ['re', 2.8179403262e-15, 'Electron radius'], ['λc', 2.42631023867e-12, 'Compton wavelen'],
  ['γp', 2.6752218744e8, 'Proton gyromag'], ['λcp', 1.32140985539e-15, 'Proton Compton'],
  ['λcn', 1.31959090581e-15, 'Neutron Compton'], ['R∞', 10973731.56816, 'Rydberg const'],
  ['u', 1.6605390666e-27, 'Atomic mass unit'], ['μp', 1.41060679736e-26, 'Proton moment'],
  ['μe', -9.2847647043e-24, 'Electron moment'], ['μn', -9.6623651e-27, 'Neutron moment'],
  ['μμ', -4.4904483e-26, 'Muon moment'], ['F', 96485.33212, 'Faraday const'],
  ['e', 1.602176634e-19, 'Elementary chg'], ['NA', 6.02214076e23, 'Avogadro const'],
  ['k', 1.380649e-23, 'Boltzmann const'], ['Vm', 0.02241396954, 'Molar volume'],
  ['R', 8.314462618, 'Molar gas const'], ['c0', 299792458, 'Speed of light'],
  ['c1', 3.741771852e-16, '1st radiation'], ['c2', 1.438776877e-2, '2nd radiation'],
  ['σ', 5.670374419e-8, 'Stefan-Boltzmann'], ['ε0', 8.8541878128e-12, 'Electric const'],
  ['μ0', 1.25663706212e-6, 'Magnetic const'], ['Φ0', 2.067833848e-15, 'Flux quantum'],
  ['g', 9.80665, 'Std gravity'], ['G0', 7.748091729e-5, 'Conductance qtm'],
  ['Z0', 376.730313668, 'Vacuum impedance'], ['t', 273.15, 'Celsius temp'],
  ['G', 6.6743e-11, 'Gravitation'], ['atm', 101325, 'Std atmosphere'],
];

const pair = (a, b, k) => [[`${a}▸${b}`, k, 1], [`${b}▸${a}`, 1, k]];
export const CONVERSIONS = [
  ...pair('in', 'cm', 2.54), ...pair('ft', 'm', 0.3048), ...pair('yd', 'm', 0.9144),
  ...pair('mile', 'km', 1.609344), ...pair('nmile', 'm', 1852), ...pair('acre', 'm²', 4046.856),
  ...pair('gal(US)', 'L', 3.785412), ...pair('gal(UK)', 'L', 4.54609), ...pair('pc', 'km', 3.085678e13),
  ...pair('km/h', 'm/s', 5 / 18), ...pair('oz', 'g', 28.34952), ...pair('lb', 'kg', 0.45359237),
  ...pair('atm', 'Pa', 101325), ...pair('mmHg', 'Pa', 133.3224), ...pair('hp', 'kW', 0.7457),
  ...pair('kgf/cm²', 'Pa', 98066.5), ...pair('kgf•m', 'J', 9.80665), ...pair('lbf/in²', 'kPa', 6.894757),
  ['°F▸°C', 'FC'], ['°C▸°F', 'CF'], ...pair('J', 'cal', 1 / 4.1858),
];

export const PREFIXES = { f: -15, p: -12, n: -9, μ: -6, m: -3, k: 3, M: 6, G: 9, T: 12, P: 15 };

// Built-in formulas for the programmable model. Text uses program syntax.
export const FORMULAS = [
  ['Quadratic root +', '(-B+√(B²-4AC))÷(2A)'], ['Quadratic root -', '(-B-√(B²-4AC))÷(2A)'],
  ['Heron area', '√((A+B+C)÷2×((A+B+C)÷2-A)×((A+B+C)÷2-B)×((A+B+C)÷2-C))'],
  ['Cosine rule side', '√(B²+C²-2B×C×cos(A))'], ['Normal density', 'e^(-(X-M)²÷(2S²))÷(S×√(2π))'],
  ['Compound interest', 'P×(1+I÷100)^(N)'], ['Loan payment', 'P×(I÷100)÷(1-(1+I÷100)^(-N))'],
  ['Free-fall dist', 'V×T+9.80665T²÷2'], ['Final velocity', '√(U²+2A×S)'],
  ['Projectile range', 'V²×sin(2A)÷9.80665'], ['Pendulum period', '2π√(L÷9.80665)'],
  ['Kinetic energy', 'M×V²÷2'], ['Centripetal force', 'M×V²÷R'],
  ['Coulomb force', '8.9875517923ᴇ9×P×Q÷R²'], ['Gravitation force', '6.6743ᴇ-11×M×N÷R²'],
  ['Parallel resist', 'A×B÷(A+B)'], ['Reactance of L', '2πF×L'], ['Reactance of C', '1÷(2πF×C)'],
  ['LC resonance', '1÷(2π√(L×C))'], ['RLC impedance', '√(R²+(2πF×L-1÷(2πF×C))²)'],
  ['3-phase power', '√(3)×V×I×P'], ['Sync speed', '120F÷P'], ['Slip percent', '(S-N)÷S×100'],
  ['RC charging', 'V×(1-e^(-T÷(R×C)))'], ['RL current rise', 'V÷R×(1-e^(-T×R÷L))'],
  ['Skin depth', '√(R÷(πF×M))'], ['Ideal gas press', 'N×8.314462618T÷V'],
  ['Reynolds number', 'D×V×L÷M'], ['Bragg angle', 'sin⁻¹(N×L÷(2D))'], ['Lens focal length', 'U×V÷(U+V)'],
];
