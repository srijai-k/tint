import type { MoodId } from './theme';

// What research says music of each mood can do, kept short and careful.
// These are findings on average across studies, not promises for one person.

export type MoodScience = { headline: string; body: string; source: string };

export const MOOD_SCIENCE: Record<MoodId, MoodScience> = {
  chill: {
    headline: 'Can lower stress',
    body: 'Across many studies, listening to calm music was linked to lower heart rate, blood pressure and felt stress.',
    source: 'de Witte et al., Health Psychology Review, 2020 (meta-analysis)',
  },
  happy: {
    headline: 'Can lift your mood',
    body: 'People who listened to upbeat music while trying to feel happier reported a bigger rise in happiness than those who did not try.',
    source: 'Ferguson & Sheldon, Journal of Positive Psychology, 2013',
  },
  focus: {
    headline: 'Fewer words, fewer distractions',
    body: 'Music with lyrics tends to get in the way of reading and remembering text; instrumental music interferes less.',
    source: 'Perham & Currie, Applied Cognitive Psychology, 2014',
  },
  energy: {
    headline: 'Makes effort feel easier',
    body: 'Fast, motivating music during exercise can make effort feel lighter and help people keep going for longer.',
    source: 'Karageorghis & Priest, International Review of Sport and Exercise Psychology, 2012',
  },
  mellow: {
    headline: 'Sad songs can comfort',
    body: 'Many people choose sad music when they feel low, and often say it brings comfort and helps them work through feelings.',
    source: 'Sachs, Damasio & Habibi, Frontiers in Human Neuroscience, 2015 (review)',
  },
  party: {
    headline: 'Moving together brings people closer',
    body: 'Dancing in time with others raised pain tolerance, a sign of endorphin release, and made people feel closer to each other.',
    source: 'Tarr, Launay, Cohen & Dunbar, Biology Letters, 2015',
  },
  latenight: {
    headline: 'Can help you sleep',
    body: 'For adults with sleep problems, listening to music at bedtime was linked to better sleep quality.',
    source: 'Jespersen et al., Cochrane Review, 2022',
  },
};
