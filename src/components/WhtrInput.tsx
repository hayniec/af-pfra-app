import { useState, useEffect } from 'react';
import { formatValue } from '../scoring';
import type { KeyThresholds } from '../types';

interface WhtrInputProps {
  onChange: (ratio: number | null) => void;
  onInvalidChange?: (invalid: boolean) => void;
  thresholds?: KeyThresholds | null;
  score?: number;
  heightValue?: number | null;
  onHeightChange?: (height: number | null) => void;
  waistValue?: number | null;
  onWaistChange?: (waist: number | null) => void;
  exempt?: boolean;
  onToggleExempt?: () => void;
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

export function WhtrInput({
  onChange,
  onInvalidChange,
  thresholds,
  score,
  heightValue,
  onHeightChange,
  waistValue,
  onWaistChange,
  exempt = false,
  onToggleExempt,
}: WhtrInputProps) {
  const [heightRaw, setHeightRaw] = useState(heightValue ? String(heightValue) : '');
  const [waistRaw, setWaistRaw] = useState(waistValue ? String(waistValue) : '');
  const [prevHeightValue, setPrevHeightValue] = useState(heightValue);
  const [prevWaistValue, setPrevWaistValue] = useState(waistValue);

  if (prevHeightValue !== heightValue) {
    setPrevHeightValue(heightValue);
    if (heightValue !== undefined) {
      const parsed = parseFloat(heightRaw);
      if (heightValue !== null) {
        if (parsed !== heightValue) setHeightRaw(String(heightValue));
      } else if (Number.isFinite(parsed) && parsed > 0) {
        setHeightRaw('');
      }
    }
  }

  if (prevWaistValue !== waistValue) {
    setPrevWaistValue(waistValue);
    if (waistValue !== undefined) {
      const parsed = parseFloat(waistRaw);
      if (waistValue !== null) {
        if (parsed !== waistValue) setWaistRaw(String(waistValue));
      } else if (Number.isFinite(parsed) && parsed > 0) {
        setWaistRaw('');
      }
    }
  }

  const heightTrim   = heightRaw.trim();
  const waistTrim    = waistRaw.trim();
  const heightParsed = heightTrim === '' ? null : parseFloat(heightTrim);
  const waistParsed  = waistTrim === '' ? null : parseFloat(waistTrim);

  const heightValid   = heightParsed !== null && Number.isFinite(heightParsed) && heightParsed > 0;
  const waistValid    = waistParsed !== null && Number.isFinite(waistParsed) && waistParsed > 0;
  const heightInvalid = heightTrim !== '' && !heightValid;
  const waistInvalid  = waistTrim !== '' && !waistValid;

  const hasValues    = heightValid && waistValid;
  const ratio        = hasValues ? waistParsed / heightParsed : null;
  const ratioInvalid = ratio !== null && ratio >= 1.0;
  const isInvalid    = heightInvalid || waistInvalid || ratioInvalid;

  let error: string | null = null;
  if (!exempt) {
    if (heightInvalid) {
      error = 'Height must be greater than 0';
    } else if (waistInvalid) {
      error = 'Waist must be greater than 0';
    } else if (ratioInvalid) {
      error = 'Waist must be less than height';
    } else if (!heightValid && !waistValid) {
      error = 'Enter height and waist or check Exempt';
    } else if (!heightValid) {
      error = 'Enter height or check Exempt';
    } else if (!waistValid) {
      error = 'Enter waist or check Exempt';
    }
  }

  useEffect(() => {
    onChange(isInvalid ? null : ratio);
    onInvalidChange?.(isInvalid);
  }, [ratio, isInvalid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleHeightInput = (val: string) => {
    setHeightRaw(val);
    const num = parseFloat(val);
    if (onHeightChange) {
      onHeightChange(!isNaN(num) && num > 0 ? num : null);
    }
  };

  const handleWaistInput = (val: string) => {
    setWaistRaw(val);
    const num = parseFloat(val);
    if (onWaistChange) {
      onWaistChange(!isNaN(num) && num > 0 ? num : null);
    }
  };

  const heightHasError = !exempt && (!heightValid || ratioInvalid);
  const waistHasError  = !exempt && (!waistValid || ratioInvalid);

  return (
    <div className="form-group">
      <div className="exempt-header">
        <label>Waist-to-Height Ratio (20 PTS){exempt && <span className="exempt-badge" style={{ marginLeft: '0.5rem' }}>Exempt</span>}</label>
        {onToggleExempt && (
          <label className={`exempt-toggle ${exempt ? 'active' : ''}`}>
            <input type="checkbox" checked={exempt} onChange={onToggleExempt} />
            Exempt
          </label>
        )}
      </div>

      <div className={`exempt-section-body ${exempt ? 'collapsed' : 'expanded'}`}>
      <div className="input-row" style={{ marginTop: '0.5rem' }}>
        <div className="form-group">
          <label htmlFor="whtr-height">Height (inches)</label>
          <input
            id="whtr-height"
            type="number"
            min={0}
            step="0.5"
            placeholder="e.g. 70"
            value={heightRaw}
            className={heightHasError ? 'input-invalid' : undefined}
            aria-invalid={heightHasError}
            onChange={(e) => handleHeightInput(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="whtr-waist">Waist (inches)</label>
          <input
            id="whtr-waist"
            type="number"
            min={0}
            step="0.5"
            placeholder="e.g. 34"
            value={waistRaw}
            className={waistHasError ? 'input-invalid' : undefined}
            aria-invalid={waistHasError}
            onChange={(e) => handleWaistInput(e.target.value)}
          />
        </div>
      </div>


      {error && (
        <p className="input-error" role="alert">{error}</p>
      )}

      {hasValues && !isInvalid && ratio !== null && (
        <p className="whtr-ratio-display">
          Ratio: <span className="whtr-ratio-value">{ratio.toFixed(3)}</span>
        </p>
      )}

      {thresholds && (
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
                ≤ {formatValue(data.val, 'whtr')}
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
      </div>{/* end exempt-section-body */}
    </div>
  );
}
