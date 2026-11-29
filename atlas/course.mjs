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

// Each directory link opens the full lab with its named experiment selected.
const experiments = {
  'atlas/compactness.html': [
    ['sine', 'Topologist’s sine curve', 'Zoom in on the oscillating curve and its vertical limit segment.'],
    ['cover', 'Open cover game', 'Adjust a family of intervals and check whether a finite selection covers the space.'],
    ['infinity', 'Stereographic compactification', 'Move a point farther out in the plane and watch its image approach the north pole.']
  ],
  'atlas/separation.html': [
    ['origins', 'Line with two origins', 'Follow a sequence of ordinary points as it approaches two different origins.'],
    ['height', 'Urysohn heightmap', 'Paint two disjoint closed sets and see a continuous function rise from zero on one to one on the other.']
  ],
  'atlas/covering.html': [
    ['helix', 'Helix path lifter', 'Wind around the circle and follow the lifted point up or down the helix.'],
    ['tree', 'Cayley tree path lifter', 'Trace a word in two loops and see which edges its lift follows in the tree.']
  ]
};

export function visualizationsFor(topic) {
  if (experiments[topic.path]) {
    return experiments[topic.path].map(([view, title, summary]) => ({
      href: topic.path + '?view=' + view, title, summary
    }));
  }
  const entries = [{ href: topic.path, title: topic.lab, summary: topic.summary }];
  if (topic.path === 'atlas/classification.html') {
    entries.push({ href: 'twisted-toroids/homeomorph.html', title: 'Homeomorphism Generator', summary: 'Morph a coffee mug into a donut, and watch a ball fail to become one.' });
  }
  if (topic.path === 'twisted-toroids/index.html') {
    entries.push(
      { href: 'pierced-trefoil-cube.html', title: 'Pierced Trefoil Cube', summary: 'Follow a trefoil through the six face centers of a cube. Change the torus radius or look down the cube’s diagonal to see the symmetry.' },
      { href: 'pierced-trefoil-cube.html?view=stickers', title: 'Antipodal Sticker Pairs', summary: 'Choose any of the 54 stickers on a 3×3 cube. Trace a trefoil through that sticker, its opposite, and four others.' },
      { href: 'scramble-threads.html', title: 'Scramble Threads', summary: 'Replay a WORM³ scramble and look inside the cube. Follow the 27 original sticker pairs or isolate a deformed trefoil.' },
      { href: topic.path + '?go=braid', title: 'Braid Studio', summary: 'Draw a braid, close its strands into a knot or link, and inspect the resulting Seifert surface.' },
      { href: 'twisted-toroids/sailor.html', title: 'Sailor’s Knot Book', summary: 'Follow five boating knots through their tying diagrams, or rewind each one to its torus winding.' }
    );
  }
  return entries;
}
