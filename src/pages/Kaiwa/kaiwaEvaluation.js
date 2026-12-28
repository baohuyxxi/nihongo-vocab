// No provider or HTTP endpoint is available yet. Keep free speech separate from shadowing.
export function evaluationInput(item, userAnswer) {
  return {
    question: item.question,
    expectedAnswers: item.suggestedAnswers ?? [],
    userAnswer,
    lesson: item.lesson,
    vocabularyContext: item.vocabularyTags ?? [],
    grammarContext: item.grammarTags ?? [],
  };
}
