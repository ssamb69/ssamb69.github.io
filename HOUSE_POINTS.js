/**
 * ============================================================================
 *  EDIT HOUSE POINTS HERE
 *  File: ./HOUSE_POINTS.js
 * ============================================================================
 *  Change the `points` values below and refresh (or push to Netlify).
 *  Clicking any hourglass shakes the site and switches to that house's theme!
 * ============================================================================
 */
window.HOUSE_POINTS = {
  // Maximum capacity of each hourglass (used to calculate fill level).
  // If any house exceeds this number, the scale automatically expands.
  maxPoints: 500,

  houses: [
    {
      id: 'slytherin',
      name: 'Slytherin',
      points: 400,
      color: '#2eff8b',
      glow: 'rgba(46, 255, 139, 0.48)',
      accent: '#c8ffe0',
      metalLight: '#d2e8e0',
      metalMid: '#79998e',
      metalDark: '#2e423c',
    },
    {
      id: 'ravenclaw',
      name: 'Ravenclaw',
      points: 256,
      color: '#4da6ff',
      glow: 'rgba(77, 166, 255, 0.48)',
      accent: '#d1ecff',
      metalLight: '#f0c27b',
      metalMid: '#b57c3c',
      metalDark: '#593818',
    },
    {
      id: 'hufflepuff',
      name: 'Hufflepuff',
      points: 120,
      color: '#ffd026',
      glow: 'rgba(255, 208, 38, 0.48)',
      accent: '#fff5bf',
      metalLight: '#d8cfc0',
      metalMid: '#807666',
      metalDark: '#363028',
    },
    {
      id: 'gryffindor',
      name: 'Gryffindor',
      points: 300,
      color: '#ff385c',
      glow: 'rgba(255, 56, 92, 0.5)',
      accent: '#ffc4cf',
      metalLight: '#ffe07a',
      metalMid: '#c9932c',
      metalDark: '#63410e',
    },
  ],
};
