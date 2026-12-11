export function SmartShuffleOptions({ enabled, onChange }: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <fieldset className="quiz-shuffle-options">
      <legend>Smart Shuffle</legend>
      <label><input type="radio" name="smart-shuffle" checked={enabled} onChange={() => onChange(true)} /> On</label>
      <label><input type="radio" name="smart-shuffle" checked={!enabled} onChange={() => onChange(false)} /> Off</label>
    </fieldset>
  );
}
