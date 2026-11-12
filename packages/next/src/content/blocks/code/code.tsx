import { Highlight, themes } from 'prism-react-renderer'

import { CopyButton } from './copy-button'

type Props = {
  code: string
  language?: string
}

/**
 * The code, highlighted: `Highlight` uses only the hooks a server component
 * has (`useMemo`, `useCallback`), so where a server component renders it,
 * Prism stays off the browser; the copy button is the client part.
 */
export function Code({ code, language = '' }: Props) {
  return code ? (
    <Highlight code={code} language={language} theme={themes.vsDark}>
      {({ getLineProps, getTokenProps, tokens }) => (
        <pre className="overflow-x-auto rounded-sm border border-border bg-black p-4 text-xs">
          {tokens.map((line, i) => (
            <div key={i} {...getLineProps({ className: 'table-row', line })}>
              <span className="table-cell text-end text-white/25 select-none">
                {i + 1}
              </span>
              <span className="table-cell ps-4">
                {line.map((token, key) => (
                  <span key={key} {...getTokenProps({ token })} />
                ))}
              </span>
            </div>
          ))}
          <CopyButton code={code} />
        </pre>
      )}
    </Highlight>
  ) : null
}
