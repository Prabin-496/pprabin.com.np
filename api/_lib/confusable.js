/**
 * Confusable Japanese vocabulary groups.
 *
 * When a learner misses one member of a group, future quizzes bias distractors
 * toward the others so the system forces discrimination instead of rote drill.
 */

export const CONFUSABLE_GROUPS = [
  ['確認', '認識', '認知'],
  ['移行', '移設', '移動', '転送'],
  ['認証', '認可', '証明'],
  ['障害', '故障', '障害対応'],
  ['検証', '確認', '点検'],
  ['構築', '構成', '設定'],
  ['運用', '運用保守', '保守'],
  ['依頼', '要求', '要望'],
  ['報告', '連絡', '相談'],
  ['対策', '対応', '処置'],
  ['権限', '許可', '認可'],
  ['本番', '検証', '開発'],
  ['仕様', '要件', '手順'],
  ['削除', '消去', '除去'],
  ['更新', '改定', '改修'],
];

const INDEX = (() => {
  const map = new Map();
  for (const group of CONFUSABLE_GROUPS) {
    for (const word of group) {
      const others = group.filter((w) => w !== word);
      const existing = map.get(word) || [];
      map.set(word, [...new Set([...existing, ...others])]);
    }
  }
  return map;
})();

/** Expressions that should be preferred as distractors for this card. */
export function confusableFor(expression) {
  return INDEX.get(String(expression || '').trim()) || [];
}

/** True when `candidate` is a known lookalike of `expression`. */
export function isConfusablePair(expression, candidate) {
  return confusableFor(expression).includes(String(candidate || '').trim());
}
