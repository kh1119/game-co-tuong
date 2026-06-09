// pieces.js - Hyper-Realistic 3D Polished Ivory & Ebony Wood Chess Pieces
// Generates beautifully textured circular pieces with carved calligraphy characters.

const PieceText = {
  red: {
    'g': { char: '帥', label: 'Tướng' }, // General / Shuài
    'a': { char: '仕', label: 'Sĩ' },    // Advisor / Shì
    'e': { char: '相', label: 'Tượng' }, // Elephant / Xiàng
    'h': { char: '傌', label: 'Mã' },    // Horse / Mà
    'r': { char: '俥', label: 'Xe' },    // Chariot / Jū
    'c': { char: '炮', label: 'Pháo' },  // Cannon / Pào
    'p': { char: '兵', label: 'Tốt' }    // Soldier / Bīng
  },
  black: {
    'g': { char: '將', label: 'Tướng' }, // General / Jiàng
    'a': { char: '士', label: 'Sĩ' },    // Advisor / Shì
    'e': { char: '象', label: 'Tượng' }, // Elephant / Xiàng
    'h': { char: '馬', label: 'Mã' },    // Horse / Mǎ
    'r': { char: '車', label: 'Xe' },    // Chariot / Chē
    'c': { char: '砲', label: 'Pháo' },  // Cannon / Pào
    'p': { char: '卒', label: 'Tốt' }    // Soldier / Zú
  }
};

/**
 * Generates an SVG string for a Xiangqi piece.
 * @param {string} type - Piece type ('g', 'a', 'e', 'h', 'r', 'c', 'p')
 * @param {string} color - Piece color ('red' or 'black')
 * @param {boolean} selected - Whether the piece is selected
 * @param {boolean} lastMove - Whether the piece was part of the last move
 * @returns {string} SVG HTML string
 */
function getPieceSVG(type, color, selected = false, lastMove = false) {
  const pieceInfo = PieceText[color]?.[type] || { char: '?', label: '' };
  const isRed = color === 'red';
  
  // Gradients for Polished Materials
  // Red side: Ivory / High-grade cream resin
  // Black side: Polished Ebony Wood (charcoal brown-black grain)
  const bgGradient = isRed 
    ? `
      <radialGradient id="grad-red-bg" cx="30%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="35%" stop-color="#fff9ed" />
        <stop offset="75%" stop-color="#f7e6cb" />
        <stop offset="95%" stop-color="#e3cbab" />
        <stop offset="100%" stop-color="#cca27c" />
      </radialGradient>
      <linearGradient id="grad-red-rim" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ffe699" />
        <stop offset="50%" stop-color="#d4af37" />
        <stop offset="100%" stop-color="#8a6316" />
      </linearGradient>
    `
    : `
      <radialGradient id="grad-black-bg" cx="30%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#2d251d" />
        <stop offset="30%" stop-color="#1e1814" />
        <stop offset="75%" stop-color="#110d0a" />
        <stop offset="95%" stop-color="#050302" />
        <stop offset="100%" stop-color="#000000" />
      </radialGradient>
      <linearGradient id="grad-black-rim" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ffe699" />
        <stop offset="50%" stop-color="#b88f4e" />
        <stop offset="100%" stop-color="#664919" />
      </linearGradient>
    `;

  // Engraved character text colors
  // Red: Deep vermilion/crimson lacquer inlay
  // Black: Warm golden/brass lacquer inlay
  const charColor = isRed ? '#b81414' : '#e6be75';
  const labelColor = isRed ? '#8a101b' : '#cfa15c';
  
  let ringEffects = '';
  if (selected) {
    ringEffects = `<circle cx="50" cy="50" r="48" fill="none" stroke="#ffd700" stroke-width="4" stroke-dasharray="6,4" filter="url(#glow-gold)" />`;
  } else if (lastMove) {
    ringEffects = `<circle cx="50" cy="50" r="47.5" fill="none" stroke="#3da8f5" stroke-width="2.5" stroke-dasharray="4,4" opacity="0.85" />`;
  }

  const svg = `
    <svg viewBox="0 0 100 100" width="100%" height="100%" class="xiangqi-piece-svg" style="user-select: none;">
      <defs>
        ${bgGradient}
        <filter id="piece-shadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="5" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.65" />
        </filter>
        <filter id="char-carved" x="-10%" y="-10%" width="120%" height="120%">
          <feOffset dx="-0.5" dy="-1" />
          <feGaussianBlur stdDeviation="0.8" result="offset-blur" />
          <feComposite operator="out" in="SourceGraphic" in2="offset-blur" result="inverse" />
          <feFlood flood-color="black" flood-opacity="0.75" result="color" />
          <feComposite operator="in" in="color" in2="inverse" result="shadow" />
          <feComposite operator="over" in="shadow" in2="SourceGraphic" />
        </filter>
        <filter id="glow-gold" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      <!-- Main piece body (Circular polished token) -->
      <circle cx="50" cy="50" r="44" fill="url(#grad-${color}-bg)" filter="url(#piece-shadow)" stroke="url(#grad-${color}-rim)" stroke-width="2.5" />
      
      <!-- Inner decorative groove line -->
      <circle cx="50" cy="50" r="39.5" fill="none" stroke="${isRed ? '#ebd4b0' : '#332619'}" stroke-width="0.8" opacity="0.6" />
      <circle cx="50" cy="50" r="37.5" fill="none" stroke="url(#grad-${color}-rim)" stroke-width="1.2" opacity="0.8" />
      
      <!-- Carved calligraphy character (Ma Shan Zheng font) -->
      <text x="50" y="47.5" 
            font-family="'Ma Shan Zheng', 'STKaiti', 'KaiTi', serif" 
            font-size="54" 
            font-weight="bold" 
            fill="${charColor}" 
            text-anchor="middle" 
            dominant-baseline="central"
            filter="url(#char-carved)">
        ${pieceInfo.char}
      </text>

      <!-- Small Latin/Vietnamese subtitle for accessibility -->
      <text x="50" y="80" 
            font-family="'Outfit', 'Inter', sans-serif" 
            font-size="10" 
            font-weight="800" 
            fill="${labelColor}" 
            text-anchor="middle"
            letter-spacing="0.8px"
            opacity="0.85"
            style="text-shadow: 0 0.5px 1px rgba(0,0,0,0.5);">
        ${pieceInfo.label.toUpperCase()}
      </text>

      <!-- Specs crescent reflection overlay (adds glossy round dome 3D effect) -->
      <path d="M 13,31 A 37,37 0 0,1 87,31 A 41,41 0 0,0 13,31 Z" fill="#ffffff" opacity="0.14" pointer-events="none" />
      
      <!-- Highlight spot -->
      <circle cx="32" cy="22" r="3.2" fill="#ffffff" opacity="0.25" pointer-events="none" />

      <!-- Extra ring effects (Selection / Last move indicators) -->
      ${ringEffects}
    </svg>
  `;
  return svg;
}

// Export if in Node context, otherwise bind to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getPieceSVG, PieceText };
} else {
  window.getPieceSVG = getPieceSVG;
  window.PieceText = PieceText;
}
