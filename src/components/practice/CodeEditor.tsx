"use client";

import Editor from "@monaco-editor/react";
import { useSyncExternalStore } from "react";

function subscribe(cb: () => void) {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const getTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "vs-dark");

/**
 * VS Code's editor (Monaco), loaded from a CDN only on this page: Tab indents,
 * brackets close themselves, Ctrl/Cmd+/ comments, Alt+click adds cursors, etc.
 */
export default function CodeEditor({
  language,
  value,
  onChange,
}: {
  language: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "vs-dark");
  return (
    <Editor
      height="100%"
      language={language}
      value={value}
      theme={theme}
      onChange={(v) => onChange(v ?? "")}
      loading={<p className="p-4 font-mono text-sm text-muted">Loading editor…</p>}
      options={{
        fontSize: 14,
        fontFamily: "var(--font-jetbrains-mono), ui-monospace, Menlo, monospace",
        tabSize: 4,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 12 },
        renderLineHighlight: "line",
        wordWrap: "off",
      }}
    />
  );
}
