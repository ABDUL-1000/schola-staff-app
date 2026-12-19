/**
 * Equation keys by subject, the same set as the web's equation window
 * (schola-staff-web src/components/math/equation-button.tsx). Keep them in step.
 * In `tex`, #@ / #? / #0 mark the boxes to fill (the cursor goes to the first).
 */
export type Key = { label: string; tex: string; title: string }
export type Group = { name: string; keys: Key[] }
export type Mode = 'math' | 'phys' | 'chem' | 'bio' | 'more'

const k = (label: string, src: string, title: string): Key => ({
  label,
  tex: src,
  title,
})
/** Text inside an equation (units, words) stays upright. */
const t = (s: string) => `\\text{${s}}`

export const SUBJECTS: Record<
  Exclude<Mode, 'chem'>,
  { groups: Group[]; formulas: Key[] }
> = {
  math: {
    groups: [
      {
        name: 'Basics',
        keys: [
          k('a/b', '\\frac{#@}{#?}', 'Fraction'),
          k('x²', '#@^{2}', 'Squared'),
          k('xⁿ', '#@^{#?}', 'Power'),
          k('xₙ', '#@_{#?}', 'Subscript'),
          k('√', '\\sqrt{#0}', 'Square root'),
          k('∛', '\\sqrt[3]{#0}', 'Cube root'),
          k('ⁿ√', '\\sqrt[#?]{#0}', 'nth root'),
          k('×', '\\times', 'Times'),
          k('÷', '\\div', 'Divide'),
          k('±', '\\pm', 'Plus or minus'),
          k('( )', '\\left(#0\\right)', 'Brackets'),
          k('|x|', '\\left|#0\\right|', 'Absolute value'),
          k('a b/c', '#?\\frac{#?}{#?}', 'Mixed number'),
          k('%', '\\%', 'Percent'),
        ],
      },
      {
        name: 'Compare',
        keys: [
          k('=', '=', 'Equals'),
          k('≠', '\\ne', 'Not equal'),
          k('<', '<', 'Less than'),
          k('>', '>', 'Greater than'),
          k('≤', '\\le', 'Less than or equal'),
          k('≥', '\\ge', 'Greater than or equal'),
          k('≈', '\\approx', 'Approximately'),
          k('∝', '\\propto', 'Varies as'),
          k('≡', '\\equiv', 'Identical / congruent (mod)'),
        ],
      },
      {
        name: 'Geometry & trig',
        keys: [
          k('°', '^{\\circ}', 'Degrees'),
          k('∠', '\\angle', 'Angle'),
          k('△', '\\triangle', 'Triangle'),
          k('∥', '\\parallel', 'Parallel'),
          k('⊥', '\\perp', 'Perpendicular'),
          k('≅', '\\cong', 'Congruent'),
          k('π', '\\pi', 'Pi'),
          k('θ', '\\theta', 'Theta'),
          k('sin', '\\sin #0', 'Sine'),
          k('cos', '\\cos #0', 'Cosine'),
          k('tan', '\\tan #0', 'Tangent'),
          k('sin⁻¹', '\\sin^{-1}#0', 'Inverse sine'),
          k('AB̅', '\\overline{#@}', 'Line segment'),
          k('AB→', '\\overrightarrow{#@}', 'Vector AB'),
        ],
      },
      {
        name: 'Algebra & calculus',
        keys: [
          k('log', '\\log_{#?}#0', 'Logarithm'),
          k('ln', '\\ln #0', 'Natural log'),
          k('Σ', '\\sum_{#?}^{#?}#0', 'Sum'),
          k('∫', '\\int_{#?}^{#?}#0\\,dx', 'Integral'),
          k('dy/dx', '\\frac{dy}{dx}', 'Derivative'),
          k('lim', '\\lim_{#?\\to#?}#0', 'Limit'),
          k('f(x)', 'f\\left(#0\\right)', 'Function'),
          k('x̄', '\\bar{#@}', 'Mean (bar)'),
          k('v⃗', '\\vec{#@}', 'Vector'),
          k(
            '[ ]',
            '\\begin{pmatrix}#? & #?\\\\ #? & #?\\end{pmatrix}',
            '2×2 matrix',
          ),
          k(
            '|A|',
            '\\begin{vmatrix}#? & #?\\\\ #? & #?\\end{vmatrix}',
            'Determinant',
          ),
          k('ⁿCᵣ', '{}^{#?}C_{#?}', 'Combination'),
          k('ⁿPᵣ', '{}^{#?}P_{#?}', 'Permutation'),
          k('n!', '#@!', 'Factorial'),
          k('∞', '\\infty', 'Infinity'),
        ],
      },
      {
        name: 'Sets & logic',
        keys: [
          k('∈', '\\in', 'Element of'),
          k('∉', '\\notin', 'Not an element of'),
          k('⊂', '\\subset', 'Subset'),
          k('⊆', '\\subseteq', 'Subset or equal'),
          k('∪', '\\cup', 'Union'),
          k('∩', '\\cap', 'Intersection'),
          k("A'", "#@'", 'Complement'),
          k('∅', '\\emptyset', 'Empty set'),
          k('{ }', '\\left\\{#0\\right\\}', 'Set brackets'),
          k('ℝ', '\\mathbb{R}', 'Real numbers'),
          k('ℕ', '\\mathbb{N}', 'Natural numbers'),
          k('⇒', '\\Rightarrow', 'Implies'),
          k('⇔', '\\Leftrightarrow', 'If and only if'),
          k('∴', '\\therefore', 'Therefore'),
          k('∵', '\\because', 'Because'),
          k('¬', '\\neg', 'Not'),
          k('∧', '\\wedge', 'And'),
          k('∨', '\\vee', 'Or'),
        ],
      },
      {
        name: 'Greek',
        keys: [
          'alpha',
          'beta',
          'gamma',
          'delta',
          'epsilon',
          'theta',
          'lambda',
          'mu',
          'pi',
          'rho',
          'sigma',
          'phi',
          'omega',
          'Delta',
          'Sigma',
          'Omega',
        ].map((g) => {
          const ch: Record<string, string> = {
            alpha: 'α',
            beta: 'β',
            gamma: 'γ',
            delta: 'δ',
            epsilon: 'ε',
            theta: 'θ',
            lambda: 'λ',
            mu: 'μ',
            pi: 'π',
            rho: 'ρ',
            sigma: 'σ',
            phi: 'φ',
            omega: 'ω',
            Delta: 'Δ',
            Sigma: 'Σ',
            Omega: 'Ω',
          }
          return k(ch[g], `\\${g}`, g)
        }),
      },
    ],
    formulas: [
      k(
        'Quadratic formula',
        'x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}',
        'Quadratic formula',
      ),
      k('Pythagoras', 'a^2+b^2=c^2', "Pythagoras' theorem"),
      k('Area of circle', 'A=\\pi r^2', 'Area of a circle'),
      k('Gradient', 'm=\\frac{y_2-y_1}{x_2-x_1}', 'Gradient'),
      k('Simple interest', 'I=\\frac{PRT}{100}', 'Simple interest'),
      k(
        'Mean',
        '\\bar{x}=\\frac{\\sum fx}{\\sum f}',
        'Mean of a frequency table',
      ),
    ],
  },
  phys: {
    groups: [
      {
        name: 'Units',
        keys: [
          k('m s⁻¹', t('m s') + '^{-1}', 'Metres per second'),
          k('m s⁻²', t('m s') + '^{-2}', 'Metres per second squared'),
          k('N', t('N'), 'Newton'),
          k('J', t('J'), 'Joule'),
          k('W', t('W'), 'Watt'),
          k('Pa', t('Pa'), 'Pascal'),
          k('Hz', t('Hz'), 'Hertz'),
          k('V', t('V'), 'Volt'),
          k('A', t('A'), 'Ampere'),
          k('Ω', '\\Omega', 'Ohm'),
          k('C', t('C'), 'Coulomb'),
          k('°C', '^{\\circ}' + t('C'), 'Degrees Celsius'),
          k('K', t('K'), 'Kelvin'),
          k('kg m⁻³', t('kg m') + '^{-3}', 'Density unit'),
          k('×10ⁿ', '\\times10^{#?}', 'Standard form'),
        ],
      },
      {
        name: 'Quantities',
        keys: [
          k('Δ', '\\Delta', 'Change in'),
          k('λ', '\\lambda', 'Wavelength'),
          k('μ', '\\mu', 'Mu (micro / friction)'),
          k('ρ', '\\rho', 'Density / resistivity'),
          k('θ', '\\theta', 'Angle'),
          k('ω', '\\omega', 'Angular speed'),
          k('ε', '\\varepsilon', 'E.m.f.'),
          k('η', '\\eta', 'Efficiency'),
          k('φ', '\\phi', 'Phase / flux'),
          k('ν', '\\nu', 'Frequency (nu)'),
          k('v⃗', '\\vec{#@}', 'Vector'),
          k('∝', '\\propto', 'Proportional to'),
          k('½', '\\frac{1}{2}', 'Half'),
          k('a/b', '\\frac{#@}{#?}', 'Fraction'),
          k('x²', '#@^{2}', 'Squared'),
          k('xₙ', '#@_{#?}', 'Subscript'),
          k('√', '\\sqrt{#0}', 'Square root'),
          k('→', '\\rightarrow', 'Arrow'),
        ],
      },
    ],
    formulas: [
      k('v = u + at', 'v=u+at', 'Equation of motion'),
      k('s = ut + ½at²', 's=ut+\\frac{1}{2}at^2', 'Equation of motion'),
      k('v² = u² + 2as', 'v^2=u^2+2as', 'Equation of motion'),
      k('F = ma', 'F=ma', "Newton's second law"),
      k('V = IR', 'V=IR', "Ohm's law"),
      k('P = IV', 'P=IV', 'Electrical power'),
      k('E = mc²', 'E=mc^2', 'Mass–energy'),
      k('v = fλ', 'v=f\\lambda', 'Wave equation'),
      k(
        '1/f = 1/u + 1/v',
        '\\frac{1}{f}=\\frac{1}{u}+\\frac{1}{v}',
        'Lens formula',
      ),
      k(
        'P₁V₁/T₁ = P₂V₂/T₂',
        '\\frac{P_1V_1}{T_1}=\\frac{P_2V_2}{T_2}',
        'General gas law',
      ),
    ],
  },
  bio: {
    groups: [
      {
        name: 'Genetics',
        keys: [
          k('♂', t('♂'), 'Male'),
          k('♀', t('♀'), 'Female'),
          k('×', '\\times', 'Crossed with'),
          k('F₁', 'F_1', 'First generation'),
          k('F₂', 'F_2', 'Second generation'),
          k('Xᴬ', '#@^{#?}', 'Sex-linked allele, e.g. X^A'),
          k('a : b', '#?:#?', 'Ratio'),
          k('→', '\\rightarrow', 'Gives'),
        ],
      },
      {
        name: 'Science',
        keys: [
          k('→', '\\rightarrow', 'Arrow'),
          k('⇌', '\\rightleftharpoons', 'Reversible'),
          k('→ over', '\\xrightarrow{#?}', 'Arrow with words on top'),
          k('↑', '\\uparrow', 'Up / gas'),
          k('↓', '\\downarrow', 'Down / precipitate'),
          k('°C', '^{\\circ}' + t('C'), 'Degrees Celsius'),
          k('%', '\\%', 'Percent'),
          k('pH', t('pH'), 'pH'),
          k('μm', '\\mu' + t('m'), 'Micrometre'),
          k('cm³', t('cm') + '^3', 'Cubic centimetre'),
          k('dm³', t('dm') + '^3', 'Cubic decimetre'),
          k('×10ⁿ', '\\times10^{#?}', 'Standard form'),
          k('xₙ', '#@_{#?}', 'Subscript, e.g. CO₂'),
          k('xⁿ', '#@^{#?}', 'Power'),
          k('a/b', '\\frac{#@}{#?}', 'Fraction'),
          k('≈', '\\approx', 'Approximately'),
        ],
      },
    ],
    formulas: [
      k(
        'Photosynthesis (words)',
        t('carbon dioxide') +
          '+' +
          t('water') +
          '\\xrightarrow[\\text{chlorophyll}]{\\text{light}}' +
          t('glucose') +
          '+' +
          t('oxygen'),
        'Photosynthesis',
      ),
      k(
        'Photosynthesis',
        '6CO_2+6H_2O\\xrightarrow{\\text{light}}C_6H_{12}O_6+6O_2',
        'Photosynthesis',
      ),
      k(
        'Respiration',
        'C_6H_{12}O_6+6O_2\\rightarrow6CO_2+6H_2O+' + t('energy'),
        'Aerobic respiration',
      ),
      k('Tt × Tt', 'Tt\\times Tt', 'Monohybrid cross'),
      k('1 : 2 : 1', '1\\,TT:2\\,Tt:1\\,tt', 'Genotype ratio'),
      k(
        'Magnification',
        t('magnification') +
          '=\\frac{' +
          t('image size') +
          '}{' +
          t('actual size') +
          '}',
        'Magnification',
      ),
    ],
  },
  more: {
    groups: [
      {
        name: 'Money & everyday',
        keys: [
          k('₦', t('₦'), 'Naira'),
          k('k', t('k'), 'Kobo'),
          k('%', '\\%', 'Percent'),
          k('a : b', '#?:#?', 'Ratio'),
          k('×', '\\times', 'Times'),
          k('÷', '\\div', 'Divide'),
          k('±', '\\pm', 'Plus or minus'),
          k('≈', '\\approx', 'Approximately'),
          k('✓', '\\checkmark', 'Tick'),
          k('a/b', '\\frac{#@}{#?}', 'Fraction'),
          k('x̄', '\\bar{#@}', 'Mean'),
          k('Σ', '\\sum', 'Sum'),
        ],
      },
      {
        name: 'Geography & time',
        keys: [
          k('°', '^{\\circ}', 'Degrees'),
          k('′', '^{\\prime}', 'Minutes (angle)'),
          k('″', '^{\\prime\\prime}', 'Seconds (angle)'),
          k('°N', '^{\\circ}' + t('N'), 'Degrees north'),
          k('°S', '^{\\circ}' + t('S'), 'Degrees south'),
          k('°E', '^{\\circ}' + t('E'), 'Degrees east'),
          k('°W', '^{\\circ}' + t('W'), 'Degrees west'),
          k('km²', t('km') + '^2', 'Square kilometres'),
          k('mm', t('mm'), 'Millimetres (rainfall)'),
          k('1 : n', '1:#?', 'Map scale'),
        ],
      },
    ],
    formulas: [
      k(
        'Profit %',
        '\\frac{' + t('Profit') + '}{' + t('Cost price') + '}\\times100\\%',
        'Profit percentage',
      ),
      k('Simple interest', 'I=\\frac{PRT}{100}', 'Simple interest'),
      k(
        'Compound amount',
        'A=P\\left(1+\\frac{r}{100}\\right)^n',
        'Compound interest',
      ),
      k(
        'Population density',
        t('Density') + '=\\frac{' + t('Population') + '}{' + t('Area') + '}',
        'Population density',
      ),
      k('Scale 1 : 50 000', '1:50\\,000', 'Map scale'),
    ],
  },
}


export const MODES: [Mode, string, 'calculator-outline' | 'magnet-outline' | 'flask-outline' | 'leaf-outline' | 'sparkles-outline'][] = [
  ['math', 'Maths', 'calculator-outline'],
  ['phys', 'Physics', 'magnet-outline'],
  ['chem', 'Chemistry', 'flask-outline'],
  ['bio', 'Biology & science', 'leaf-outline'],
  ['more', 'Other subjects', 'sparkles-outline'],
]

export const CHEM_KEYS: { label: string; ins: string; title: string }[] = [
  { label: '→', ins: ' -> ', title: 'Reaction arrow' },
  { label: '⇌', ins: ' <=> ', title: 'Reversible reaction' },
  { label: '→ heat', ins: ' ->[\\Delta] ', title: 'Arrow with heat (Δ)' },
  {
    label: '→ text',
    ins: ' ->[catalyst] ',
    title: 'Arrow with words on top (edit "catalyst")',
  },
  { label: '↑ gas', ins: ' ^', title: 'Gas given off' },
  { label: '↓ ppt', ins: ' v', title: 'Precipitate' },
  { label: '(aq)', ins: '(aq)', title: 'Aqueous' },
  { label: '(s)', ins: '(s)', title: 'Solid' },
  { label: '(l)', ins: '(l)', title: 'Liquid' },
  { label: '(g)', ins: '(g)', title: 'Gas' },
  { label: 'ion²⁺', ins: '^2+', title: 'Charge, e.g. Cu^2+' },
  { label: 'ion⁻', ins: '^-', title: 'Negative charge, e.g. Cl^-' },
  { label: 'e⁻', ins: 'e-', title: 'Electron' },
  { label: '·5H₂O', ins: '*5H2O', title: 'Water of crystallisation' },
  {
    label: '¹⁴₆C',
    ins: '^{14}_{6}C',
    title: 'Isotope (mass and atomic number)',
  },
]
export const CHEM_EXAMPLES = [
  '2H2 + O2 -> 2H2O',
  'CaCO3 ->[\\Delta] CaO + CO2 ^',
  'N2 + 3H2 <=> 2NH3',
  'Ag+ + Cl- -> AgCl v',
  'CuSO4*5H2O',
]


/** A key's TeX with its boxes emptied, and where the cursor goes (the first box). */
export function snippet(tex: string): { text: string; cursor: number } {
  const first = tex.search(/#[@?0]/)
  const text = tex.replace(/#[@?0]/g, '')
  if (first < 0) return { text, cursor: text.length }
  // Position in the emptied text: drop the markers before it.
  return { text, cursor: tex.slice(0, first).replace(/#[@?0]/g, '').length }
}
