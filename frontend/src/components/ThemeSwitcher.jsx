import { Palette } from 'lucide-react';
import { READER_THEMES } from '../utils/themes';

const THEME_LIST = [READER_THEMES.white, READER_THEMES.cream, READER_THEMES.dark];

export default function ThemeSwitcher({ themeId, onThemeChange, theme }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Background theme">
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.toolbarLabel}`}
      >
        <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Theme:</span>
      </span>
      <div className={`inline-flex rounded-xl p-1 transition-colors ${theme.toolbarGroupBg}`}>
        {THEME_LIST.map((option) => {
          const isSelected = themeId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onThemeChange(option.id)}
              aria-pressed={isSelected}
              aria-label={option.label}
              title={option.label}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${
                isSelected ? theme.themeBtnActive : theme.themeBtnInactive
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-3 w-3 shrink-0 rounded-full border ${option.swatchClass}`}
              />
              <span>{option.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
