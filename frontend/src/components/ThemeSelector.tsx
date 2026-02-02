import React from 'react';
import { Palette } from 'lucide-react';
import { THEMES } from '../constants';
import { useThemeStore } from '../stores/themeStore';

const ThemeSelector: React.FC = () => {
  const { theme, setTheme } = useThemeStore();

  return (
    <div className="dropdown dropdown-end">
      <button tabIndex={0} className="btn btn-ghost btn-circle btn-sm">
        <Palette className="h-4 w-4" />
      </button>
      <div
        tabIndex={0}
        className="dropdown-content bg-base-200 rounded-xl shadow-lg mt-2 p-1.5 sm:p-2 w-52 sm:w-64 max-h-64 sm:max-h-80 overflow-y-auto z-50"
      >
        <div className="grid grid-cols-4 gap-0.5 sm:gap-1">
          {THEMES.map((t) => (
            <button
              key={t.name}
              className={`group flex flex-col items-center gap-0.5 sm:gap-1 p-1.5 sm:p-2 rounded-lg transition-colors active:scale-95 ${
                theme === t.name ? 'bg-primary/20' : 'hover:bg-base-300 active:bg-base-300'
              }`}
              onClick={() => setTheme(t.name)}
            >
              <div className="flex gap-0.5">
                {t.colors.map((color, i) => (
                  <span
                    key={i}
                    className="w-1.5 h-3 sm:w-2 sm:h-4 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <span className="text-[8px] sm:text-[10px] font-medium truncate w-full text-center">
                {t.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ThemeSelector;
