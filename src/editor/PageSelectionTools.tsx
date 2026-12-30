import { Copy, Pencil, RotateCw, Trash2 } from 'lucide-react';
import type { Annot, ImageAnnot } from '../types';

/** Corner and rotation handles for a selected placed image. */
export function ImageHandles({ annot, zoom }: { annot: ImageAnnot; zoom: number }) {
  return (
<div
      className="image-frame"
      style={{
        left: annot.x * zoom,
        top: annot.y * zoom,
        width: annot.w * zoom,
        height: annot.h * zoom,
        transform: `rotate(${annot.rotation ?? 0}deg)`,
      }}
    >
      <span className="image-rotate-stem" aria-hidden="true" />
      <span
        className="image-handle image-handle-rotate"
        data-image-handle="rotate"
        data-image-for={annot.id}
        title="Drag to rotate. Hold Shift to snap to 15°."
        aria-label="Rotate image"
        role="button"
      >
        <RotateCw size={11} />
      </span>
      {(
        [
          ['nw', -1, -1],
          ['ne', 1, -1],
          ['se', 1, 1],
          ['sw', -1, 1],
        ] as Array<[string, -1 | 1, -1 | 1]>
      ).map(([corner, hx, hy]) => (
        <span
          key={corner}
          className={`image-handle image-handle-corner is-${corner}`}
          data-image-handle="resize"
          data-image-for={annot.id}
          data-handle-x={hx}
          data-handle-y={hy}
          title="Drag to resize"
          aria-label="Resize image"
          role="button"
        />
      ))}
    </div>
  );
}

/** Floating edit, duplicate, and delete buttons for the selected annotation. */
export function AnnotationActions({
  annot,
  position,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  annot: Annot;
  position: { x: number; y: number };
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div
      className="annot-actions"
      style={{ left: position.x, top: Math.max(6, position.y - 34) }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      {(annot.type === 'text' || annot.type === 'note' || annot.type === 'pdftext') && (
        <button
          type="button"
          title="Edit text (or double-click)"
          aria-label="Edit text"
          onClick={() => onEdit(annot.id)}
        >
          <Pencil size={12.5} />
        </button>
      )}
      {annot.type !== 'pdftext' && (
        <button
          type="button"
          title="Duplicate"
          aria-label="Duplicate"
          onClick={() => onDuplicate(annot.id)}
        >
          <Copy size={12.5} />
        </button>
      )}
      <button
        type="button"
        title={annot.type === 'pdftext' ? 'Restore original (Del)' : 'Delete (Del)'}
        aria-label={annot.type === 'pdftext' ? 'Restore original text' : 'Delete'}
        className="is-danger"
        onClick={() => onDelete(annot.id)}
      >
        <Trash2 size={12.5} />
      </button>
    </div>
  );
}
