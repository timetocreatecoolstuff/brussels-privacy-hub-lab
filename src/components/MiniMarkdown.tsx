import { Fragment, type ReactNode } from 'react'

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_|\*[^*]+\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[0.82em] text-foreground">
          {part.slice(1, -1)}
        </code>
      )
    }
    if ((part.startsWith('_') && part.endsWith('_')) || (part.startsWith('*') && part.endsWith('*') && part.length > 2)) {
      return <em key={i}>{part.slice(1, -1)}</em>
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}

export function MiniMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []

  const flush = () => {
    if (!list.length) return
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="flex list-disc flex-col gap-1 pl-5 marker:text-accent">
        {list.map((item, i) => (
          <li key={i}>{inline(item)}</li>
        ))}
      </ul>,
    )
    list = []
  }

  text.split('\n').forEach((line, i) => {
    if (line.startsWith('- ') || line.startsWith('* ')) {
      list.push(line.slice(2))
      return
    }
    flush()
    if (line.trim()) blocks.push(<p key={`p-${i}`}>{inline(line)}</p>)
  })
  flush()

  return <div className="flex flex-col gap-2">{blocks}</div>
}
