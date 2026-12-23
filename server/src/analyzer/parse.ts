import { parseSync, Visitor } from 'oxc-parser'

export const isModule = (file: string) => /\.[cm]?[jt]sx?$/.test(file)

export interface ParsedModule {
  imports: string[]
  exports: string[]
}

/** Extracts module specifiers and export names from the AST. The code is parsed, never executed. */
export function parseModule(file: string, source: string): ParsedModule {
  const imports = new Set<string>()
  // Plain .js files often hold JSX.
  const lang = /\.[cm]?js$/.test(file) ? 'jsx' : undefined
  const { program, module } = parseSync(file, source, lang && { lang })

  const add = (node: { type: string } | null | undefined) => {
    if (!node) return
    if (node.type === 'Literal' && 'value' in node && typeof node.value === 'string') imports.add(node.value)
  }
  new Visitor({
    ImportDeclaration: (node) => add(node.source),
    ExportNamedDeclaration: (node) => add(node.source),
    ExportAllDeclaration: (node) => add(node.source),
    ImportExpression: (node) => add(node.source),
    CallExpression(node) {
      if (node.callee.type === 'Identifier' && node.callee.name === 'require') add(node.arguments[0])
    },
    // new Worker(new URL('./worker.ts', import.meta.url))
    NewExpression(node) {
      if (node.callee.type === 'Identifier' && node.callee.name === 'URL' && node.arguments.length === 2) {
        add(node.arguments[0])
      }
    },
  }).visit(program)

  const exports = module.staticExports.flatMap(({ entries }) =>
    entries.map(({ exportName }) => (exportName.kind === 'Default' ? 'default' : (exportName.name ?? '*'))),
  )
  return { imports: [...imports], exports: [...new Set(exports)] }
}
