import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';

import ts from 'typescript';

// A button that shows only an icon has no name for a screen reader unless it carries `accessibilityLabel`: VoiceOver and
// TalkBack say "button" and nothing else, and a person cannot tell Accept from Decline. On 2026-12-31 twelve such buttons
// were found (send and scroll in the AI chat, Accept and Decline on connection requests, month arrows, close buttons and
// more) by a scan that counted about 164 icon-only buttons; the rest already had labels. This reads every screen and component as a
// syntax tree, not as text, and fails on any new one. The same check is how a tooltip or hint gets a name to attach to.
//
// What counts: a Pressable, PressableSurface or Touchable* whose subtree draws an icon or an image and no text, with no
// accessibilityLabel and no spread of unknown props (a spread may carry one, so it is given the benefit of the doubt).
// An expression child that is not itself an element (`{label}`, `{children}`) may render text, so it is also given the
// benefit of the doubt. Not covered, and not claimed: that a label is accurate, localised, or read well by a screen reader.

const PRESSABLES = new Set(['Pressable', 'PressableSurface', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback']);
const ICONS = new Set(['Feather', 'SacredIcon', 'MoodGlyph', 'Ionicons', 'MaterialIcons', 'MaterialCommunityIcons', 'Image', 'ExpoImage', 'GoogleIcon']);
const LABELS = new Set(['accessibilityLabel', 'aria-label', 'accessibilityLabelledBy', 'aria-labelledby']);

export type IconOnlyFinding = { line: number; tag: string };

export function findUnlabelledIconControls(source: string, fileName = 'file.tsx'): IconOnlyFinding[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: IconOnlyFinding[] = [];

  const tagName = (node: ts.JsxOpeningLikeElement) => node.tagName.getText(file);

  // Walks what an element draws (its children, never its props: `size={18}` is not text). Returns whether it saw an icon
  // and whether it might show text.
  const inspect = (node: ts.Node, state: { icon: boolean; text: boolean }) => {
    if (ts.isJsxText(node)) {
      if (node.text.trim()) state.text = true;
      return;
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const name = tagName(opening);
      if (ICONS.has(name)) state.icon = true;
      else if (/Text$/.test(name)) state.text = true;
      if (ts.isJsxElement(node)) node.children.forEach((child) => inspect(child, state));
      return;
    }
    if (ts.isJsxFragment(node)) {
      node.children.forEach((child) => inspect(child, state));
      return;
    }
    if (ts.isJsxExpression(node)) {
      if (!node.expression) return;
      // `{cond ? <Feather/> : <Spinner/>}` and `{cond && <Feather/>}` are walked into; a bare value may be text.
      const e = node.expression;
      const walkable = ts.isConditionalExpression(e) || ts.isBinaryExpression(e) || ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isParenthesizedExpression(e) || ts.isJsxFragment(e);
      if (!walkable) {
        state.text = true;
        return;
      }
      inspect(e, state);
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      state.text = true;
      return;
    }
    ts.forEachChild(node, (child) => inspect(child, state));
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      if (PRESSABLES.has(tagName(opening))) {
        const attrs = opening.attributes.properties;
        const hasSpread = attrs.some((a) => ts.isJsxSpreadAttribute(a));
        const labelled = attrs.some((a) => ts.isJsxAttribute(a) && LABELS.has(a.name.getText(file)));
        if (!hasSpread && !labelled && ts.isJsxElement(node)) {
          const state = { icon: false, text: false };
          node.children.forEach((child) => inspect(child, state));
          if (state.icon && !state.text) {
            findings.push({ line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, tag: tagName(opening) });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return findings;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === 'graphify-out' || entry === 'node_modules') return [];
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

test('the checker flags an icon-only button with no label, as the twelve found on 2026-12-31 were', () => {
  const bare = `const A = () => (<Pressable onPress={go} hitSlop={8}><Feather name="x" size={18} /></Pressable>);`;
  assert.deepEqual(findUnlabelledIconControls(bare).map((f) => f.tag), ['Pressable']);
  const surface = `const A = () => (<PressableSurface onPress={go}><View><Feather name="check" /></View></PressableSurface>);`;
  assert.equal(findUnlabelledIconControls(surface).length, 1);
  const spinner = `const A = () => (<Pressable onPress={go}>{busy ? <ActivityIndicator /> : <Feather name="check" />}</Pressable>);`;
  assert.equal(findUnlabelledIconControls(spinner).length, 1);
});

test('the checker leaves alone a button that is labelled, shows text, or may carry a label it cannot see', () => {
  const labelled = `const A = () => (<Pressable accessibilityLabel="Close" onPress={go}><Feather name="x" /></Pressable>);`;
  assert.equal(findUnlabelledIconControls(labelled).length, 0);
  const withText = `const A = () => (<Pressable onPress={go}><Feather name="x" /><Text>Close</Text></Pressable>);`;
  assert.equal(findUnlabelledIconControls(withText).length, 0);
  const plainText = `const A = () => (<Pressable onPress={go}><Feather name="x" /> Close</Pressable>);`;
  assert.equal(findUnlabelledIconControls(plainText).length, 0);
  const spread = `const A = (p) => (<PressableSurface {...p}><Feather name="x" /></PressableSurface>);`;
  assert.equal(findUnlabelledIconControls(spread).length, 0);
  const value = `const A = () => (<Pressable onPress={go}><Feather name="x" />{label}</Pressable>);`;
  assert.equal(findUnlabelledIconControls(value).length, 0);
  const noIcon = `const A = () => (<Pressable onPress={go}><View /></Pressable>);`;
  assert.equal(findUnlabelledIconControls(noIcon).length, 0);
});

test('no screen or component has an icon-only button without an accessibilityLabel', () => {
  const root = join(__dirname, '..');
  const found: string[] = [];
  for (const dir of ['app', 'components']) {
    for (const file of sourceFiles(join(root, dir))) {
      for (const finding of findUnlabelledIconControls(readFileSync(file, 'utf8'), file)) {
        found.push(`${relative(root, file)}:${finding.line} <${finding.tag}>`);
      }
    }
  }
  assert.deepEqual(found, [], `Give each of these an accessibilityLabel saying what it does:\n${found.join('\n')}`);
});
