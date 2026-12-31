import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';

import ts from 'typescript';

// AGENTS.md section 66. Every route file in app/ is classified by how wide its content may grow, and the classification is read back
// from the code, not taken on trust: a screen that says `reading` here has to draw a reading column, and one that draws no column
// has to say why in this table. A new screen fails until it is placed, which is the point: before this, 51 screens had a 760-point
// cap from `Screen`, a handful handled width alone, and 20 had no rule at all, so on an iPad some pages ran 1,000 points wide and
// some sat in 136-point margins with nothing to say which was meant.
//
// What counts as a column, read from the syntax tree: a `<Screen>` (its width prop, `fullscreen`, or the `reading` default), a
// `<ContentColumn>`, a `columnStyle('...')` call, or a `<ReaderShell>` (which bounds its own text, checked below). Not covered, and
// not claimed: that a column looks right on a device, in landscape, or on Android.

type Class = 'reading' | 'wide' | 'full';
type Entry = { widths: Class | Class[]; why?: string } | { notAScreen: string };

export function widthsUsedBy(source: string, fileName = 'file.tsx', elementWidths: Record<string, Class[]> = { ReaderShell: ['reading'] }): Set<Class | 'dynamic'> {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = new Set<Class | 'dynamic'>();
  const classes = new Set<string>(['reading', 'wide', 'full']);

  const literal = (node: ts.Node | undefined): string | undefined => {
    if (!node) return undefined;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isJsxExpression(node) && node.expression) return literal(node.expression);
    return undefined;
  };
  const attrOf = (opening: ts.JsxOpeningLikeElement, name: string) =>
    opening.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === name);
  const addClass = (value: string | undefined) => found.add(value !== undefined && classes.has(value) ? (value as Class) : 'dynamic');

  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const name = opening.tagName.getText(file);
      if (name === 'Screen' || name === 'ContentColumn') {
        const fullscreen = attrOf(opening, 'fullscreen');
        const width = attrOf(opening, 'width');
        if (fullscreen) {
          // `fullscreen` alone is full; `fullscreen={cond}` is full in one state and the screen's width in the other (Japa).
          const bare = fullscreen.initializer === undefined || (ts.isJsxExpression(fullscreen.initializer) && fullscreen.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword);
          found.add('full');
          if (!bare) addClass(width ? literal(width.initializer) : 'reading');
        } else addClass(width ? literal(width.initializer) : 'reading');
      } else if (elementWidths[name]) elementWidths[name].forEach((w) => found.add(w));
    }
    if (ts.isCallExpression(node) && node.expression.getText(file) === 'columnStyle') addClass(literal(node.arguments[0]));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === 'graphify-out' || entry === 'node_modules') return [];
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return routeFiles(path);
    return /\.tsx?$/.test(path) ? [path] : [];
  });
}

const FULL_BLEED_HERO = 'The hero picture and backdrop paint edge to edge by design; bounding them would redesign the screen (AGENTS.md section 8).';
const SETTINGS_ALIAS = 'Renders settings/detail-screen, which is classified below.';

// Every file under app/. A screen lists the class or classes it draws; a screen with no column must say why.
export const ROUTES: Record<string, Entry> = {
  '_layout.tsx': { notAScreen: 'The root layout.' },
  '(tabs)/_layout.tsx': { notAScreen: 'The tab navigator.' },
  '+native-intent.tsx': { notAScreen: 'Rewrites a system link before routing.' },
  'index.tsx': { notAScreen: 'Redirects to the tabs.' },
  'bhakti/mala.tsx': { notAScreen: 'Redirects to Japa.' },
  'settings/about.tsx': { notAScreen: SETTINGS_ALIAS },
  'settings/account.tsx': { notAScreen: SETTINGS_ALIAS },
  'settings/appearance.tsx': { notAScreen: SETTINGS_ALIAS },
  'settings/notifications.tsx': { notAScreen: SETTINGS_ALIAS },
  'settings/privacy.tsx': { notAScreen: SETTINGS_ALIAS },

  // Text, forms and lists: one reading column. `Screen` draws it by default.
  '(auth)/login.tsx': { widths: 'reading' },
  '+not-found.tsx': { widths: 'reading' },
  'auth/callback.tsx': { widths: 'reading' },
  '(tabs)/bhakti.tsx': { widths: 'reading', why: 'Its header picture also widens past the column on its own (columnMargin).' },
  '(tabs)/mandali.tsx': { widths: 'reading' },
  '(tabs)/pathshala.tsx': { widths: 'reading' },
  '(tabs)/profile.tsx': { widths: 'reading' },
  '(tabs)/tirtha.tsx': { widths: 'reading' },
  'bhakti/browse.tsx': { widths: 'reading' },
  'bhakti/insights.tsx': { widths: 'reading' },
  'bhakti/katha.tsx': { widths: 'reading' },
  'bhakti/zen.tsx': { widths: 'reading' },
  'dharm-veer.tsx': { widths: 'reading' },
  'dyuta.tsx': { widths: 'reading' },
  'festival-quiz/[definitionKey].tsx': { widths: 'reading' },
  'japa-insights.tsx': { widths: 'reading' },
  'kul.tsx': { widths: 'reading' },
  'kul/join.tsx': { widths: 'reading' },
  'kundali.tsx': { widths: 'reading' },
  'kundali/[id].tsx': { widths: 'reading' },
  'live-darshan.tsx': { widths: 'reading' },
  'mantras.tsx': { widths: 'reading' },
  'mood.tsx': { widths: 'reading' },
  'my-progress.tsx': { widths: 'reading' },
  'my-progress/ledger.tsx': { widths: 'reading' },
  'my-progress/mood.tsx': { widths: 'reading' },
  'my-progress/shields.tsx': { widths: 'reading' },
  'name-story.tsx': { widths: 'reading' },
  'nitya-ashrama.tsx': { widths: 'reading' },
  'nitya-dincharya.tsx': { widths: 'reading' },
  'nitya-karma.tsx': { widths: 'reading' },
  'nitya-plans.tsx': { widths: 'reading' },
  'pathshala/[pathId].tsx': { widths: 'reading' },
  'pathshala/insights.tsx': { widths: 'reading' },
  'pathshala/saved.tsx': { widths: 'reading' },
  'play.tsx': { widths: 'reading' },
  'profile/[id].tsx': { widths: 'reading' },
  'quiz.tsx': { widths: 'reading' },
  'rashiphala.tsx': { widths: 'reading' },
  'sankalpa.tsx': { widths: 'reading' },
  'seva.tsx': { widths: 'reading' },
  'settings.tsx': { widths: 'reading' },
  'settings/detail-screen.tsx': { widths: 'reading' },
  'settings/email.tsx': { widths: 'reading' },
  'settings/personal-details.tsx': { widths: 'reading' },
  'settings/personalisation.tsx': { widths: 'reading' },
  'shloka.tsx': { widths: 'reading' },
  'vrat.tsx': { widths: 'reading' },
  // Reader pages: the paper runs edge to edge and the text keeps one column (ReaderShell).
  'bhakti/katha/[id].tsx': { widths: 'reading' },
  'bhakti/stotram/[id].tsx': { widths: 'reading' },
  'dharm-veer/[id].tsx': { widths: 'reading' },
  'festival/[slug].tsx': { widths: 'reading' },
  'mela/[slug].tsx': { widths: 'reading' },
  'vrat/[slug].tsx': { widths: 'reading' },
  // Screens that were edge to edge and are now one reading column.
  'notifications.tsx': { widths: 'reading' },
  'ai-chat.tsx': { widths: 'reading' },
  'kul/sanskara.tsx': { widths: 'reading' },
  'pathshala/[pathId]/[lessonId].tsx': { widths: 'reading' },

  // Built to use the room.
  'solar-day.tsx': { widths: 'wide' },

  // Paint edge to edge; some are a column in one state.
  '(auth)/onboarding.tsx': { widths: 'full' },
  '(tabs)/japa.tsx': { widths: ['full', 'reading'], why: 'The practice view is a full-screen canvas; the launcher is a reading column.' },

  // Draw no column of their own, on purpose. Each says why; a new one needs a reason a reviewer accepts.
  '(tabs)/index.tsx': { widths: 'full', why: `Home. ${FULL_BLEED_HERO}` },
  'panchang.tsx': { widths: 'full', why: `Panchang. The sky hero and its sections run edge to edge. ${FULL_BLEED_HERO}` },
  'yatra/[id].tsx': { widths: 'full', why: 'A circuit map drawn on a canvas.' },
  'lineage/[id].tsx': { widths: 'full', why: 'A lineage tree drawn on a canvas.' },
  'sanctuary-preparing.tsx': { widths: 'full', why: 'A full-screen preparation scene shown once after sign-up.' },
  'solar-bench.tsx': { widths: 'full', why: 'A developer benchmark for the sky scene; development builds only.' },
};

const APP = join(__dirname, '..', 'app');
const ROOT = join(__dirname, '..');

test('the checker reads a column from a Screen, a ContentColumn, columnStyle and a reader shell', () => {
  assert.deepEqual([...widthsUsedBy('const A = () => <Screen><Text/></Screen>;')], ['reading']);
  assert.deepEqual([...widthsUsedBy('const A = () => <Screen width="wide" />;')], ['wide']);
  assert.deepEqual([...widthsUsedBy('const A = () => <Screen fullscreen />;')], ['full']);
  assert.deepEqual([...widthsUsedBy("const A = () => <ContentColumn width={'wide'}><X/></ContentColumn>;")], ['wide']);
  assert.deepEqual([...widthsUsedBy("const s = { ...columnStyle('reading'), flex: 1 };")], ['reading']);
  assert.deepEqual([...widthsUsedBy('const A = () => <ReaderShell title="x" />;')], ['reading']);
  assert.deepEqual([...widthsUsedBy('const A = () => <View><Text/></View>;')], []);
});

test('the checker reads a screen that is full in one state and a column in the other', () => {
  const both = widthsUsedBy("const A = () => <Screen fullscreen={screen === 'practice'} />;");
  assert.deepEqual([...both].sort(), ['full', 'reading']);
  const bothWide = widthsUsedBy("const A = () => <Screen width=\"wide\" fullscreen={x} />;");
  assert.deepEqual([...bothWide].sort(), ['full', 'wide']);
});

test('a width that is not a name, or not a known one, is reported as dynamic and not guessed', () => {
  assert.deepEqual([...widthsUsedBy('const A = () => <Screen width={size} />;')], ['dynamic']);
  assert.deepEqual([...widthsUsedBy("const A = () => <Screen width=\"huge\" />;")], ['dynamic']);
  assert.deepEqual([...widthsUsedBy('const s = columnStyle(size);')], ['dynamic']);
});

test('the reader shell draws the reading column it is trusted for', () => {
  const source = readFileSync(join(ROOT, 'components/reader/ReaderShell.tsx'), 'utf8');
  assert.deepEqual([...widthsUsedBy(source, 'ReaderShell.tsx', {})], ['reading']);
});

test('every file under app/ is classified, and nothing classified is missing', () => {
  const onDisk = routeFiles(APP).map((p) => relative(APP, p)).sort();
  assert.deepEqual(onDisk.filter((f) => !(f in ROUTES)), [], 'Add each of these to ROUTES in __tests__/screen-widths.test.ts with the width it draws (AGENTS.md section 66).');
  assert.deepEqual(Object.keys(ROUTES).filter((f) => !onDisk.includes(f)), [], 'These entries name a file that no longer exists: delete them.');
});

test('each screen draws exactly the width or widths it is classified as, and a screen with no column says why', () => {
  const wrong: string[] = [];
  for (const [file, entry] of Object.entries(ROUTES)) {
    const used = widthsUsedBy(readFileSync(join(APP, file), 'utf8'), file);
    if ('notAScreen' in entry) {
      if (!entry.notAScreen) wrong.push(`${file}: a file that is not a screen says why`);
      if (used.size > 0) wrong.push(`${file}: listed as not a screen but draws ${[...used].join(', ')}`);
      continue;
    }
    const want = new Set(Array.isArray(entry.widths) ? entry.widths : [entry.widths]);
    if (used.has('dynamic')) wrong.push(`${file}: a width that is not a plain name cannot be checked`);
    const noColumn = used.size === 0;
    if (noColumn) {
      // Draws none: it may only be classified full, and only with a reason.
      if (!(want.size === 1 && want.has('full'))) wrong.push(`${file}: draws no column, so it is full (and says why), not ${[...want].join(', ')}`);
      else if (!entry.why) wrong.push(`${file}: draws no column and gives no reason`);
    } else if (used.size !== want.size || [...used].some((w) => !want.has(w as Class))) {
      wrong.push(`${file}: classified ${[...want].join(' + ')} but draws ${[...used].join(' + ')}`);
    }
  }
  assert.deepEqual(wrong, []);
});
