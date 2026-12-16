// Original Ananse adventures and riddles for the voice agent.
// Each story has a setup, decision points with two choices, and a lesson.

export const STORIES = [
  {
    title: 'The Market of Whispers',
    setup:
      'Ananse hears that at the great market, Auntie Akoko the hen sells a golden mango that makes whoever eats it the wisest in the land. But she will only sell it to someone who can make her laugh.',
    decisions: [
      'Should Ananse tell Akoko his funniest joke, or dress up in a silly costume made of banana leaves?',
      'The crowd starts laughing at Ananse instead. Should he run away embarrassed, or laugh along with them?',
      'Akoko offers him the mango. Should Ananse eat it all himself, or share it with the children of the market?',
    ],
    lesson: 'Laughing at yourself and sharing what you have make you wiser than any golden mango.',
  },
  {
    title: 'The Drum That Would Not Stop',
    setup:
      'One morning the village drum begins beating by itself and will not stop. Nobody can sleep, the goats are dancing, and the chief asks Ananse to fix it.',
    decisions: [
      'Should Ananse try to trick the drum into falling asleep with a lullaby, or ask Osebo the leopard to help carry it away?',
      'The drum says it is beating because nobody listens to its stories. Should Ananse listen to the drum, or cover it with a cloth?',
      'The drum offers to teach Ananse a new rhythm. Should he keep it secret for himself, or teach it to the whole village?',
    ],
    lesson: 'Sometimes a problem only needs someone who will truly listen.',
  },
  {
    title: 'The Rain That Forgot the Village',
    setup:
      'The rains have not come for many weeks. The farms are dry, and the old people say the rain has simply forgotten the way to the village. Ananse decides to go and remind it.',
    decisions: [
      'Should Ananse climb the tallest tree to reach the clouds, or follow the river to find where the rain sleeps?',
      'He meets a tired cloud who is too heavy to move. Should Ananse spin a web to pull the cloud, or ask the wind to blow it home?',
      'The rain agrees to come back, but asks for a promise. Should the village promise to plant more trees, or to build a big pot to catch the water?',
    ],
    lesson: 'When we take care of nature, nature remembers the way back to us.',
  },
  {
    title: "Ananse and the Borrowed Shadow",
    setup:
      'Ananse wants to sneak into the moonlight festival without being seen, so he borrows the shadow of his friend, the tortoise, promising to return it before sunrise.',
    decisions: [
      'At the festival, Ananse is having so much fun. Should he dance one more song, or go back early to return the shadow?',
      'The tortoise cannot find his way home without his shadow. Should Ananse admit what he did, or make up a clever excuse?',
      'To make it up, should Ananse carry the tortoise home on his back, or spin him a shining web-lantern?',
    ],
    lesson: 'A promise kept is worth more than any festival.',
  },
];

export const RIDDLES = [
  { q: 'What has to be broken before you can use it?', a: 'An egg.' },
  { q: 'I have hands but I cannot clap. What am I?', a: 'A clock.' },
  { q: 'The more you take, the more you leave behind. What are they?', a: 'Footsteps.' },
  { q: 'What has a mouth but never eats, and a bed but never sleeps?', a: 'A river.' },
  { q: 'What goes up but never comes down?', a: 'Your age.' },
];