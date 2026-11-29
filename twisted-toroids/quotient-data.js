export const presets = [
  ['Torus', 'abAB'],
  ['Cylinder', 'a.A.'],
  ['Möbius band', 'a.a.'],
  ['Disk', '....'],
  ['Sphere', 'aAbB'],
  ['Klein bottle', 'abaB'],
  ['Projective plane', 'abab'],
  ['Hexagonal torus', 'abcABC'],
  ['Double torus', 'abABcdCD'],
  ['Dyck’s surface', 'aabbcc']
];
const build = (title, initial, target, brief, hint) => ({
  mode: 'build',
  title,
  initial,
  target,
  brief,
  hint
});
const route = (title, initial, brief, hint, goal) => ({
  mode: 'route',
  title,
  initial,
  brief,
  hint,
  ...goal
});
export const acts = ['One-seam worlds', 'Closed squares', 'Chirality & holonomy', 'Hexagons & surgery'];
export const levels = [
  build(
    'Roll a cylinder',
    '....',
    'Cylinder',
    'Join opposite sides. Leave two boundary loops.',
    'Give opposite edges the same letter and opposing boundary signs.'
  ),
  build(
    'Turn the strip over',
    'a.A.',
    'Möbius band',
    'Make one boundary and one crosscap from the cylinder.',
    'Reverse one arrow on the paired edges.'
  ),
  build(
    'Open the sheet',
    'a.a.',
    'Disk',
    'Take the band back to a completely free disk.',
    'Set both labeled edges to free.'
  ),
  build(
    'Close the sphere',
    'aA..',
    'Sphere',
    'Zip the remaining two edges to close the sphere.',
    'Use the same new letter on the free pair, with opposing signs.'
  ),
  build(
    'Close the torus',
    'a.A.',
    'Torus',
    'Keep both local orientations and close every boundary.',
    'Pair the free opposite edges with opposing signs.'
  ),
  build(
    'Make a Klein bottle',
    'abAB',
    'Klein bottle',
    'Keep the surface closed and change one seam to flip handedness.',
    'Reverse one arrow of the first pair.'
  ),
  build(
    'Identify antipodes',
    'abAB',
    'Projective plane',
    'Make a closed square with one crosscap.',
    'On each opposite pair make the two cyclic signs agree.'
  ),
  build(
    'A sphere in a square',
    '....',
    'Sphere',
    'Use both pairs to make a closed orientable surface with χ = 2.',
    'Pair adjacent edges in two groups. Use opposite signs within each group.'
  ),
  route(
    'Deliver a left-handed key',
    'a.a.',
    'Carry the key across a seam and return to the lock left-handed.',
    'Cross either paired edge once, then steer to the lock.',
    { lock: -1, min: 1 }
  ),
  route(
    'Can a torus flip the key?',
    'abAB',
    'Sample both seams, return to the dock, then decide whether any closed route can flip the key.',
    'Sample both letters. Opposing boundary arrows preserve handedness at every crossing.',
    { lock: 1, labels: ['a', 'b'], proof: true }
  ),
  route(
    'Two flips, one return',
    'abaB',
    'Cross the reversing seam twice and return to the lock right-handed.',
    'Cross either a-edge twice. The second reflection restores the original hand.',
    { lock: 1, flips: 2 }
  ),
  route(
    'Klein checkpoint circuit',
    'abaB',
    'Visit the b, a and a seam checkpoints in order. Return to the starting lock with the original hand.',
    'Aim at an edge carrying each requested label, then steer back to the center.',
    { lock: 1, checkpoints: ['b', 'a', 'a'] }
  ),
  build(
    'Tile a hexagonal torus',
    'abcAB.',
    'Torus',
    'Finish the three opposite seam pairs of the hexagonal torus.',
    'Match the free edge to the remaining c, with the opposite sign.'
  ),
  build(
    'A second handle',
    'abABcdC.',
    'Double torus',
    'Close the octagon to make an orientable surface with two handles.',
    'Complete the final d-pair with opposing arrows.'
  ),
  {
    mode: 'surgery',
    title: 'Re-cut the Klein bottle',
    initial: 'abaB',
    targetWord: 'aabb',
    brief:
      'Change the alternating word into two adjacent equal-sign pairs using one diagonal cut and a seam merge.',
    hint: 'Split corners 1 and 3, then merge the a seam. Names and starting corner may change.'
  },
  {
    mode: 'identify',
    title: 'Name the hidden surface',
    initial: 'aabbcc',
    choices: ['Double torus', 'Projective plane', 'Dyck’s surface', 'Klein bottle'],
    brief: 'Read the six arrows and vertex classes. Identify the closed surface.',
    hint: 'All six corners join. With three edges and one face, χ = −1. Find the number of crosscaps.'
  }
];
