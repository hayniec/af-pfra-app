import { describe, it, expect } from 'vitest';
import rawScoringData from './scoringData.json';
import type { ScoringTable } from './types';
import {
  AGE_GROUPS,
  TABLE_MAP,
  REQUIRED_VALUE_MESSAGE,
  getColIdx,
  calculateScore,
  evaluateAssessment,
  getKeyThresholds,
  getValueForScore,
  formatValue,
  validateEvent,
  getWalkBracket,
  getWalkThreshold,
  getHamrLevel,
  getHamrShuttles,
  getMaxShuttlesInLevel,
} from './scoring';
import { DEFAULT_EXEMPTIONS } from './types';

const scoringData = rawScoringData as ScoringTable[];
const getTable = (id: number) => scoringData.find(t => t.id === id)!;

// ---- getColIdx ----

describe('getColIdx', () => {
  it('returns 0 for male under-25', () => {
    expect(getColIdx('<25', 'male')).toBe(0);
  });

  it('returns 1 for female under-25', () => {
    expect(getColIdx('<25', 'female')).toBe(1);
  });

  it('returns correct index for 30-34 male (age group index 2)', () => {
    expect(getColIdx('30-34', 'male')).toBe(4);
  });

  it('returns correct index for 30-34 female', () => {
    expect(getColIdx('30-34', 'female')).toBe(5);
  });

  it('returns correct index for last age group 60+ female', () => {
    const lastIdx = AGE_GROUPS.length - 1; // 8
    expect(getColIdx('60+', 'female')).toBe(lastIdx * 2 + 1);
  });

  it('clamps to 0 for unknown age group', () => {
    expect(getColIdx('unknown', 'male')).toBe(0);
  });
});


// ---- formatValue ----

describe('formatValue', () => {
  it('formats seconds as MM:SS for run', () => {
    expect(formatValue(805, 'run')).toBe('13:25');
  });

  it('formats seconds as MM:SS for plank', () => {
    expect(formatValue(185, 'plank')).toBe('3:05');
  });

  it('pads single-digit seconds with leading zero', () => {
    expect(formatValue(840, 'run')).toBe('14:00');
  });

  it('formats WHtR to 2 decimal places', () => {
    expect(formatValue(0.5, 'whtr')).toBe('0.50');
  });

  it('formats rep-based events as plain string', () => {
    expect(formatValue(42, 'pushup')).toBe('42');
  });
});

// ---- calculateScore (WHtR — isLowerBetter) ----

describe('calculateScore — WHtR (lower is better)', () => {
  const table = getTable(TABLE_MAP.whtr);
  const colIdx = getColIdx('<25', 'male'); // 0

  it('returns 20 pts for WHtR of 0.49 (max threshold)', () => {
    expect(calculateScore(table, colIdx, 0.49)).toBe(20);
  });

  it('returns 19 pts for WHtR of 0.50', () => {
    expect(calculateScore(table, colIdx, 0.50)).toBe(19);
  });

  it('returns 0 pts for WHtR above the worst threshold', () => {
    expect(calculateScore(table, colIdx, 0.99)).toBe(0);
  });

  it('returns 20 pts for WHtR well below max threshold', () => {
    expect(calculateScore(table, colIdx, 0.30)).toBe(20);
  });

  it('returns 0 pts (not max) when WHtR is blank, 0, negative, or NaN', () => {
    expect(calculateScore(table, colIdx, 0)).toBe(0);
    expect(calculateScore(table, colIdx, null)).toBe(0);
    expect(calculateScore(table, colIdx, undefined)).toBe(0);
    expect(calculateScore(table, colIdx, -0.45)).toBe(0);
    expect(calculateScore(table, colIdx, Number.NaN)).toBe(0);
  });
});

// ---- calculateScore (Push-ups — higher is better) ----

// ---- calculateScore (Push-ups — higher is better) ----

describe('calculateScore — push-ups (higher is better)', () => {
  const table = getTable(TABLE_MAP.pushup);
  const colIdxMaleUnder25 = getColIdx('<25', 'male');
  const colIdxFemaleUnder25 = getColIdx('<25', 'female');

  it('returns 0 pts for 0 reps', () => {
    expect(calculateScore(table, colIdxMaleUnder25, 0)).toBe(0);
  });

  it('returns 15.0 pts for 67 reps (male, <25)', () => {
    expect(calculateScore(table, colIdxMaleUnder25, 67)).toBe(15.0);
  });

  it('returns 2.5 pts for 30 reps (male, <25)', () => {
    expect(calculateScore(table, colIdxMaleUnder25, 30)).toBe(2.5);
  });

  it('returns 0 pts for 29 reps (male, <25)', () => {
    expect(calculateScore(table, colIdxMaleUnder25, 29)).toBe(0);
  });

  it('returns 15.0 pts for 50 reps (female, <25)', () => {
    expect(calculateScore(table, colIdxFemaleUnder25, 50)).toBe(15.0);
  });

  it('returns 2.5 pts for 15 reps (female, <25)', () => {
    expect(calculateScore(table, colIdxFemaleUnder25, 15)).toBe(2.5);
  });
});

describe('calculateScore — Forearm Plank', () => {
  const table = getTable(TABLE_MAP.plank);
  const colIdxFemale30 = getColIdx('30-34', 'female');

  it('returns 15.0 pts for 3:25 (205 seconds) (female, 30-34)', () => {
    expect(calculateScore(table, colIdxFemale30, 205)).toBe(15.0);
  });

  it('returns 2.5 pts for 1:20 (80 seconds) (female, 30-34)', () => {
    expect(calculateScore(table, colIdxFemale30, 80)).toBe(2.5);
  });
});

describe('calculateScore — 2 Mile Run', () => {
  const table = getTable(TABLE_MAP.run);
  const colIdxMale30 = getColIdx('30-34', 'male');

  it('returns 50.0 pts for 13:42 (822 seconds) (male, 30-34)', () => {
    expect(calculateScore(table, colIdxMale30, 822)).toBe(50.0);
  });

  it('returns 35.0 pts for 20:44 (1244 seconds) (male, 30-34)', () => {
    expect(calculateScore(table, colIdxMale30, 1244)).toBe(35.0);
  });

  it('returns 0 pts (not max) when run time is blank, 0, negative, or NaN', () => {
    expect(calculateScore(table, colIdxMale30, 0)).toBe(0);
    expect(calculateScore(table, colIdxMale30, null)).toBe(0);
    expect(calculateScore(table, colIdxMale30, undefined)).toBe(0);
    expect(calculateScore(table, colIdxMale30, -60)).toBe(0);
    expect(calculateScore(table, colIdxMale30, Number.NaN)).toBe(0);
  });
});

describe('calculateScore — 20m HAMR', () => {
  const table = getTable(TABLE_MAP.hamr);
  const colIdxFemale40 = getColIdx('40-44', 'female');

  it('returns 50.0 pts for 59 shuttles (female, 40-44)', () => {
    expect(calculateScore(table, colIdxFemale40, 59)).toBe(50.0);
  });

  it('returns 35.0 pts for 17 shuttles (female, 40-44)', () => {
    expect(calculateScore(table, colIdxFemale40, 17)).toBe(35.0);
  });
});

// ---- getKeyThresholds ----

describe('getKeyThresholds', () => {
  const table = getTable(TABLE_MAP.whtr);
  const colIdx = getColIdx('<25', 'male');

  it('returns non-null result for valid table', () => {
    expect(getKeyThresholds(table, colIdx)).not.toBeNull();
  });

  it('max.pts >= good.pts >= min.pts', () => {
    const t = getKeyThresholds(table, colIdx)!;
    expect(t.max.pts).toBeGreaterThanOrEqual(t.good.pts);
    expect(t.good.pts).toBeGreaterThanOrEqual(t.min.pts);
  });

  it('isLowerBetter is true for WHtR', () => {
    expect(getKeyThresholds(table, colIdx)!.isLowerBetter).toBe(true);
  });

  it('isLowerBetter is false for push-ups', () => {
    const pushupTable = getTable(TABLE_MAP.pushup);
    expect(getKeyThresholds(pushupTable, colIdx)!.isLowerBetter).toBe(false);
  });

  it('max.val <= min.val for lower-is-better events', () => {
    const t = getKeyThresholds(table, colIdx)!;
    expect(t.max.val).toBeLessThanOrEqual(t.min.val);
  });

  it('max.val >= min.val for higher-is-better events', () => {
    const pushupTable = getTable(TABLE_MAP.pushup);
    const t = getKeyThresholds(pushupTable, colIdx)!;
    expect(t.max.val).toBeGreaterThanOrEqual(t.min.val);
  });
});

// ---- validateEvent ----

describe('validateEvent', () => {
  it('returns null for valid WHtR', () => {
    expect(validateEvent('whtr', 0.50)).toBeNull();
  });

  it('returns error for WHtR too high', () => {
    expect(validateEvent('whtr', 0.99)).not.toBeNull();
  });

  it('returns error for WHtR too low', () => {
    expect(validateEvent('whtr', 0.10)).not.toBeNull();
  });

  it('returns null when value is 0 (not yet entered)', () => {
    expect(validateEvent('pushup', 0)).toBeNull();
  });

  it('returns null for valid rep count', () => {
    expect(validateEvent('pushup', 50)).toBeNull();
  });

  it('returns error for rep count over max', () => {
    expect(validateEvent('pushup', 500)).not.toBeNull();
  });

  it('includes formatted times in error message for time-based events', () => {
    const err = validateEvent('run', 100);
    expect(err).toContain(':');
  });

  it('requires a value or Exempt when score is blank (null/undefined) and not exempt', () => {
    expect(validateEvent('run', null)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('hamr', null)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('walk', null)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('pushup', null)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('situp', undefined)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('plank', null)).toBe(REQUIRED_VALUE_MESSAGE);
    expect(validateEvent('whtr', null)).toBe(REQUIRED_VALUE_MESSAGE);
  });

  it('allows blank value when exempt is true', () => {
    expect(validateEvent('run', null, true)).toBeNull();
    expect(validateEvent('walk', null, true)).toBeNull();
    expect(validateEvent('pushup', null, true)).toBeNull();
    expect(validateEvent('whtr', null, true)).toBeNull();
  });

  it('flags 0 seconds as out of range for run and walk', () => {
    expect(validateEvent('run', 0)).toContain(':');
    expect(validateEvent('walk', 0)).toContain(':');
  });
});

// ---- evaluateAssessment (blank / missing / zero / exempt behavior) ----

describe('evaluateAssessment — blank and missing score handling', () => {
  const fullPassingInput = {
    exemptions: DEFAULT_EXEMPTIONS,
    cardioType: 'run',
    strengthType: 'pushup',
    coreType: 'situp',
    whtrValue: 0.48,
    cardioValue: 840,
    strengthValue: 50,
    coreValue: 50,
    whtrScore: 20,
    cardioScore: 45,
    strengthScore: 15,
    coreScore: 15,
    walkPassed: null,
  };

  it('passes and allows saving when all non-exempt scores are entered validly', () => {
    const res = evaluateAssessment(fullPassingInput);
    expect(res.totalScore).toBe(95);
    expect(res.missingComponents).toEqual([]);
    expect(res.invalidComponents).toEqual([]);
    expect(res.isPass).toBe(true);
    expect(res.canSave).toBe(true);
  });

  it('treats blank WHtR as 0 pts and blocks pass/save unless exempt', () => {
    const res = evaluateAssessment({
      ...fullPassingInput,
      whtrValue: null,
      whtrScore: 0,
    });
    expect(res.earnedPts).toBe(75);
    expect(res.totalScore).toBe(75);
    expect(res.missingComponents).toEqual(['whtr']);
    expect(res.isPass).toBe(false);
    expect(res.canSave).toBe(false);

    const exemptRes = evaluateAssessment({
      ...fullPassingInput,
      exemptions: { ...DEFAULT_EXEMPTIONS, whtr: true },
      whtrValue: null,
      whtrScore: 0,
    });
    expect(exemptRes.missingComponents).toEqual([]);
    expect(exemptRes.totalScore).toBe(93.8);
    expect(exemptRes.isPass).toBe(true);
    expect(exemptRes.canSave).toBe(true);
  });

  it('treats blank Run as 0 pts and requires a number or Exempt', () => {
    const res = evaluateAssessment({
      ...fullPassingInput,
      cardioValue: null,
      cardioScore: 0,
    });
    expect(res.earnedPts).toBe(50);
    expect(res.totalScore).toBe(50);
    expect(res.missingComponents).toEqual(['cardio']);
    expect(res.isPass).toBe(false);
    expect(res.canSave).toBe(false);

    const exemptRes = evaluateAssessment({
      ...fullPassingInput,
      exemptions: { ...DEFAULT_EXEMPTIONS, cardio: true },
      cardioValue: null,
      cardioScore: 0,
    });
    expect(exemptRes.missingComponents).toEqual([]);
    expect(exemptRes.totalScore).toBe(100);
    expect(exemptRes.isPass).toBe(true);
    expect(exemptRes.canSave).toBe(true);
  });

  it('distinguishes blank reps (cannot save) from explicit 0 reps (0 pts, can save)', () => {
    const blankStrength = evaluateAssessment({
      ...fullPassingInput,
      strengthValue: null,
      strengthScore: 0,
    });
    expect(blankStrength.missingComponents).toEqual(['strength']);
    expect(blankStrength.isPass).toBe(false);
    expect(blankStrength.canSave).toBe(false);

    const zeroStrength = evaluateAssessment({
      ...fullPassingInput,
      strengthValue: 0,
      strengthScore: 0,
    });
    expect(zeroStrength.missingComponents).toEqual([]);
    expect(zeroStrength.invalidComponents).toEqual([]);
    expect(zeroStrength.earnedPts).toBe(80);
    expect(zeroStrength.strengthPass).toBe(false);
    expect(zeroStrength.isPass).toBe(false);
    expect(zeroStrength.canSave).toBe(true);
  });

  it('blocks saving when Walk is selected and blank unless exempt', () => {
    const blankWalk = evaluateAssessment({
      ...fullPassingInput,
      cardioType: 'walk',
      cardioValue: null,
      cardioScore: 0,
      walkPassed: null,
    });
    expect(blankWalk.missingComponents).toEqual(['cardio']);
    expect(blankWalk.isPass).toBe(false);
    expect(blankWalk.canSave).toBe(false);
  });

  it('blocks saving when any component has an invalid value', () => {
    const invalidRun = evaluateAssessment({
      ...fullPassingInput,
      cardioValue: 100,
      cardioScore: 50,
    });
    expect(invalidRun.invalidComponents).toEqual(['cardio']);
    expect(invalidRun.isPass).toBe(false);
    expect(invalidRun.canSave).toBe(false);

    const invalidWhtr = evaluateAssessment({
      ...fullPassingInput,
      whtrValue: null,
      whtrScore: 0,
      whtrInvalid: true,
    });
    expect(invalidWhtr.invalidComponents).toEqual(['whtr']);
    expect(invalidWhtr.missingComponents).toEqual([]);
    expect(invalidWhtr.isPass).toBe(false);
    expect(invalidWhtr.canSave).toBe(false);
  });
});

// ---- getValueForScore ----

describe('getValueForScore', () => {
  const tables = rawScoringData as ScoringTable[];
  const runTable = tables.find(t => t.id === TABLE_MAP.run)!;
  const whtrTable = tables.find(t => t.id === TABLE_MAP.whtr)!;
  const col = getColIdx('<25', 'male');

  it('returns null when targetPts exceeds all available scores', () => {
    expect(getValueForScore(runTable, col, 999)).toBeNull();
  });

  it('returns a value for a valid target pts', () => {
    const val = getValueForScore(runTable, col, 1);
    expect(val).not.toBeNull();
    expect(typeof val).toBe('number');
  });

  it('returns a lower (easier) value for a lower target pts', () => {
    const high = getValueForScore(runTable, col, 40)!; // run: lower=better, high pts = faster
    const low  = getValueForScore(runTable, col, 10)!;
    // run is isLowerBetter — to score MORE points you need a lower (faster) time
    expect(high).toBeLessThan(low);
  });

  it('works for isLowerBetter=false events (WHTR: lower ratio = more pts)', () => {
    const highPts = getValueForScore(whtrTable, col, 18)!;
    const lowPts  = getValueForScore(whtrTable, col, 5)!;
    // WHTR is isLowerBetter — higher pts require a lower (better) ratio
    expect(highPts).toBeLessThan(lowPts);
  });
});

// ---- getWalkBracket ----

describe('getWalkBracket', () => {
  it('maps <25 and 25-29 to <30', () => {
    expect(getWalkBracket('<25')).toBe('<30');
    expect(getWalkBracket('25-29')).toBe('<30');
  });

  it('maps 30-34 and 35-39 to 30-39', () => {
    expect(getWalkBracket('30-34')).toBe('30-39');
    expect(getWalkBracket('35-39')).toBe('30-39');
  });

  it('maps 40-44 and 45-49 to 40-49', () => {
    expect(getWalkBracket('40-44')).toBe('40-49');
    expect(getWalkBracket('45-49')).toBe('40-49');
  });

  it('maps 50-54 and 55-59 to 50-59', () => {
    expect(getWalkBracket('50-54')).toBe('50-59');
    expect(getWalkBracket('55-59')).toBe('50-59');
  });

  it('maps 60+ to 60+', () => {
    expect(getWalkBracket('60+')).toBe('60+');
  });
});

// ---- getWalkThreshold ----

describe('getWalkThreshold', () => {
  it('returns male threshold for <25 male', () => {
    expect(getWalkThreshold('<25', 'male')).toBe(976);
  });

  it('returns female threshold for <25 female', () => {
    expect(getWalkThreshold('<25', 'female')).toBe(1042);
  });

  it('female threshold is always higher than male for same bracket', () => {
    const brackets = ['<25', '30-34', '40-44', '50-54', '60+'];
    for (const ag of brackets) {
      expect(getWalkThreshold(ag, 'female')).toBeGreaterThan(getWalkThreshold(ag, 'male'));
    }
  });

  it('returns higher threshold for older age groups (male)', () => {
    expect(getWalkThreshold('60+', 'male')).toBeGreaterThan(getWalkThreshold('<25', 'male'));
  });
});

// ---- getHamrLevel ----

describe('getHamrLevel', () => {
  it('returns null for 0 shuttles', () => {
    expect(getHamrLevel(0)).toBeNull();
  });

  it('returns level 1, shuttle 1 for 1 shuttle', () => {
    const result = getHamrLevel(1);
    expect(result).not.toBeNull();
    expect(result!.level).toBe(1);
    expect(result!.shuttle).toBe(1);
  });

  it('returns level 1, last shuttle for 7 shuttles', () => {
    const result = getHamrLevel(7)!;
    expect(result.level).toBe(1);
    expect(result.shuttle).toBe(7);
    expect(result.totalInLevel).toBe(7);
  });

  it('returns level 2 for 8 shuttles', () => {
    expect(getHamrLevel(8)!.level).toBe(2);
  });

  it('returns level 6, shuttle 1 for 42 shuttles', () => {
    const result = getHamrLevel(42)!;
    expect(result.level).toBe(6);
    expect(result.shuttle).toBe(1);
  });

  it('returns level 15 for 155 shuttles', () => {
    expect(getHamrLevel(155)!.level).toBe(15);
  });

  it('returns level 16 for shuttles beyond level 15', () => {
    expect(getHamrLevel(200)!.level).toBe(16);
  });
});

describe('getHamrShuttles & 2-way conversion', () => {
  it('converts level 1, shuttle 1 to 1 total shuttle', () => {
    expect(getHamrShuttles(1, 1)).toBe(1);
  });

  it('converts level 1, shuttle 7 to 7 total shuttles', () => {
    expect(getHamrShuttles(1, 7)).toBe(7);
  });

  it('converts level 2, shuttle 1 to 8 total shuttles', () => {
    expect(getHamrShuttles(2, 1)).toBe(8);
  });

  it('converts level 6, shuttle 9 to 50 total shuttles', () => {
    expect(getHamrShuttles(6, 9)).toBe(50);
  });

  it('converts level 15, shuttle 13 to 155 total shuttles', () => {
    expect(getHamrShuttles(15, 13)).toBe(155);
  });

  it('is a perfect roundtrip with getHamrLevel for all levels and shuttles', () => {
    for (let shuttles = 1; shuttles <= 155; shuttles++) {
      const lvlInfo = getHamrLevel(shuttles)!;
      const convertedBack = getHamrShuttles(lvlInfo.level, lvlInfo.shuttle);
      expect(convertedBack).toBe(shuttles);
    }
  });

  it('returns max shuttles per level correctly', () => {
    expect(getMaxShuttlesInLevel(1)).toBe(7);
    expect(getMaxShuttlesInLevel(2)).toBe(8);
    expect(getMaxShuttlesInLevel(6)).toBe(9);
    expect(getMaxShuttlesInLevel(15)).toBe(13);
  });
});

