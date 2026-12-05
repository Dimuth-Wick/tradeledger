import { useRef, useState } from "react";
import Notes from "../trades/Notes";
import { applyFormat, type Format } from "../../logic/markdown";

const BUTTONS: [Format, string, string][] = [
  ["bold", "B", "Bold"],
  ["italic", "I", "Italic"],
  ["heading", "H", "Heading"],
  ["bullet", "•", "Bullet list"],
  ["numbered", "1.", "Numbered list"],
  ["quote", "❝", "Quote"],
];

/** A text box with format buttons and a preview. The text is Markdown. */
export default function MarkdownEditor({
  value,
  onChange,
  label,
  placeholder,
  rows = 10,
}: {
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder?: string;
  rows?: number;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);

  function format(f: Format) {
    const el = box.current;
    if (!el) return;
    const edit = applyFormat(value, el.selectionStart, el.selectionEnd, f);
    onChange(edit.text);
    // Put the cursor back once React has written the new text.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(edit.start, edit.end);
    });
  }

  return (
    <div className="md-editor">
      <div className="md-toolbar" role="toolbar" aria-label="Format">
        {BUTTONS.map(([f, text, name]) => (
          <button
            key={f}
            type="button"
            className={`md-btn md-${f}`}
            title={name}
            aria-label={name}
            disabled={preview}
            onClick={() => format(f)}
          >
            {text}
          </button>
        ))}
        <span className="spacer" />
        <button
          type="button"
          className={`md-btn md-mode ${preview ? "" : "active"}`}
          onClick={() => setPreview(false)}
        >
          Write
        </button>
        <button
          type="button"
          className={`md-btn md-mode ${preview ? "active" : ""}`}
          onClick={() => setPreview(true)}
        >
          Preview
        </button>
      </div>
      {preview ? (
        <div className="md-preview">
          <Notes text={value} />
        </div>
      ) : (
        <textarea
          ref={box}
          aria-label={label}
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
