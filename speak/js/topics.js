// Topic library: 12 categories x 10 topics.
// Levels: beginner (4), intermediate (3), advanced (3) per category.
// `keywords` are used by the analyzer as a rough "did you stay on topic" signal.

export const LEVELS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

const B = 'beginner', I = 'intermediate', A = 'advanced';

export const CATEGORIES = [
  {
    id: 'life', label: 'Life', icon: '🌱',
    keywords: ['life', 'live', 'happy', 'change', 'time', 'learn', 'people', 'choice', 'goal', 'future', 'past', 'experience'],
    topics: [
      [B, 'Describe your perfect weekend.'],
      [B, 'What is one habit that made your life better?'],
      [B, 'Talk about a person who inspires you.'],
      [B, 'What does a good morning look like for you?'],
      [I, 'What is the most important lesson you learned the hard way?'],
      [I, 'Is it better to plan your life or go with the flow?'],
      [I, 'How do you deal with failure?'],
      [A, 'Does comfort make people weaker? Defend your view.'],
      [A, 'If you could redo the last five years, what would you change and why?'],
      [A, 'Is happiness a choice or a result of circumstances?'],
    ],
  },
  {
    id: 'spirituality', label: 'Spirituality', icon: '🕉️',
    keywords: ['spiritual', 'peace', 'mind', 'soul', 'faith', 'meditation', 'belief', 'inner', 'purpose', 'god', 'calm', 'meaning'],
    topics: [
      [B, 'What gives you peace of mind?'],
      [B, 'Describe a place where you feel calm.'],
      [B, 'What does gratitude mean to you?'],
      [B, 'Talk about a festival or ritual you love.'],
      [I, 'Can someone be spiritual without being religious?'],
      [I, 'How has meditation or prayer affected people you know?'],
      [I, 'What is the purpose of suffering?'],
      [A, 'Is detachment a strength or a way of avoiding life?'],
      [A, 'Does karma exist, or is it a story we tell ourselves?'],
      [A, 'Can science and spirituality answer the same questions?'],
    ],
  },
  {
    id: 'sports', label: 'Sports', icon: '🏏',
    keywords: ['sport', 'game', 'play', 'team', 'player', 'win', 'match', 'fitness', 'coach', 'training', 'cricket', 'football'],
    topics: [
      [B, 'What is your favourite sport and why?'],
      [B, 'Describe a match you will never forget.'],
      [B, 'Who is your favourite athlete?'],
      [B, 'What sport did you play as a child?'],
      [I, 'Should sports be compulsory in schools?'],
      [I, 'What can business leaders learn from sports captains?'],
      [I, 'Is cricket getting too commercial?'],
      [A, 'Are athletes overpaid compared to teachers and doctors?'],
      [A, 'Should performance-enhancing technology be allowed in sport?'],
      [A, 'Does hosting a big tournament really benefit a country?'],
    ],
  },
  {
    id: 'technology', label: 'Technology', icon: '💻',
    keywords: ['technology', 'tech', 'phone', 'internet', 'ai', 'computer', 'app', 'data', 'digital', 'future', 'online', 'machine'],
    topics: [
      [B, 'Which app do you use the most and why?'],
      [B, 'How did your life change when you got your first phone?'],
      [B, 'Describe a gadget you cannot live without.'],
      [B, 'What is your favourite thing about the internet?'],
      [I, 'Will AI take more jobs than it creates?'],
      [I, 'Should children under 12 have smartphones?'],
      [I, 'Is social media making us more lonely?'],
      [A, 'Who should be responsible when an AI system makes a harmful decision?'],
      [A, 'Is privacy dead in the digital age?'],
      [A, 'Should governments regulate big tech companies more strictly?'],
    ],
  },
  {
    id: 'career', label: 'Career', icon: '💼',
    keywords: ['job', 'work', 'career', 'skill', 'company', 'office', 'manager', 'salary', 'growth', 'team', 'interview', 'business'],
    topics: [
      [B, 'Describe your dream job.'],
      [B, 'Introduce yourself as you would in an interview.'],
      [B, 'What is a skill you want to learn this year?'],
      [B, 'Describe a typical day at your work or college.'],
      [I, 'Passion or salary: which matters more when choosing a job?'],
      [I, 'Is work from home better than working in an office?'],
      [I, 'How do you handle a difficult manager?'],
      [A, 'Is a college degree still worth it?'],
      [A, 'Should companies move to a four-day work week?'],
      [A, 'Pitch an idea to your CEO that would save the company money.'],
    ],
  },
  {
    id: 'relationships', label: 'Relationships', icon: '🤝',
    keywords: ['friend', 'family', 'relationship', 'love', 'trust', 'people', 'parent', 'partner', 'together', 'communication', 'support', 'respect'],
    topics: [
      [B, 'Describe your best friend.'],
      [B, 'What makes a good neighbour?'],
      [B, 'Talk about a family tradition you enjoy.'],
      [B, 'How do you make new friends?'],
      [I, 'Can men and women be just friends?'],
      [I, 'Is it okay to lie to protect someone’s feelings?'],
      [I, 'Arranged marriage or love marriage: which works better?'],
      [A, 'Does technology bring families closer or push them apart?'],
      [A, 'Should you cut off toxic family members?'],
      [A, 'What do people misunderstand about trust?'],
    ],
  },
  {
    id: 'health', label: 'Health', icon: '🏃',
    keywords: ['health', 'healthy', 'food', 'exercise', 'sleep', 'body', 'mind', 'stress', 'diet', 'fitness', 'mental', 'doctor'],
    topics: [
      [B, 'What do you eat on a typical day?'],
      [B, 'How do you relax after a stressful day?'],
      [B, 'What is your favourite way to exercise?'],
      [B, 'How many hours do you sleep, and is it enough?'],
      [I, 'Is mental health taken seriously enough in India?'],
      [I, 'Should junk food be taxed like cigarettes?'],
      [I, 'Gym or yoga: which is better for long-term health?'],
      [A, 'Should healthcare be completely free for everyone?'],
      [A, 'Is the wellness industry helping people or exploiting them?'],
      [A, 'Who is responsible for rising obesity: individuals or companies?'],
    ],
  },
  {
    id: 'travel', label: 'Travel', icon: '✈️',
    keywords: ['travel', 'trip', 'place', 'country', 'city', 'culture', 'visit', 'journey', 'food', 'people', 'tourist', 'explore'],
    topics: [
      [B, 'Describe the best trip you have ever taken.'],
      [B, 'Which city would you love to visit and why?'],
      [B, 'Beach or mountains: which do you prefer?'],
      [B, 'Describe your hometown to a foreigner.'],
      [I, 'Is solo travel better than travelling with friends?'],
      [I, 'What does travelling teach you that books cannot?'],
      [I, 'Should tourists follow local customs strictly?'],
      [A, 'Is tourism destroying the places people love?'],
      [A, 'Should flying be limited to fight climate change?'],
      [A, 'Can you truly understand a culture as a tourist?'],
    ],
  },
  {
    id: 'education', label: 'Education', icon: '📚',
    keywords: ['school', 'college', 'student', 'teacher', 'learn', 'education', 'exam', 'study', 'knowledge', 'class', 'skill', 'degree'],
    topics: [
      [B, 'Who was your favourite teacher and why?'],
      [B, 'What was your favourite subject in school?'],
      [B, 'Describe how you study for an exam.'],
      [B, 'What is the best book you have read?'],
      [I, 'Should exams be replaced with projects?'],
      [I, 'Is online learning as good as classroom learning?'],
      [I, 'Should coding be taught from primary school?'],
      [A, 'Does the education system kill creativity?'],
      [A, 'Should students choose their own curriculum?'],
      [A, 'Is rote learning ever useful?'],
    ],
  },
  {
    id: 'money', label: 'Money', icon: '💰',
    keywords: ['money', 'save', 'spend', 'rich', 'poor', 'invest', 'salary', 'budget', 'wealth', 'buy', 'financial', 'cost'],
    topics: [
      [B, 'How do you save money?'],
      [B, 'What is the best thing you ever bought?'],
      [B, 'If someone gave you one lakh rupees, what would you do?'],
      [B, 'How did your parents teach you about money?'],
      [I, 'Can money buy happiness?'],
      [I, 'Should financial literacy be taught in schools?'],
      [I, 'Is it smart to buy a house or rent one?'],
      [A, 'Is the gap between rich and poor a problem to fix or a natural outcome?'],
      [A, 'Should India adopt a universal basic income?'],
      [A, 'Are cryptocurrencies the future of money or a bubble?'],
    ],
  },
  {
    id: 'society', label: 'Society', icon: '🏙️',
    keywords: ['society', 'people', 'country', 'government', 'law', 'culture', 'community', 'change', 'rights', 'social', 'public', 'citizen'],
    topics: [
      [B, 'What do you like most about your city?'],
      [B, 'Describe a problem in your neighbourhood.'],
      [B, 'How has your city changed in the last ten years?'],
      [B, 'What makes someone a good citizen?'],
      [I, 'Should voting be compulsory?'],
      [I, 'Is it the government’s job to keep cities clean, or ours?'],
      [I, 'Are young people today more aware than earlier generations?'],
      [A, 'Should freedom of speech have limits?'],
      [A, 'Is cancel culture a form of justice or mob rule?'],
      [A, 'Will cities or villages be better places to live in 2050?'],
    ],
  },
  {
    id: 'creativity', label: 'Creativity', icon: '🎨',
    keywords: ['creative', 'art', 'music', 'idea', 'imagine', 'create', 'design', 'film', 'story', 'write', 'paint', 'artist'],
    topics: [
      [B, 'What kind of music do you enjoy?'],
      [B, 'Describe a movie you would recommend to everyone.'],
      [B, 'What is a hobby you would like to start?'],
      [B, 'If you could have any superpower, what would it be?'],
      [I, 'Can creativity be learned, or are people born with it?'],
      [I, 'Is AI-generated art real art?'],
      [I, 'Why do people love stories so much?'],
      [A, 'Should artists separate their personal views from their work?'],
      [A, 'Does copying others help or hurt creativity?'],
      [A, 'Invent a product that solves an everyday problem and sell it to us.'],
    ],
  },
].map((c) => ({
  ...c,
  topics: c.topics.map(([level, text], i) => ({ id: `${c.id}-${i}`, level, text, category: c.id })),
}));

export function findCategory(id) {
  return CATEGORIES.find((c) => c.id === id);
}

// Pick a topic matching the filters, avoiding recently used topic ids where possible.
export function pickTopic({ category = 'random', level = 'any' }, recentIds = []) {
  const cats = category === 'random' ? CATEGORIES : CATEGORIES.filter((c) => c.id === category);
  let pool = cats.flatMap((c) => c.topics).filter((t) => level === 'any' || t.level === level);
  const fresh = pool.filter((t) => !recentIds.includes(t.id));
  if (fresh.length) pool = fresh;
  return pool[Math.floor(Math.random() * pool.length)];
}
