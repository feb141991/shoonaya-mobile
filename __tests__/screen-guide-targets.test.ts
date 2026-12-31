import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';

import ts from 'typescript';

import { HOME_EXTRA_STEPS, SCREEN_GUIDES } from '@/lib/screenGuides';

// A first-visit guide points at a control by name (lib/guideTargets.ts). If a step names a control that no screen
// attaches, or a screen attaches a name no step uses (a typo, or a rename done on one side), nothing fails at run time:
// the tip simply docks to the bottom of the screen with nothing lit, and nobody notices until they walk the guide.
// This reads every screen and component as a syntax tree and checks both sides agree. Home's four hero steps are
// attached through `guideTargets.<name>` (useHomeGuideTargets), so those are counted too.
//
// Not covered, and not claimed: that the named control is the right one on screen, or that it is measurable on a device.

const ROOT = join(__dirname, '..');
const HOME_SCREEN = join('app', '(tabs)', 'index.tsx');
const HERO_STEPS = ['home.mood', 'home.greeting', 'home.panchang', 'home.backdrop'];

export function attachedTargets(source: string, fileName: string): string[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names: string[] = [];
  const visit = (node: ts.Node) => {
    // guideTarget('japa.mantra') spread onto a control.
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'guideTarget') {
      const [argument] = node.arguments;
      if (argument && ts.isStringLiteralLike(argument)) names.push(argument.text);
    }
    // Home's own refs: ref={guideTargets.dharmVeer}.
    if (fileName.endsWith(HOME_SCREEN) && ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'guideTargets') {
      names.push(`home.${node.name.text}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return names;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === 'graphify-out' || entry === 'node_modules' || entry === '__tests__' || entry === '__component_tests__') return [];
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

function attachedAcrossTheApp(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const base of ['app', 'components']) {
    for (const path of sourceFiles(join(ROOT, base))) {
      const where = relative(ROOT, path);
      for (const name of attachedTargets(readFileSync(path, 'utf8'), where)) found.set(name, [...(found.get(name) ?? []), where]);
    }
  }
  return found;
}

const required = (): string[] => [
  ...HERO_STEPS,
  ...HOME_EXTRA_STEPS.map((step) => step.target),
  ...Object.values(SCREEN_GUIDES).flatMap((steps) => steps.map((step) => step.target)),
];

test('every control a guide step points at is attached by a screen', () => {
  const attached = attachedAcrossTheApp();
  const missing = required().filter((name) => !attached.has(name));
  assert.deepEqual(missing, [], `a step names a control no screen attaches (its tip would dock): ${missing.join(', ')}`);
});

test('every attached control is used by a guide step, so a rename on one side cannot go unnoticed', () => {
  const wanted = new Set(required());
  const orphans = [...attachedAcrossTheApp().keys()].filter((name) => !wanted.has(name));
  assert.deepEqual(orphans, [], `a screen attaches a name no guide step uses: ${orphans.join(', ')}`);
});

test('each control is attached once, so a step never measures the wrong view', () => {
  const twice = [...attachedAcrossTheApp()].filter(([, files]) => files.length > 1).map(([name, files]) => `${name} in ${files.join(' and ')}`);
  assert.deepEqual(twice, []);
});

test('no two steps in one guide point at the same control', () => {
  for (const [screen, steps] of Object.entries({ home: HOME_EXTRA_STEPS, ...SCREEN_GUIDES })) {
    const names = steps.map((step) => step.target);
    assert.equal(new Set(names).size, names.length, `${screen} lists a control twice`);
  }
});

test('every step has English and Hindi text, and says nothing about an "AI Guide"', () => {
  for (const [screen, steps] of Object.entries({ home: HOME_EXTRA_STEPS, ...SCREEN_GUIDES })) {
    for (const step of steps) {
      for (const language of ['en', 'hi'] as const) {
        const text = step.copy[language];
        assert.ok(text.title.trim() && text.body.trim(), `${screen} ${step.target} has no ${language} text`);
        assert.ok(!/\bAI guide\b/i.test(`${text.title} ${text.body}`), `${screen} ${step.target} calls Dharma Mitra the AI Guide`);
      }
    }
  }
});

// A screen calls `const guide = useScreenGuide({ screen: 'x', ... })` and must draw `{guide}`: forgetting the second half
// compiles, lints and passes every test that does not look for the guide, and the screen simply never shows it.
export type GuideUse = { screen: string; variable: string; drawn: boolean };

export function guideUses(source: string, fileName = 'file.tsx'): GuideUse[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const uses: GuideUse[] = [];
  const drawn = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isCallExpression(node.initializer)) {
      const call = node.initializer;
      if (ts.isIdentifier(call.expression) && call.expression.text === 'useScreenGuide') {
        const [options] = call.arguments;
        const screen =
          options && ts.isObjectLiteralExpression(options)
            ? options.properties.flatMap((property) =>
                ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === 'screen' && ts.isStringLiteralLike(property.initializer)
                  ? [property.initializer.text]
                  : [],
              )[0]
            : undefined;
        uses.push({ screen: screen ?? '?', variable: node.name.text, drawn: false });
      }
    }
    // {guide} as a JSX child.
    if (ts.isJsxExpression(node) && node.expression && ts.isIdentifier(node.expression) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) drawn.add(node.expression.text);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return uses.map((use) => ({ ...use, drawn: drawn.has(use.variable) }));
}

test('each screen that has a guide calls it with its own key and draws it, and every guide has one screen', () => {
  const byScreen = new Map<string, string[]>();
  for (const base of ['app', 'components']) {
    for (const path of sourceFiles(join(ROOT, base))) {
      const where = relative(ROOT, path);
      for (const use of guideUses(readFileSync(path, 'utf8'), where)) {
        assert.ok(use.drawn, `${where} calls useScreenGuide('${use.screen}') but never draws {${use.variable}}`);
        byScreen.set(use.screen, [...(byScreen.get(use.screen) ?? []), where]);
      }
    }
  }
  assert.deepEqual([...byScreen.keys()].sort(), Object.keys(SCREEN_GUIDES).sort(), 'a guide is defined that no screen mounts, or the other way round');
  for (const [screen, files] of byScreen) assert.equal(files.length, 1, `${screen} is mounted by ${files.join(' and ')}`);
});

test('the guide checker sees a guide that is drawn and one that is only computed', () => {
  const drawn = `const A = () => { const guide = useScreenGuide({ screen: 'japa', ready: true }); return <View>{guide}</View>; };`;
  assert.deepEqual(guideUses(drawn), [{ screen: 'japa', variable: 'guide', drawn: true }]);
  const forgotten = `const A = () => { const guide = useScreenGuide({ screen: 'tirtha', ready }); return <View /> };`;
  assert.deepEqual(guideUses(forgotten), [{ screen: 'tirtha', variable: 'guide', drawn: false }]);
  const fragment = `const A = () => { const guide = useScreenGuide({ screen: 'japa', ready }); return <><View />{guide}</>; };`;
  assert.deepEqual(guideUses(fragment), [{ screen: 'japa', variable: 'guide', drawn: true }]);
  // Passing it somewhere as an attribute is not drawing it.
  const attribute = `const A = () => { const guide = useScreenGuide({ screen: 'japa', ready }); return <View overlay={guide} />; };`;
  assert.deepEqual(guideUses(attribute), [{ screen: 'japa', variable: 'guide', drawn: false }]);
  assert.deepEqual(guideUses(`const A = () => { const x = other({ screen: 'japa' }); return <View>{x}</View> };`), []);
});

test('the checker finds a spread guideTarget and a Home ref, and ignores everything else', () => {
  const source = `const A = () => (<View {...guideTarget('japa.mantra')}><Text>{guideTarget(name)}</Text></View>);`;
  assert.deepEqual(attachedTargets(source, 'components/x.tsx'), ['japa.mantra']);
  const home = `const B = () => <Pressable ref={guideTargets.dharmVeer} />;`;
  assert.deepEqual(attachedTargets(home, join('app', '(tabs)', 'index.tsx')), ['home.dharmVeer']);
  assert.deepEqual(attachedTargets(home, 'components/other.tsx'), []);
});
