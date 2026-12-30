import { useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { PANEL_HEADS, type ToolPanelProps } from './ToolPanelShared';
import { TOOL_ICONS, TOOL_LABELS, TOOL_ORDER } from './EditorCore';
import { AnnotatePanel, EditPanel, OrganizePanel } from './ToolPanelPanelsA';
import { ConvertPanel, SignPanel } from './ToolPanelPanelsB';
import { AskPanel, CompressPanel, FormsPanel, ProtectPanel } from './ToolPanelPanelsC';
import { SettingsPanel } from './ToolPanelSettings';

export type { ToolPanelProps } from './ToolPanelShared';

/* ------------------------------------------------------------- Main shell */

export default function ToolPanel(props: ToolPanelProps) {
  const head = PANEL_HEADS[props.activeTool];
  const tabsRef = useRef<HTMLDivElement>(null);

  // On phones the tabs scroll sideways. Keep the active tool visible when it changes.
  useEffect(() => {
    const tabs = tabsRef.current;
    if (!tabs) return;
    const active = tabs.querySelector<HTMLElement>('.mobile-tool-tab.is-active');
    if (!active) return;
    const left = active.offsetLeft - tabs.clientWidth / 2 + active.clientWidth / 2;
    tabs.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [props.activeTool]);

  const body = useMemo(() => {
    switch (props.activeTool) {
      case 'edit':
        return <EditPanel {...props} />;
      case 'annotate':
        return <AnnotatePanel {...props} />;
      case 'organize':
        return <OrganizePanel {...props} />;
      case 'convert':
        return <ConvertPanel {...props} />;
      case 'sign':
        return <SignPanel {...props} />;
      case 'forms':
        return <FormsPanel {...props} />;
      case 'compress':
        return <CompressPanel {...props} />;
      case 'protect':
        return <ProtectPanel {...props} />;
      case 'ask':
        return <AskPanel {...props} />;
      case 'settings':
        return <SettingsPanel {...props} />;
      default:
        return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props]);

  return (
    <aside
      className={`tool-panel tool-panel-${props.activeTool}`}
      aria-label={`${head.title} tools`}
      data-tool={props.activeTool}
    >
      <div className="mobile-sheet-grip" aria-hidden="true">
        <span />
      </div>
      <div className="mobile-tool-tabs" role="tablist" aria-label="Switch PDF tool" ref={tabsRef}>
        {TOOL_ORDER.map((tool) => {
          const Icon = TOOL_ICONS[tool];
          const active = props.activeTool === tool;
          return (
            <button
              key={tool}
              type="button"
              role="tab"
              aria-selected={active}
              className={`mobile-tool-tab ${active ? 'is-active' : ''}`}
              onClick={() => props.onSwitchTool(tool)}
            >
              <Icon size={15} strokeWidth={2} />
              <span>{tool === 'ask' ? 'Ask' : TOOL_LABELS[tool]}</span>
            </button>
          );
        })}
      </div>
      <div className="panel-head">
        <div>
          <span className="panel-eyebrow">{head.eyebrow}</span>
          <h2>{head.title}</h2>
        </div>
        <button type="button" className="panel-close" onClick={props.onClose} aria-label="Close tool panel" title="Close panel">
          <X size={18} />
        </button>
      </div>
      <div className={`panel-scroll ${props.activeTool === 'ask' ? 'panel-scroll-ask' : ''}`}>{body}</div>
    </aside>
  );
}
