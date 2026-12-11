export type KanjiSuggestion = { japanese: string; reading: string };

export function KanjiSuggestions({ id, candidates, activeIndex, onSelect, emptyMessage, tabIndex }: {
  id: string;
  candidates: readonly KanjiSuggestion[];
  activeIndex: number;
  onSelect: (candidate: KanjiSuggestion) => void;
  emptyMessage?: string;
  tabIndex?: number;
}) {
  return (
    <div id={id} className="kanji-suggestion-list" role="listbox" aria-label="Kanji suggestions">
      {candidates.map((candidate, index) => (
        <button id={`${id}-${index}`} key={`${candidate.japanese}-${candidate.reading}`} type="button" role="option" tabIndex={tabIndex}
          aria-selected={index === activeIndex} className={index === activeIndex ? "is-active" : undefined}
          onMouseDown={(event) => event.preventDefault()} onClick={() => onSelect(candidate)}>
          <strong lang="ja">{candidate.japanese}</strong><span lang="ja">{candidate.reading}</span>
        </button>
      ))}
      {candidates.length === 0 && emptyMessage && <span className="kanji-suggestions-empty">{emptyMessage}</span>}
    </div>
  );
}
