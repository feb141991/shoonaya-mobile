import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const screen = readFileSync(new URL('../app/kul.tsx', import.meta.url), 'utf8');
// The Vansh view and its two selected-member cards were split out of the screen (AGENTS.md section 32); the assertions
// below read the file that now holds each piece, with the same patterns as before.
const vanshView = readFileSync(new URL('../components/kul/KulVanshView.tsx', import.meta.url), 'utf8');
const floatingCard = readFileSync(new URL('../components/kul/KulFloatingMemberCard.tsx', import.meta.url), 'utf8');
const inlineCard = readFileSync(new URL('../components/kul/KulInlineMemberCard.tsx', import.meta.url), 'utf8');
const lineageModal = readFileSync(new URL('../components/kul/KulLineageModal.tsx', import.meta.url), 'utf8');
const canvas = readFileSync(new URL('../components/kul/VanshGraphCanvas.tsx', import.meta.url), 'utf8');
const chauparStatus = readFileSync(new URL('../lib/chaupar/README.md', import.meta.url), 'utf8');
const selectedMemberCards = [floatingCard, inlineCard];
const pieces = [screen, vanshView, floatingCard, inlineCard, lineageModal];

describe('KUL family tree interaction contract', () => {
  it('uses one normalized tree model for canvas and list rendering', () => {
    assert.match(screen, /const familyTreeLayout = useMemo\(\s*\(\) => computeVanshLayout/);
    assert.match(vanshView, /<VanshGraphCanvas\s+layout=\{familyTreeLayout\}/);
    assert.match(vanshView, /familyTreeLayout\.nodes\.map\(\(node\)/);
    assert.match(vanshView, /const parentName = node\.resolvedParentId/);
    assert.match(vanshView, /Generation \{node\.generation\}/);
  });

  it('allows selecting a list row and exposes the same selected-member guardian actions', () => {
    assert.match(vanshView, /accessibilityState=\{\{ selected \}\}/);
    assert.match(vanshView, /onPress=\{\(\) => setSelectedFamilyMemberId\(/);
    assert.match(vanshView, /\{selectedFamilyMember \? \(/);
    for (const card of selectedMemberCards) {
      assert.match(card, /accessibilityLabel=\{`Edit \$\{selectedFamilyMember\.name\}`\}/);
      assert.match(card, /accessibilityLabel=\{`Remove \$\{selectedFamilyMember\.name\} from family tree`\}/);
      assert.match(card, /minHeight: MIN_TOUCH_TARGET/);
      assert.match(card, /accessibilityLabel=\{`Clear selection for \$\{selectedFamilyMember\.name\}`\}/);
    }
    assert.match(vanshView, /const selectedHeritageLabel = formatVanshHeritageLabel\(kul\?\.lineage\)/);
  });

  it('wires canvas selection to the inspection card with a non-blocking themed ring', () => {
    assert.match(vanshView, /selectedMemberId=\{selectedFamilyMemberId\}/);
    assert.match(vanshView, /onSelectMember=\{\(member\) => \{\s*setKinshipTip\(null\);\s*setSelectedFamilyMemberId/);
    assert.match(canvas, /accessibilityState=\{\{ selected: isSelected \}\}/);
    assert.match(canvas, /pointerEvents="none"\s*style=\{\[styles\.selectionRing, \{ borderColor: theme\.brand \}\]\}/);
  });

  it('keeps the Suvarna treatment theme-token driven', () => {
    assert.doesNotMatch(canvas, /rgba\(|COLORS\.brandGold/);
    for (const piece of pieces) assert.doesNotMatch(piece, /rgba\(|COLORS\.brandGold/);
    assert.match(canvas, /backgroundColor: theme\.brandSoft/);
    for (const card of selectedMemberCards) assert.match(card, /shadowColor: theme\.brand/);
  });

  it('fits the canvas from measured dimensions and keeps it centered around the controls dock', () => {
    assert.match(canvas, /computeVansh3DLayout\(/);
    assert.match(canvas, /onLayout=\{\(event\) =>/);
    assert.match(canvas, /alignItems: 'center'/);
    assert.match(canvas, /justifyContent: 'center'/);
    assert.match(canvas, /paddingBottom: 72/);
  });

  it('keeps Chaupar clearly out of the authentic/player-ready feature scope', () => {
    assert.match(chauparStatus, /not yet a playable or release-ready Chaupar feature/);
    assert.match(chauparStatus, /has not been reviewed against a named ruleset/);
    assert.match(chauparStatus, /Do not describe the implementation as an authentic or complete rules engine/);
  });
});
