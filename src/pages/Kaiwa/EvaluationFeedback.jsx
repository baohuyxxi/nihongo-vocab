// Mount only with feedback from a future provider.
export default function EvaluationFeedback({ feedback }) {
  if (!feedback) return null;
  return (
    <section>
      {[
        "overallFeedback",
        "grammarFeedback",
        "vocabularyFeedback",
        "naturalnessFeedback",
        "correctedAnswer",
        "suggestedAnswer",
        "transcriptionFeedback",
      ].map((k) => feedback[k] && <p key={k}>{feedback[k]}</p>)}
    </section>
  );
}
