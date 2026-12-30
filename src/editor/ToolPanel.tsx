import { useMemo } from 'react';
import { X } from 'lucide-react';
import { PANEL_HEADS, type ToolPanelProps } from './ToolPanelShared';
import { AnnotatePanel, EditPanel, OrganizePanel } from './ToolPanelPanelsA';
import { ConvertPanel, SignPanel } from './ToolPanelPanelsB';
import { AskPanel, CompressPanel, FormsPanel, ProtectPanel } from './ToolPanelPanelsC';

export type { ToolPanelProps } from './ToolPanelShared';

/* ------------------------------------------------------------- Main shell */

export default function ToolPanel(props: ToolPanelProps) {
  const head = PANEL_HEADS[props.activeTool];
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
      default:
        return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props]);

  return (
    <aside className={`tool-panel tool-panel-${props.activeTool}`} aria-label={`${head.title} tools`}>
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
