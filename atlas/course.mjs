// Paths are relative to the repository's GitHub Pages root.
export const units = [
  'Metrics, bases & continuity',
  'Products & quotients',
  'Connectedness & compactness',
  'Separation axioms & Urysohn',
  'Completeness & contractions',
  'Loops, covers & the projective plane',
  'Classification, surfaces & knots'
];
export const chapters = [
  [
    1,
    'Metrics & bases',
    'atlas/metrics.html',
    'Morph the unit ball from a diamond to a circle to a square.',
    'Metric ball morpher'
  ],
  [
    1,
    'Continuity & preimages',
    'atlas/continuity.html',
    'Slide an open interval through the codomain and trace its preimage.',
    'Preimage flashlight'
  ],
  [
    2,
    'Products & quotients',
    'twisted-toroids/quotient.html',
    'Start with a square and identify its edges to build a surface.',
    'Fundamental polygon folder'
  ],
  [
    3,
    'Connectedness & compactness',
    'atlas/compactness.html',
    'Zoom into the sine curve, test an open cover, and add a point at infinity.',
    'Sine curve · Open covers · Compactification'
  ],
  [
    4,
    'Separation & Urysohn’s lemma',
    'atlas/separation.html',
    'Separate two closed sets by a continuous height function.',
    'Two origins · Urysohn heightmap'
  ],
  [
    5,
    'Completeness & contractions',
    'atlas/contractions.html',
    'Iterate a rotated contraction and measure the error at each step.',
    'Contraction mapping toy'
  ],
  [
    6,
    'The fundamental group',
    'atlas/loops.html',
    'Tighten a based loop in the punctured plane while tracking its winding.',
    'Rubber-band loops'
  ],
  [
    6,
    'Covering spaces',
    'atlas/covering.html',
    'Lift a circular path to a helix or a word in two loops to a tree.',
    'Helix & Cayley tree'
  ],
  [
    6,
    'The real projective plane',
    'atlas/rp2.html',
    'Follow one point through four descriptions of the projective plane.',
    'Four lenses, one space'
  ],
  [
    7,
    'Classification of surfaces',
    'atlas/classification.html',
    'Cut and reglue a torus with one crosscap into three crosscaps.',
    'Dyck’s theorem'
  ],
  [
    7,
    'Knots & surfaces',
    'twisted-toroids/index.html',
    'Twist and cut polygonal tori, close braids, and inspect their Seifert surfaces.',
    'Twisted Toroids'
  ]
].map(([unit, title, path, summary, lab], i) => ({ number: i + 1, unit, title, path, summary, lab }));

export const cards = [
  [
    'Set theory & foundations',
    'A topology contains the empty set and the whole space, and is closed under arbitrary unions and finite intersections. A basis generates the open sets by unions.',
    'Which unions and intersections stay open?'
  ],
  [
    'Tychonoff’s theorem',
    'Any product of compact spaces is compact in the product topology. Basic open sets constrain only finitely many coordinates.',
    'How much of a product does one basic neighborhood see?'
  ],
  [
    'Urysohn’s metrization theorem',
    'Every regular, second-countable T₁ space admits a metric inducing its topology. Countability helps assemble separating functions into a metric.',
    'When can open neighborhoods be recovered from distances?'
  ],
  [
    'Arzelà–Ascoli theorem',
    'For compact metric K, a uniformly bounded, equicontinuous family in C(K, ℝ) has compact closure in the uniform norm. Every sequence in the family has a uniformly convergent subsequence.',
    'When does control at each point give control over a whole family?'
  ]
];
