import type { ReactNode } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

interface MessageContentProps {
  text: string
}

const BLOCK_MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g

// Math delimiters must be matched before markdown tokens so that characters
// like `*`, `_` or backticks inside a formula are not treated as markdown.
const INLINE_PATTERN =
  /(\$\$(?!\s)[\s\S]+?[^\s$]\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?![\s$])(?:[^$\n\\]|\\.)*?[^\s$]\$(?!\d)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g

function renderMath(tex: string, displayMode: boolean, key: string): ReactNode {
  const html = katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
  })

  return (
    <span
      key={key}
      className={displayMode ? 'math-display' : 'math-inline'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function mathSource(token: string): { tex: string; displayMode: boolean } {
  if (token.startsWith('$$')) {
    return { tex: token.slice(2, -2), displayMode: true }
  }
  if (token.startsWith('\\[')) {
    return { tex: token.slice(2, -2), displayMode: true }
  }
  if (token.startsWith('\\(')) {
    return { tex: token.slice(2, -2), displayMode: false }
  }
  return { tex: token.slice(1, -1), displayMode: false }
}

function renderInline(text: string, prefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let tokenIndex = 0
  INLINE_PATTERN.lastIndex = 0

  let match = INLINE_PATTERN.exec(text)
  while (match) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    const key = `${prefix}-${tokenIndex++}`
    if (token.startsWith('$') || token.startsWith('\\(') || token.startsWith('\\[')) {
      const math = mathSource(token)
      nodes.push(renderMath(math.tex, math.displayMode, key))
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    lastIndex = match.index + token.length
    match = INLINE_PATTERN.exec(text)
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes
}

export function MessageContent({ text }: MessageContentProps) {
  const blocks: ReactNode[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  let counter = 0

  const pushParagraph = () => {
    if (paragraph.length === 0) return
    const key = `p-${counter++}`
    blocks.push(
      <p key={key}>
        {paragraph.map((line, index) => (
          <span key={`${key}-${index}`}>
            {renderInline(line, `${key}-${index}`)}
            {index < paragraph.length - 1 && <br />}
          </span>
        ))}
      </p>,
    )
    paragraph = []
  }

  const pushList = () => {
    if (!list) return
    const key = `list-${counter++}`
    const items = list.items.map((item, index) => (
      <li key={`${key}-${index}`}>{renderInline(item, `${key}-${index}`)}</li>
    ))
    blocks.push(list.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>)
    list = null
  }

  const processLines = (lines: string[]) => {
    lines.forEach((line) => {
      const heading = line.match(/^(#{1,4})\s+(.*)$/)
      const bullet = line.match(/^\s*[*\-•]\s+(.*)$/)
      const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/)

      if (!line.trim()) {
        pushParagraph()
        pushList()
        return
      }

      if (heading) {
        pushParagraph()
        pushList()
        blocks.push(
          <h4 key={`h-${counter++}`} className="message-heading">
            {renderInline(heading[2], `h-${counter}`)}
          </h4>,
        )
        return
      }

      if (bullet) {
        pushParagraph()
        if (!list || list.ordered) {
          pushList()
          list = { ordered: false, items: [] }
        }
        list.items.push(bullet[1])
        return
      }

      if (ordered) {
        pushParagraph()
        if (!list || !list.ordered) {
          pushList()
          list = { ordered: true, items: [] }
        }
        list.items.push(ordered[1])
        return
      }

      pushList()
      paragraph.push(line)
    })
  }

  // Display math ($$...$$ or \[...\]) is a block of its own, so split it out
  // before the paragraph/list parser runs.
  const normalized = text.replace(/\r\n/g, '\n')
  let lastIndex = 0
  BLOCK_MATH_PATTERN.lastIndex = 0
  let match = BLOCK_MATH_PATTERN.exec(normalized)

  while (match) {
    if (match.index > lastIndex) {
      processLines(normalized.slice(lastIndex, match.index).split('\n'))
    }
    pushParagraph()
    pushList()

    const math = mathSource(match[0])
    blocks.push(renderMath(math.tex.trim(), true, `math-${counter++}`))

    lastIndex = match.index + match[0].length
    match = BLOCK_MATH_PATTERN.exec(normalized)
  }

  if (lastIndex < normalized.length) {
    processLines(normalized.slice(lastIndex).split('\n'))
  }

  pushParagraph()
  pushList()

  return <div className="message-text">{blocks}</div>
}
