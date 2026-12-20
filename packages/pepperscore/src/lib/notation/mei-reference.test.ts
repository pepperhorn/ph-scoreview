import { describe, expect, it } from 'vitest';
import { buildViewMei } from './mei-view';
import type { SpellingSpec } from './mei-spelling';

const mei = '<score><scoreDef><staffGrp><staffDef n="1"/><staffDef n="2"/></staffGrp></scoreDef><section>'
  + '<measure n="1"><staff n="1"/><staff n="2"/></measure>'
  + '<scoreDef><staffGrp><staffDef n="1"><keySig sig="4s"/></staffDef></staffGrp></scoreDef>'
  + '<measure n="2"><staff n="1"/><staff n="2"/></measure></section></score>';
const reference = { staff: 3, layers: ['<mRest/>', '<mRest/>'] };
const spelling: SpellingSpec = {
  interval: '', semitones: 0, concert: false, flip: false,
  staves: { '1': { profile: 'neutral', moved: false, keys: [[0, 1, 'major'], [1, 4, 'major']] } },
  reference: { sourceStaff: '1', clef: 'treble' },
};

describe('reference staff key boundaries', () => {
  it('puts the reference key beside a visible anchor’s change', () => {
    const result = buildViewMei(mei, { breakEvery: 0, hiddenStaves: [], chordSymbols: true, reference, spelling });
    expect(result).toContain('<scoreDef><staffGrp><staffDef n="1"><keySig sig="4s"/></staffDef>'
      + '<staffDef n="3"><keySig sig="4s"/></staffDef></staffGrp></scoreDef><measure n="2">');
    expect(result).not.toContain('<layer n="1"><keySig');
  });

  it('keeps a boundary definition when pruning hides the anchor and its change', () => {
    const result = buildViewMei(mei, { breakEvery: 0, hiddenStaves: ['1'], chordSymbols: true, reference, spelling });
    expect(result).toContain('</measure><scoreDef><staffGrp><staffDef n="3"><keySig sig="4s"/></staffDef></staffGrp></scoreDef><measure n="2">');
    expect(result).not.toContain('<staffDef n="1"');
    expect(result).not.toContain('<layer n="1"><keySig');
  });
});
