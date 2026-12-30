import { useCallback, useRef, useState, type RefObject } from 'react';
import type { ChatMessage, DocState, SearchIndexPage } from '../types';
import { answerQuestion } from '../lib/assistant';
import { uid } from '../lib/geometry';
import { INITIAL_CHAT } from './EditorCore';

/** On-device PDF chat state, OCR text cache, and question handler for the Ask panel. */
export function useAsk(
  presentRef: RefObject<DocState>,
  textsRef: RefObject<Record<number, string>>,
) {
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [askBusy, setAskBusy] = useState(false);
  const ocrRef = useRef<Record<number, string>>({});
  const [, setOcrByPosition] = useState<Record<number, string>>({});

  const handleAsk = useCallback(
    async (question: string) => {
      const userMessage: ChatMessage = { id: uid('m'), role: 'user', text: question };
      setChatMessages((prev) => [...prev, userMessage]);
      setAskBusy(true);
      await new Promise((resolve) => window.setTimeout(resolve, 320));
      const index: SearchIndexPage[] = presentRef.current.pages.map((meta, pos) => ({
        pageNumber: pos + 1,
        text: [textsRef.current?.[meta.index] ?? '', ocrRef.current[pos] ?? ''].filter(Boolean).join('\n'),
      }));
      const answer = answerQuestion(question, index);
      setChatMessages((prev) => [
        ...prev,
        {
          id: uid('m'),
          role: 'assistant',
          text: answer.text,
          citations: answer.citations,
        },
      ]);
      setAskBusy(false);
    },
    [presentRef, textsRef],
  );

  const clearChat = useCallback(() => setChatMessages(INITIAL_CHAT), []);

  const handleOcrComplete = useCallback((position: number, text: string) => {
    setOcrByPosition((prev) => {
      const next = { ...prev, [position]: text };
      ocrRef.current = next;
      return next;
    });
  }, []);

  return { chatMessages, askBusy, handleAsk, clearChat, handleOcrComplete };
}
