// English language pack for the analyzer.
// To add another language (e.g. Hindi), create a file with the same shape.

export default {
  code: 'en',

  // Pure hesitation sounds. Whisper often removes these, so counts are a minimum.
  fillers: ['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'ah', 'hmm', 'mm'],

  // Words and phrases that are fine in moderation but become crutches when overused.
  crutches: [
    'basically', 'actually', 'literally', 'honestly', 'obviously', 'totally',
    'you know', 'i mean', 'kind of', 'sort of', 'you see', 'so yeah', 'and stuff', 'or something',
  ],

  // Hedges weaken the message when used too often.
  hedges: ['i think', 'i guess', 'maybe', 'probably', 'i feel like', 'perhaps', 'i suppose', 'not sure'],

  // Signposts that show structure.
  transitions: [
    'first', 'firstly', 'second', 'secondly', 'third', 'next', 'then', 'finally', 'lastly',
    'however', 'but', 'although', 'on the other hand', 'in contrast', 'whereas',
    'because', 'so that', 'therefore', 'as a result', 'that is why', "that's why",
    'also', 'moreover', 'in addition', 'another',
  ],
  examples: ['for example', 'for instance', 'such as', 'let me give you an example', 'imagine', 'when i was', 'once i', 'one time'],
  conclusions: ['in conclusion', 'to sum up', 'to conclude', 'overall', 'in short', 'all in all', 'at the end of the day', 'that is why', "that's why", 'so finally', 'to summarize', 'in the end'],

  stopwords: new Set(`a an the and or but if then so of to in on at by for with from as is are was were be been being am
    i me my mine we our us you your yours he him his she her it its they them their this that these those there here
    do does did done have has had having can could will would shall should may might must not no yes
    just also too than what which who whom when where why how all any some more most other such only own same
    about into over after before again further once up down out off under between through during each few both
    um umm uh uhh er erm ah hmm mm like know mean yeah okay ok oh well get got go going gonna want`.split(/\s+/)),

  // Simple, common words people overuse, with stronger alternatives.
  synonyms: {
    good: ['valuable', 'useful', 'excellent', 'positive'],
    bad: ['harmful', 'poor', 'damaging', 'weak'],
    nice: ['pleasant', 'enjoyable', 'thoughtful', 'kind'],
    big: ['major', 'significant', 'huge', 'serious'],
    important: ['essential', 'crucial', 'key', 'vital'],
    people: ['individuals', 'citizens', 'users', 'everyone'],
    thing: ['idea', 'factor', 'point', 'aspect'],
    things: ['ideas', 'factors', 'points', 'aspects'],
    lot: ['many', 'plenty', 'a great deal', 'numerous'],
    stuff: ['material', 'items', 'details', 'content'],
    very: ['extremely', 'deeply', 'highly', '(or drop it)'],
    really: ['truly', 'genuinely', '(or drop it)'],
    happy: ['content', 'joyful', 'satisfied', 'grateful'],
    help: ['support', 'assist', 'enable', 'benefit'],
    think: ['believe', 'argue', 'am convinced', 'suspect'],
    make: ['create', 'build', 'produce', 'shape'],
    great: ['remarkable', 'outstanding', 'impressive'],
  },
};
