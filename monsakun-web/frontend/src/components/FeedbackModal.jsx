import { CheckCircleIcon, AlertCircleIcon } from './Icons';

function CorrectFeedback({ text, children }) {
  return (
    <div className="feedback-banner correct" role="status" aria-live="polite">
      <div className="feedback-content">
        <CheckCircleIcon />
        <div className="feedback-text">
          <strong>Susunan Benar!</strong> {text}
        </div>
      </div>
      {children ? <div>{children}</div> : null}
    </div>
  );
}

function WrongFeedback({ text, children }) {
  return (
    <div className="feedback-banner wrong" role="status" aria-live="polite">
      <div className="feedback-content">
        <AlertCircleIcon />
        <div className="feedback-text">
          <strong>Coba Periksa Lagi:</strong> {text}
        </div>
      </div>
      {children ? <div>{children}</div> : null}
    </div>
  );
}

export function FeedbackModal({ feedback, children }) {
  if (!feedback) return null;
  const text = feedback.feedback || feedback.message;
  return feedback.isCorrect ? (
    <CorrectFeedback text={text}>{children}</CorrectFeedback>
  ) : (
    <WrongFeedback text={text}>{children}</WrongFeedback>
  );
}

FeedbackModal.Correct = CorrectFeedback;
FeedbackModal.Wrong = WrongFeedback;
