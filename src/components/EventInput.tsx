import { useState } from 'react';
import {
  TIME_BASED_EVENTS,
  validateEvent,
  formatValue,
  HAMR_LEVELS,
  getHamrShuttles,
  getMaxShuttlesInLevel,
  getHamrLevel,
} from '../scoring';
import type { KeyThresholds } from '../types';

export interface EventOption {
  value: string;
  label: string;
}

interface EventInputProps {
  sectionLabel: string;
  maxPts: number;
  options?: EventOption[];
  selectedType: string;
  onTypeChange?: (type: string) => void;
  value: number | null;
  onChange: (val: number | null) => void;
  placeholder?: string;
  thresholds?: KeyThresholds | null;
  valueType?: string;
  score?: number;
  walkPassFail?: { threshold: number; passed: boolean | null } | null;
  hamrLevel?: { level: number; shuttle: number; totalInLevel: number } | null;
  paceInfo?: { perMile: string } | null;
  exempt?: boolean;
  onToggleExempt?: () => void;
}

function TimeInput({
  value,
  onChange,
  hasError,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  hasError?: boolean;
}) {
  const [minsRaw, setMinsRaw] = useState(() => value !== null && value >= 0 ? String(Math.floor(value / 60)) : '');
  const [secsRaw, setSecsRaw] = useState(() => value !== null && value >= 0 ? String(value % 60).padStart(2, '0') : '');
  const [prevValue, setPrevValue] = useState(value);

  if (prevValue !== value) {
    setPrevValue(value);
    const isBlank = minsRaw.trim() === '' && secsRaw.trim() === '';
    const currentVal = isBlank
      ? null
      : (parseInt(minsRaw, 10) || 0) * 60 + (parseInt(secsRaw, 10) || 0);
    if (value !== currentVal) {
      if (value === null) {
        setMinsRaw('');
        setSecsRaw('');
      } else {
        setMinsRaw(String(Math.floor(value / 60)));
        setSecsRaw(String(value % 60).padStart(2, '0'));
      }
    }
  }

  const update = (m: string, s: string) => {
    if (m.trim() === '' && s.trim() === '') {
      onChange(null);
      return;
    }
    const mNum = parseInt(m, 10);
    const sNum = parseInt(s, 10);
    onChange((isNaN(mNum) ? 0 : mNum) * 60 + (isNaN(sNum) ? 0 : sNum));
  };

  return (
    <div className="time-input-group">
      <input
        type="number"
        min={0}
        value={minsRaw}
        className={hasError ? 'input-invalid' : undefined}
        aria-invalid={hasError}
        onChange={(e) => {
          setMinsRaw(e.target.value);
          update(e.target.value, secsRaw);
        }}
        aria-label="Minutes"
        placeholder="MM"
      />
      <span className="time-sep" aria-hidden="true">:</span>
      <input
        type="number"
        min={0}
        max={59}
        value={secsRaw}
        className={hasError ? 'input-invalid' : undefined}
        aria-invalid={hasError}
        onChange={(e) => {
          let val = e.target.value;
          if (val.length > 2) val = val.slice(-2);
          setSecsRaw(val);
          update(minsRaw, val);
        }}
        onBlur={() => {
          if (secsRaw !== '') setSecsRaw(secsRaw.padStart(2, '0'));
        }}
        aria-label="Seconds"
        placeholder="SS"
      />
    </div>
  );
}

function HamrDualInput({
  value,
  onChange,
  hasError,
}: {
  value: number | null;
  onChange: (val: number | null) => void;
  hasError?: boolean;
}) {
  const initialInfo = getHamrLevel(value);
  const [totalStr, setTotalStr] = useState(() => (value !== null ? String(value) : ''));
  const [currentLevel, setCurrentLevel] = useState<number>(initialInfo?.level ?? 1);
  const [currentShuttle, setCurrentShuttle] = useState<number>(initialInfo?.shuttle ?? 1);
  const [prevValue, setPrevValue] = useState(value);

  if (prevValue !== value) {
    setPrevValue(value);
    const parsed = totalStr.trim() === '' ? null : parseInt(totalStr, 10);
    const normalizedParsed = parsed !== null && !isNaN(parsed) ? parsed : null;
    if (value !== normalizedParsed) {
      setTotalStr(value !== null ? String(value) : '');
    }
    const info = getHamrLevel(value);
    if (info) {
      setCurrentLevel(info.level);
      setCurrentShuttle(info.shuttle);
    }
  }

  const handleTotalChange = (str: string) => {
    setTotalStr(str);
    if (str.trim() === '') {
      onChange(null);
      return;
    }
    const num = parseInt(str, 10);
    if (!isNaN(num)) {
      onChange(num);
      const info = getHamrLevel(num);
      if (info) {
        setCurrentLevel(info.level);
        setCurrentShuttle(info.shuttle);
      }
    } else {
      onChange(null);
    }
  };

  const handleLevelChange = (raw: string) => {
    if (raw === '') {
      setTotalStr('');
      onChange(null);
      return;
    }
    const lvl = Number(raw);
    setCurrentLevel(lvl);
    const maxInLvl = getMaxShuttlesInLevel(lvl);
    const shuttle = value !== null && value > 0 ? Math.min(currentShuttle, maxInLvl) : 1;
    setCurrentShuttle(shuttle);
    const total = getHamrShuttles(lvl, shuttle);
    setTotalStr(String(total));
    onChange(total);
  };

  const handleShuttleChange = (raw: string) => {
    if (raw === '') {
      setTotalStr('');
      onChange(null);
      return;
    }
    const shuttle = Number(raw);
    const lvl = value !== null && value > 0 ? currentLevel : 1;
    setCurrentLevel(lvl);
    setCurrentShuttle(shuttle);
    const total = getHamrShuttles(lvl, shuttle);
    setTotalStr(String(total));
    onChange(total);
  };

  const hasValidLevel = value !== null && value > 0;
  const maxInCurrentLvl = getMaxShuttlesInLevel(hasValidLevel ? currentLevel : 1);

  return (
    <div className="hamr-dual-input-container">
      <div className="hamr-dual-row">
        <div className="hamr-input-box">
          <label className="hamr-input-sublabel">Total Shuttles</label>
          <input
            type="number"
            min={1}
            max={200}
            value={totalStr}
            onChange={(e) => handleTotalChange(e.target.value)}
            placeholder="e.g. 50"
            className={`hamr-total-input${hasError ? ' input-invalid' : ''}`}
            aria-invalid={hasError}
            aria-label="Total HAMR Shuttles"
          />
        </div>

        <div className="hamr-sync-divider">
          <span className="hamr-sync-symbol">⇄</span>
          <span className="hamr-sync-text">OR</span>
        </div>

        <div className="hamr-input-box">
          <label className="hamr-input-sublabel">Level &amp; Shuttle</label>
          <div className="hamr-selectors-row">
            <select
              className={`hamr-select${hasError ? ' input-invalid' : ''}`}
              value={hasValidLevel ? currentLevel : ''}
              onChange={(e) => handleLevelChange(e.target.value)}
              aria-label="HAMR Level"
            >
              {!hasValidLevel && <option value="">Level</option>}
              {HAMR_LEVELS.map((lvl) => (
                <option key={lvl.level} value={lvl.level}>
                  Level {lvl.level}
                </option>
              ))}
            </select>
            <span className="hamr-separator">·</span>
            <select
              className={`hamr-select${hasError ? ' input-invalid' : ''}`}
              value={hasValidLevel ? currentShuttle : ''}
              onChange={(e) => handleShuttleChange(e.target.value)}
              aria-label="Shuttle in Level"
            >
              {!hasValidLevel && <option value="">Shuttle</option>}
              {Array.from({ length: maxInCurrentLvl }, (_, i) => i + 1).map((s) => (
                <option key={s} value={s}>
                  Shuttle {s} / {maxInCurrentLvl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function scoreColorClass(score: number, thresholds: KeyThresholds): string {
  if (score <= 0) return 'score-fail';
  if (score >= thresholds.max.pts)  return 'highlight-max';
  if (score >= thresholds.good.pts) return 'highlight-good';
  if (score >= thresholds.min.pts)  return 'highlight-min';
  return 'score-fail';
}

function scoreTierClass(score: number, thresholds: KeyThresholds): string {
  if (score <= 0) return 'tier-fail';
  if (score >= thresholds.max.pts)  return 'tier-max';
  if (score >= thresholds.good.pts) return 'tier-good';
  if (score >= thresholds.min.pts)  return 'tier-min';
  return 'tier-fail';
}

export function EventInput({
  sectionLabel,
  maxPts,
  options,
  selectedType,
  onTypeChange,
  value,
  onChange,
  placeholder,
  thresholds,
  valueType,
  score,
  walkPassFail,
  hamrLevel,
  paceInfo,
  exempt = false,
  onToggleExempt,
}: EventInputProps) {
  const [rawInput, setRawInput] = useState(() => (value !== null ? String(value) : ''));
  const [prevValue, setPrevValue] = useState(value);

  if (prevValue !== value) {
    setPrevValue(value);
    const parsed = rawInput.trim() === '' ? null : Number(rawInput);
    const normalizedParsed = parsed !== null && !isNaN(parsed) ? parsed : null;
    if (value !== normalizedParsed) {
      setRawInput(value !== null ? String(value) : '');
    }
  }

  const timeBased = TIME_BASED_EVENTS.includes(selectedType);
  const error = exempt ? null : validateEvent(selectedType, value, exempt);
  const labelId = `label-${sectionLabel.toLowerCase().replace(/\W+/g, '-')}`;

  return (
    <div className="form-group">
      <div className="exempt-header">
        <label id={labelId}>
          {sectionLabel} ({maxPts} PTS){exempt && <span className="exempt-badge" style={{ marginLeft: '0.5rem' }}>Exempt</span>}
        </label>
        {onToggleExempt && (
          <label className={`exempt-toggle ${exempt ? 'active' : ''}`}>
            <input type="checkbox" checked={exempt} onChange={onToggleExempt} />
            Exempt
          </label>
        )}
      </div>

      <div className={`exempt-section-body ${exempt ? 'collapsed' : 'expanded'}`}>

      {options && options.length > 1 && (
        <div className="toggle-group toggle-group-mb" role="group" aria-labelledby={labelId}>
          {options.map((opt) => (
            <button
              key={opt.value}
              className={`toggle-btn ${selectedType === opt.value ? 'active' : ''}`}
              onClick={() => onTypeChange?.(opt.value)}
              aria-pressed={selectedType === opt.value}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {timeBased ? (
        <TimeInput key={selectedType} value={value} onChange={onChange} hasError={!!error} />
      ) : selectedType === 'hamr' ? (
        <HamrDualInput key="hamr-dual" value={value} onChange={onChange} hasError={!!error} />
      ) : (
        <input
          type="number"
          placeholder={placeholder ?? 'Enter value'}
          value={rawInput}
          className={error ? 'input-invalid' : undefined}
          onChange={(e) => {
            const str = e.target.value;
            setRawInput(str);
            if (str.trim() === '') {
              onChange(null);
            } else {
              const num = Number(str);
              onChange(isNaN(num) ? null : num);
            }
          }}
          aria-label={placeholder}
          aria-invalid={!!error}
          step={selectedType === 'whtr' ? '0.01' : '1'}
        />
      )}

      {error && (
        <p className="input-error" role="alert">
          {error}
        </p>
      )}

      {thresholds && valueType && (
        <div className="threshold-hint">
          {(
            [
              { key: 'max',  label: 'Max',  cls: 'tier-max',  color: 'highlight-max',  data: thresholds.max  },
              { key: 'good', label: 'Good', cls: 'tier-good', color: 'highlight-good', data: thresholds.good },
              { key: 'min',  label: 'Pass', cls: 'tier-min',  color: 'highlight-min',  data: thresholds.min  },
            ] as const
          ).map(({ key, label, cls, color, data }) => (
            <div key={key} className={`threshold-item ${cls}`}>
              <span className="threshold-label">{label}</span>
              <span className={`threshold-val ${color}`}>
                {thresholds.isLowerBetter ? '≤' : '≥'} {formatValue(data.val, valueType)}
              </span>
              <span className="threshold-pts">{data.pts} pts</span>
            </div>
          ))}

          {score !== undefined && (
            <div className={`threshold-item threshold-item-you ${scoreTierClass(score, thresholds)}`}>
              <span className="threshold-label">You</span>
              <span className={`threshold-val ${scoreColorClass(score, thresholds)}`}>
                {`${score} pts`}
              </span>
            </div>
          )}
        </div>
      )}

      {walkPassFail && (
        <div className="threshold-hint">
          <div className="threshold-item tier-min">
            <span className="threshold-label">Pass</span>
            <span className="threshold-val highlight-min">
              ≤ {formatValue(walkPassFail.threshold, 'walk')}
            </span>
          </div>
          <div className={`threshold-item threshold-item-you ${walkPassFail.passed === true ? 'tier-max' : 'tier-fail'}`}>
            <span className="threshold-label">You</span>
            <span className={`threshold-val ${walkPassFail.passed === true ? 'highlight-max' : 'score-fail'}`}>
              {walkPassFail.passed === null ? 'Required' : walkPassFail.passed ? 'PASS' : 'FAIL'}
            </span>
          </div>
        </div>
      )}

      {hamrLevel && selectedType !== 'hamr' && (
        <div className="hamr-level-badge">
          <span className="hamr-level-label">HAMR Level</span>
          <span className="hamr-level-value">
            {hamrLevel.level <= HAMR_LEVELS.length
              ? `${hamrLevel.level} — Shuttle ${hamrLevel.shuttle} / ${hamrLevel.totalInLevel}`
              : `${hamrLevel.level}+`}
          </span>
        </div>
      )}

      {paceInfo && (
        <div className="pace-info">
          <span className="pace-label">Suggested Pace</span>
          <span className="pace-item">{paceInfo.perMile}<span className="pace-unit">/mi</span></span>
        </div>
      )}
      </div>{/* end exempt-section-body */}
    </div>
  );
}
