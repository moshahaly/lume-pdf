import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
} from 'react';

export default function EditingTextArea({
  value,
  onChange,
  onBlur,
  style,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  style: CSSProperties;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (className.includes('annot-pdftext') || value === 'Type your text' || value === 'New note') el.select();
    // Only on mount: do not steal the selection while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <textarea
      ref={ref}
      rows={1}
      className={`annot-editing ${className}`}
      style={style}
      value={value}
      spellCheck
      wrap={className.includes('annot-pdftext') ? 'off' : undefined}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    />
  );
}
