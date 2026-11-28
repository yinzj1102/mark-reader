import {
  FONT_SIZES,
  FONT_SIZE_LABELS,
  LINE_HEIGHTS,
  LINE_HEIGHT_LABELS,
  type ReaderSettings,
} from '../../core/types'

interface SettingsPanelProps {
  settings: ReaderSettings
  onChange: (patch: Partial<ReaderSettings>) => void
  onClose: () => void
}

export function SettingsPanel({ settings, onChange, onClose }: SettingsPanelProps) {
  return (
    <div className="settings" role="dialog" aria-label="阅读设置">
      <div className="settings__backdrop" onClick={onClose} aria-hidden="true" />
      <div className="settings__panel">
        <div className="settings__row">
          <span className="settings__label">主题</span>
          <div className="settings__choices">
            <button
              type="button"
              className={`settings__choice${settings.theme === 'light' ? ' settings__choice--active' : ''}`}
              aria-pressed={settings.theme === 'light'}
              onClick={() => onChange({ theme: 'light' })}
            >
              浅色
            </button>
            <button
              type="button"
              className={`settings__choice${settings.theme === 'dark' ? ' settings__choice--active' : ''}`}
              aria-pressed={settings.theme === 'dark'}
              onClick={() => onChange({ theme: 'dark' })}
            >
              深色
            </button>
          </div>
        </div>

        <div className="settings__row">
          <span className="settings__label">字号</span>
          <div className="settings__choices">
            {FONT_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className={`settings__choice${settings.fontSize === size ? ' settings__choice--active' : ''}`}
                aria-pressed={settings.fontSize === size}
                onClick={() => onChange({ fontSize: size })}
              >
                {FONT_SIZE_LABELS[size]}
              </button>
            ))}
          </div>
        </div>

        <div className="settings__row">
          <span className="settings__label">行距</span>
          <div className="settings__choices">
            {LINE_HEIGHTS.map((value) => (
              <button
                key={value}
                type="button"
                className={`settings__choice${settings.lineHeight === value ? ' settings__choice--active' : ''}`}
                aria-pressed={settings.lineHeight === value}
                onClick={() => onChange({ lineHeight: value })}
              >
                {LINE_HEIGHT_LABELS[value]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
