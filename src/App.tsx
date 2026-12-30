import { useState } from 'react';
import Landing from './components/Landing';
import Editor from './editor/Editor';

interface Session {
  key: number;
  files?: File[];
  sample?: boolean;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);

  if (session) {
    return (
      <Editor
        key={session.key}
        initialFiles={session.files}
        loadSample={session.sample}
        onExit={() => setSession(null)}
      />
    );
  }

  return (
    <Landing
      onOpen={(files) => setSession({ key: Date.now(), files })}
      onSample={() => setSession({ key: Date.now(), sample: true })}
    />
  );
}
