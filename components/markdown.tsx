// Tiny dependency-free markdown renderer: headings, bullets, code fences, paragraphs.
export function Markdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      i++;
      out.push(
        <pre
          key={key++}
          className="bg-ink text-paper rounded-lg p-4 text-xs overflow-x-auto my-3 leading-relaxed"
        >
          <code>{code.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].startsWith("- ") || lines[i].startsWith("* "))) {
        items.push(lines[i].slice(2));
        i++;
      }
      out.push(
        <ul key={key++} className="list-disc list-inside space-y-1 my-2 text-sm">
          {items.map((item, j) => (
            <li key={j}>{inline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.startsWith("### ")) {
      out.push(
        <h3 key={key++} className="text-sm font-semibold mt-4 mb-1">
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      out.push(
        <h2 key={key++} className="text-base font-semibold mt-5 mb-1.5">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("# ")) {
      out.push(
        <h1 key={key++} className="text-lg font-semibold mt-2 mb-2">
          {line.slice(2)}
        </h1>
      );
    } else if (line.trim()) {
      out.push(
        <p key={key++} className="text-sm leading-relaxed my-1.5">
          {inline(line)}
        </p>
      );
    }
    i++;
  }
  return <div>{out}</div>;
}

function inline(text: string): React.ReactNode {
  // bold (**x**) and inline code (`x`)
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`"))
      return (
        <code key={i} className="bg-accent-soft text-accent rounded px-1 text-[0.85em]">
          {p.slice(1, -1)}
        </code>
      );
    return p;
  });
}
