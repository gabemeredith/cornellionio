// Reaction lines. Picked at random so the game doesn't feel scripted.
export const TIER_LINES = {
  FRESHMAN: ['Everyone said that.', 'The classic.', 'Safe. Very safe.', 'Orientation week vibes.'],
  BEARLY: ['That... counts. Bearly.', "We'll allow it.", 'Cheeky.'],
  SCHOOLER: ['Solid pull.', 'A real Cornellian.', 'Respectable.'],
  GRIZZLY: ['Ooh, deep cut.', "Now we're climbing.", 'The bear approves.'],
  TOUCHDOWN: ['Who told you that?', 'Big Red energy.', 'The chimesmaster nods.'],
  CORNELLIAN: ['WHO ARE YOU?', "Even Ezra didn't know that.", 'Ring the bells!'],
};

export const MISS_LINES = [
  'Not on the list',
  'Nope. Try again',
  'Ithaca says no',
  "Doesn't ring a bell",
  'The bear slipped',
  'Swing and a miss',
];

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
