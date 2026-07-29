import assert from 'node:assert/strict'
import {
  test,
} from 'node:test'
import {
  fileURLToPath,
} from 'node:url'
import {
  compile,
} from 'sass-embedded'

const editorStylePath = fileURLToPath(
  new URL(
    '../../../src/components/formation/CurrentFormationEditor.scss',
    import.meta.url,
  ),
)

function getRuleDeclarations(
  compiledCss: string,
  selector: string,
): string {
  const escapedSelector = selector.replace(
    /[.*+?^${}()|[\]\\]/g,
    '\\$&',
  )
  const match = compiledCss.match(
    new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`),
  )

  assert.ok(match, `Expected compiled CSS rule for ${selector}`)

  return match[1]
}

test('keeps a full formation member list inside the editor while the save row remains visible', () => {
  const compiledCss = compile(editorStylePath).css
  const editorDeclarations = getRuleDeclarations(
    compiledCss,
    '.current-formation-editor',
  )
  const memberListContainerDeclarations = getRuleDeclarations(
    compiledCss,
    '.current-formation-editor__members',
  )
  const memberListDeclarations = getRuleDeclarations(
    compiledCss,
    '.current-formation-editor__members ul',
  )

  assert.match(
    editorDeclarations,
    /grid-template-rows:\s*auto auto minmax\(0,\s*1fr\) auto;/,
  )
  assert.match(editorDeclarations, /min-height:\s*0;/)
  assert.match(editorDeclarations, /overflow:\s*hidden;/)
  assert.match(
    memberListContainerDeclarations,
    /grid-template-rows:\s*auto minmax\(0,\s*1fr\);/,
  )
  assert.match(memberListContainerDeclarations, /min-height:\s*0;/)
  assert.match(memberListDeclarations, /min-height:\s*0;/)
  assert.match(memberListDeclarations, /overflow:\s*hidden auto;/)
})
