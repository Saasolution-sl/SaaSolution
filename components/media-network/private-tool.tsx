'use client';

import { useEffect, useRef, useState } from 'react';

export function PrivateTool({tool, inputs, error}: {tool: string; inputs: object; error: string}) {
  const node = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const url = '/api/media-network/workspace/assets/' + encodeURIComponent(tool);
    // Native import keeps the module behind the server's session and role check.
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url).then(module => {
      if (!cancelled && node.current) dispose = module.mount(node.current, inputs);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (dispose) queueMicrotask(dispose); };
  }, [tool, inputs]);
  return <div ref={node}>{failed && <p role="alert">{error}</p>}</div>;
}

