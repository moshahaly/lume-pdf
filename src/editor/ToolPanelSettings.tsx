import { useState } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { PanelTabs, type ToolPanelProps } from './ToolPanelShared';

type SettingsTab = 'workspace' | 'interface';

/** Editor preferences: page layout, spacing, and motion. Stored in this browser only. */
export function SettingsPanel(props: ToolPanelProps) {
  const [tab, setTab] = useState<SettingsTab>('workspace');
  const { settings } = props;
  const set = props.onUpdateSettings;

  return (
    <>
      <p className="panel-intro">
        Choose how the workspace looks and moves. Preferences stay in this browser and apply the
        moment you change them.
      </p>
      <PanelTabs
        tabs={[
          { id: 'workspace', label: 'Workspace' },
          { id: 'interface', label: 'Interface' },
        ]}
        value={tab}
        onChange={setTab}
        label="Settings sections"
      />

      {tab === 'workspace' && (
        <>
          <div className="panel-section">
            <h3>Page layout</h3>
            <p className="section-hint">
              Tabs shows one page at a time with a page tab strip. Scrolling keeps every page in one
              continuous column.
            </p>
            <div className="seg-control" role="radiogroup" aria-label="Page layout">
              <button
                type="button"
                role="radio"
                aria-checked={settings.pageLayout === 'tabs'}
                className={settings.pageLayout === 'tabs' ? 'is-active' : ''}
                onClick={() => set({ pageLayout: 'tabs' })}
              >
                Tabs
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.pageLayout === 'scroll'}
                className={settings.pageLayout === 'scroll' ? 'is-active' : ''}
                onClick={() => set({ pageLayout: 'scroll' })}
              >
                Scrolling
              </button>
            </div>
          </div>

          <div className="panel-section">
            <h3>Reset preferences</h3>
            <p className="section-hint">
              Restore the default tabbed pages, comfortable spacing, and full motion.
            </p>
            <button type="button" className="soft-btn soft-btn-wide" onClick={props.onResetSettings}>
              <RotateCcw size={14} /> Reset to defaults
            </button>
          </div>

          <div className="tip-card">
            <Info size={15} />
            <p>
              <strong>Saved on this device.</strong> Preferences are kept in this browser only. No
              account and no server are involved.
            </p>
          </div>
        </>
      )}

      {tab === 'interface' && (
        <>
          <div className="panel-section">
            <h3>Interface density</h3>
            <p className="section-hint">
              Comfortable gives controls more room. Compact fits more tools on screen at once.
            </p>
            <div className="seg-control" role="radiogroup" aria-label="Interface density">
              <button
                type="button"
                role="radio"
                aria-checked={settings.density === 'comfortable'}
                className={settings.density === 'comfortable' ? 'is-active' : ''}
                onClick={() => set({ density: 'comfortable' })}
              >
                Comfortable
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.density === 'compact'}
                className={settings.density === 'compact' ? 'is-active' : ''}
                onClick={() => set({ density: 'compact' })}
              >
                Compact
              </button>
            </div>
          </div>

          <div className="panel-section">
            <h3>Motion</h3>
            <p className="section-hint">
              Reduced turns off panel slides, fade-ins, and smooth scrolling.
            </p>
            <div className="seg-control" role="radiogroup" aria-label="Motion">
              <button
                type="button"
                role="radio"
                aria-checked={!settings.reduceMotion}
                className={!settings.reduceMotion ? 'is-active' : ''}
                onClick={() => set({ reduceMotion: false })}
              >
                Full
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.reduceMotion}
                className={settings.reduceMotion ? 'is-active' : ''}
                onClick={() => set({ reduceMotion: true })}
              >
                Reduced
              </button>
            </div>
          </div>

          <div className="tip-card">
            <Info size={15} />
            <p>
              <strong>Layout is independent.</strong> Page tabs, zoom controls, and keyboard
              shortcuts keep working in every density.
            </p>
          </div>
        </>
      )}
    </>
  );
}
