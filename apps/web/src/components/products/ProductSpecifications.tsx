import ReactMarkdown from "react-markdown";
import { SlidersHorizontal } from "lucide-react";
import { parseSpecBlocks } from "@/lib/specifications";

/** Inline markdown inside a table cell (bold, links) without a wrapping paragraph. */
function Cell({ children }: { children: string }) {
  return (
    <ReactMarkdown allowedElements={["strong", "em", "a", "code"]} unwrapDisallowed>
      {children}
    </ReactMarkdown>
  );
}

function SpecTable({ head, rows }: { head: string[] | null; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="w-full text-left text-sm">
        {head && (
          <thead className="bg-gray-50 text-gray-900">
            <tr>
              {head.map((cell, i) => (
                <th key={i} scope="col" className="px-4 py-3 font-semibold">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="divide-y divide-gray-100">
          {rows.map(([label, ...values], i) => (
            <tr key={i}>
              <th
                scope="row"
                className="w-2/5 bg-gray-50 px-4 py-3 align-top font-semibold text-gray-900 sm:w-1/3"
              >
                <Cell>{label}</Cell>
              </th>
              {values.map((value, j) => (
                <td key={j} className="px-4 py-3 align-top text-gray-700">
                  <Cell>{value}</Cell>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProductSpecifications({ markdown }: { markdown: string }) {
  if (!markdown.trim()) return null;

  return (
    <div className="bento-card p-5 sm:p-8">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-11 h-11 rounded-2xl bg-gray-900 flex items-center justify-center">
          <SlidersHorizontal className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-black text-gray-900 uppercase tracking-wide">Specifications</h2>
          <p className="text-xs text-gray-500 mt-0.5">Full technical details</p>
        </div>
      </div>

      <div className="product-spec-markdown text-sm text-gray-700 leading-relaxed space-y-4">
        {parseSpecBlocks(markdown).map((block, i) =>
          block.type === "table" ? (
            <SpecTable key={i} head={block.head} rows={block.rows} />
          ) : (
            <div key={i} className="space-y-3">
              <ReactMarkdown
                components={{
                  h1: ({ children }) => (
                    <h3 className="text-base font-black text-gray-900 mt-4 first:mt-0">{children}</h3>
                  ),
                  h2: ({ children }) => (
                    <h4 className="text-sm font-bold text-gray-900 mt-4 first:mt-0">{children}</h4>
                  ),
                  h3: ({ children }) => (
                    <h5 className="text-sm font-semibold text-gray-900 mt-3 first:mt-0">{children}</h5>
                  ),
                  p: ({ children }) => <p className="text-sm text-gray-700 leading-relaxed">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                  li: ({ children }) => <li className="text-sm text-gray-700">{children}</li>,
                  strong: ({ children }) => <strong className="font-bold text-gray-900">{children}</strong>,
                  hr: () => null,
                }}
              >
                {block.markdown}
              </ReactMarkdown>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
