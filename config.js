/* Everything you might want to swap or tune lives here.
   World units: the scene is 478 units tall; the road you run on is at y = 381. */
window.LOVE_RUN_CONFIG = {
  assets: {
    // Character: one image, or several running frames: ['assets/run1.png', 'assets/run2.png']
    character: ['assets/penguin.png'],
    background: 'assets/background.jpg',   // must tile left-to-right
    ground: 'assets/ground.png',           // must tile left-to-right
    // Optional audio files (e.g. 'assets/jump.mp3'). null = built-in synth sound.
    sounds: { jump: null, pop: null, hit: null, point: null, music: null }
  },
  world: { height: 478, groundY: 381, minWidth: 540,
           background: { width: 821, height: 358, y: 0, parallax: 0.3 },
           ground: { width: 440, height: 125, y: 353 },
           skyColor: '#457fa1', belowColor: '#42763c' },
  player: {
    x: 46, height: 102,            // drawn height of the character image
    feet: true,                    // little animated feet (set false if your art has legs)
    footColor: '#f5a430',
    // Hit circles as fractions of the image: [centerX, centerY, radius]
    hitbox: [[.46,.23,.21], [.20,.29,.12], [.76,.33,.13], [.50,.55,.24], [.48,.78,.21]]
  },
  physics: { gravity: 1850, jumpVelocity: 880, fastFall: 3200 },
  speed: { start: 340, max: 700, perPoint: 0.6 },
  obstacles: {
    width: 136, height: 62,
    lowGap: 6,                     // space between road and a low card
    highGap: 150,                  // space under a high card (run under it)
    highFromScore: 200, highChance: 0.2,
    messages: [
      { style: 'bubble', lines: ['Will you be my', 'GF? ❤️'] },
      { style: 'notice', lines: ['Can we talk', 'everyday? 🥺'] },
      { style: 'note',   lines: ['Let’s hangout', 'babe? 💕'] }
    ]
  }
};
