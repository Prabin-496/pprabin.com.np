/**
 * Multiple-choice / cloze question builder — the active-recall layer over the
 * existing SM-2 scheduler.
 *
 * The scheduler still decides *when* a card comes back. This module decides
 * *how* it is asked: meaning, production, reading, or cloze, with distractors
 * biased toward known confusable vocabulary when available.
 */

import { queryQueue } from './repo.js';
import { confusableFor, isConfusablePair } from './confusable.js';

const OPTION_COUNT = 4;

/** True when the card is a single kana/character rather than a word. */
function isKanaCard(card) {
  return Boolean(card.romaji) && card.expression === card.reading;
}

/** Reading is only worth asking about when it differs from the written form. */
function hasDistinctReading(card) {
  return Boolean(card.reading) && card.reading !== card.expression;
}

function canCloze(card) {
  const sentence = String(card.exampleSentence || '');
  const expression = String(card.expression || '');
  return Boolean(expression) && sentence.includes(expression);
}

function clozeSentence(card) {
  const expression = String(card.expression || '');
  return String(card.exampleSentence || '').replace(expression, '＿＿');
}

function questionTypesFor(card) {
  if (isKanaCard(card)) return ['kana_to_romaji', 'romaji_to_kana'];

  const types = ['meaning', 'production'];
  if (hasDistinctReading(card)) types.push('reading');
  if (canCloze(card)) types.push('cloze');
  return types;
}

const SPECS = {
  meaning: {
    instruction: 'この言葉の意味は？',
    prompt: (c) => ({ main: c.expression, sub: c.reading || '' }),
    option: (c) => c.meaning,
    mistakeType: 'meaning',
  },
  production: {
    instruction: '次の意味を表す言葉は？',
    prompt: (c) => ({ main: c.meaning, sub: '' }),
    option: (c) => c.expression,
    optionSub: (c) => c.reading || '',
    mistakeType: 'production',
  },
  reading: {
    instruction: 'この漢字の読み方は？',
    prompt: (c) => ({ main: c.expression, sub: '' }),
    option: (c) => c.reading,
    mistakeType: 'reading',
  },
  cloze: {
    instruction: '空欄に入る言葉は？',
    prompt: (c) => ({ main: clozeSentence(c), sub: c.exampleMeaning || '' }),
    option: (c) => c.expression,
    optionSub: (c) => c.reading || '',
    mistakeType: 'context',
  },
  kana_to_romaji: {
    instruction: 'この文字の読みは？',
    prompt: (c) => ({ main: c.expression, sub: '' }),
    option: (c) => c.romaji,
    mistakeType: 'reading',
  },
  romaji_to_kana: {
    instruction: 'この音の文字は？',
    prompt: (c) => ({ main: c.romaji, sub: '' }),
    option: (c) => c.expression,
    mistakeType: 'production',
  },
};

/**
 * Prefer question types the learner recently failed, and avoid asking the
 * exact same type twice in a row when alternatives exist.
 */
function chooseType(card, rng) {
  const types = questionTypesFor(card);
  if (!types.length) return 'meaning';

  const weak = card.lastMistakeType;
  const matchWeak = types.find((t) => SPECS[t]?.mistakeType === weak);
  if (matchWeak && card.reps >= 1 && rng() < 0.55) return matchWeak;

  // Early life: recognition before production.
  if (card.reps < 2) {
    if (types.includes('meaning')) return 'meaning';
    return types[0];
  }

  // After a few reps, prefer production / cloze more often.
  if (card.reps >= 4) {
    const hard = types.filter((t) => t === 'production' || t === 'cloze' || t === 'reading');
    if (hard.length && rng() < 0.65) return hard[Math.floor(rng() * hard.length)];
  }

  const last = card.lastQuestionType;
  const pool = types.length > 1 ? types.filter((t) => t !== last) : types;
  return pool[Math.floor(rng() * pool.length)];
}

export async function buildQuiz(card, deckId, { rng = Math.random } = {}) {
  const type = chooseType(card, rng);
  const spec = SPECS[type];

  const pool = await samplePool(deckId, card.cardId);
  const correct = spec.option(card);
  const preferred = confusableFor(card.expression);

  // Prefer confusable siblings as distractors when they exist in the pool.
  const ranked = [
    ...pool.filter((c) => preferred.includes(c.expression)),
    ...pool.filter((c) => !preferred.includes(c.expression)),
  ];

  const seen = new Set([normalise(correct)]);
  const distractors = [];
  for (const other of ranked) {
    if (distractors.length >= OPTION_COUNT - 1) break;
    const text = spec.option(other);
    if (!text) continue;
    const key = normalise(text);
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(other);
  }

  // If the pool lacked confusable siblings, still surface the known lookalikes
  // as plain-text distractors so discrimination practice can happen.
  if (distractors.length < OPTION_COUNT - 1 && (type === 'production' || type === 'cloze')) {
    for (const word of preferred) {
      if (distractors.length >= OPTION_COUNT - 1) break;
      const key = normalise(word);
      if (seen.has(key)) continue;
      seen.add(key);
      distractors.push({
        cardId: `confusable:${word}`,
        expression: word,
        reading: '',
        meaning: '',
      });
    }
  }

  const entries = shuffle(
    [
      { card, text: correct, correct: true },
      ...distractors.map((d) => ({ card: d, text: spec.option(d), correct: false })),
    ],
    rng
  );

  return {
    type,
    mistakeType: spec.mistakeType,
    instruction: spec.instruction,
    prompt: spec.prompt(card),
    options: entries.map((e) => ({
      text: e.text,
      sub: spec.optionSub ? spec.optionSub(e.card) : '',
      confusable: !e.correct && isConfusablePair(card.expression, e.card.expression || e.text),
    })),
    answerIndex: entries.findIndex((e) => e.correct),
    reveal: {
      expression: card.expression,
      reading: card.reading || '',
      romaji: card.romaji || '',
      meaning: card.meaning,
      mnemonic: card.mnemonic || '',
      exampleSentence: card.exampleSentence || '',
      exampleMeaning: card.exampleMeaning || '',
      confusable: preferred,
    },
  };
}

/**
 * Pull a modest set of sibling cards for distractors. Queue queries are used
 * rather than a full deck scan so this stays cheap on a 2,000-card deck.
 */
async function samplePool(deckId, excludeCardId) {
  const queues = ['review', 'new', 'learn', 'relearn'];
  const collected = [];

  for (const queue of queues) {
    if (collected.length >= 40) break;
    const cards = await queryQueue(deckId, queue, { limit: 40 });
    collected.push(...cards);
  }

  const seen = new Set();
  return collected.filter((c) => {
    if (c.cardId === excludeCardId || seen.has(c.cardId)) return false;
    seen.add(c.cardId);
    return true;
  });
}

function normalise(text) {
  return String(text || '').trim().toLowerCase();
}

function shuffle(items, rng) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
