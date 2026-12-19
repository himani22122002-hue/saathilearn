import { Eye, MoveHorizontal } from 'lucide-react';

export default function AccessibilityToolbar({
  wideSpacing,
  onToggleWideSpacing,
  lineFocus,
  onToggleLineFocus,
  theme,
}) {
  return (
    <section
      aria-label="Dyslexia accessibility toolbar"
      className={`sticky top-3 z-20 rounded-2xl border px-4 py-3 backdrop-blur-md transition-colors ${theme.toolbar}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={`text-xs font-semibold ${theme.toolbarLabel}`}>Reading aids:</span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleWideSpacing}
            aria-pressed={wideSpacing}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${
              wideSpacing ? theme.toggleOn : theme.toggleOff
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Wide Spacing
          </button>

          <button
            type="button"
            onClick={onToggleLineFocus}
            aria-pressed={lineFocus}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${
              lineFocus ? theme.toggleOn : theme.toggleOff
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Line-Focus Mode
          </button>
        </div>
      </div>
    </section>
  );
}
