import { useEffect, useMemo, useState } from 'react';
import { COMPOSITION_EXAMPLES, copyExample } from '../../composition/examples';
import { decisionAtBeat, generateComposition } from '../../composition/composer';
import { compositionPlayer, type CompositionPlaybackState } from '../../composition/CompositionPlayer';
import { exportCompositionBundle } from '../../composition/compositionExport';
import { audioEngine } from '../../engine/audio/AudioEngine';
import { usePatchStore } from '../../store/patch.store';
import type {
  CandidateTransition,
  CanonDecision,
  CompositionPlan,
  CompositionSpec,
  CompositionStyle,
  MusicalConstraint,
  MusicalMode,
  OperationalInvariant,
  TransformationKind,
} from '../../types/composition';
import { CanonSideView } from './CanonSideView';
import { CanonTransverseView } from './CanonTransverseView';
import { useVisualPresentationState, VISUAL_DAMPING_MS } from './useVisualPresentationState';

type ViewMode = 'both' | 'transverse' | 'side';

const TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function ComposerWorkspace() {
  const patchId = usePatchStore((state) => state.patch.id);
  const attachment = usePatchStore((state) => state.patch.composition);
  const setComposition = usePatchStore((state) => state.setComposition);

  const initialSpec = attachment?.spec ?? copyExample(COMPOSITION_EXAMPLES[0]!);
  const initialPlan = isCurrentPlan(attachment?.plan) ? attachment.plan : generateComposition(initialSpec, attachment?.overrides ?? {});
  const [spec, setSpec] = useState<CompositionSpec>(initialSpec);
  const [plan, setPlan] = useState<CompositionPlan>(initialPlan);
  const [overrides, setOverrides] = useState<Record<string, TransformationKind>>(attachment?.overrides ?? {});
  const [playback, setPlayback] = useState<CompositionPlaybackState>(compositionPlayer.state);
  const [inspectBeat, setInspectBeat] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('both');
  const [selectedDecisionId, setSelectedDecisionId] = useState<string | null>(null);
  const [draftChanged, setDraftChanged] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [notice, setNotice] = useState('Choose an example or shape the brief, then generate a deterministic score.');

  useEffect(() => {
    const listener = (state: CompositionPlaybackState) => setPlayback(state);
    compositionPlayer.addListener(listener);
    return () => {
      compositionPlayer.removeListener(listener);
      compositionPlayer.stop();
      audioEngine.cancelMasterRecording();
    };
  }, []);

  useEffect(() => {
    compositionPlayer.stop();
    audioEngine.cancelMasterRecording();
    const loadedAttachment = usePatchStore.getState().patch.composition;
    if (loadedAttachment?.plan) {
      const needsPlanUpgrade = !isCurrentPlan(loadedAttachment.plan)
        || !Array.isArray(loadedAttachment.spec.invariants)
        || !Array.isArray(loadedAttachment.plan.spec.invariants);
      const loadedPlan = needsPlanUpgrade
        ? generateComposition(loadedAttachment.spec, loadedAttachment.overrides)
        : loadedAttachment.plan;
      setSpec(loadedPlan.spec);
      setPlan(loadedPlan);
      setOverrides(loadedAttachment.overrides);
    } else {
      const example = copyExample(COMPOSITION_EXAMPLES[0]!);
      setSpec(example);
      setPlan(generateComposition(example));
      setOverrides({});
    }
    setInspectBeat(0);
    setDraftChanged(false);
  }, [patchId]); // A newly loaded patch may carry its own composition attachment.

  const displayBeat = playback.isPlaying ? playback.currentBeat : inspectBeat;
  const currentState = useVisualPresentationState(plan, displayBeat, playback.isPlaying);
  const activeDecision = useMemo(() => {
    return plan.decisions.find((decision) => decision.id === selectedDecisionId)
      ?? decisionAtBeat(plan, displayBeat);
  }, [plan, selectedDecisionId, displayBeat]);
  const durationSeconds = plan.durationBeats * 60 / plan.spec.bpm;
  const voiceCount = new Set(plan.events.map((event) => event.voice)).size;

  const updateSpec = <Key extends keyof CompositionSpec>(key: Key, value: CompositionSpec[Key]) => {
    setSpec((current) => ({ ...current, [key]: value }));
    setDraftChanged(true);
  };

  const commitPlan = (nextSpec: CompositionSpec, nextOverrides: Record<string, TransformationKind>) => {
    compositionPlayer.stop();
    audioEngine.cancelMasterRecording();
    const nextPlan = generateComposition(nextSpec, nextOverrides);
    setSpec(nextPlan.spec);
    setPlan(nextPlan);
    setOverrides(nextOverrides);
    setInspectBeat(0);
    setSelectedDecisionId(nextPlan.decisions[0]?.id ?? null);
    setDraftChanged(false);
    setComposition({
      schemaVersion: 'm8str0.composition.v1',
      spec: nextPlan.spec,
      plan: nextPlan,
      overrides: nextOverrides,
    });
    setNotice(`Generated ${nextPlan.spec.title}: ${nextPlan.events.length} scheduled events with ${nextPlan.decisions.length} governed transitions.`);
  };

  const handleExample = (id: string) => {
    const example = COMPOSITION_EXAMPLES.find((entry) => entry.id === id);
    if (!example) return;
    commitPlan(copyExample(example), {});
  };

  const handleNewVariation = () => {
    const nextSpec = { ...spec, seed: `${spec.id}-${Math.random().toString(36).slice(2, 8)}` };
    commitPlan(nextSpec, {});
  };

  const handleCandidate = (decision: CanonDecision, candidate: CandidateTransition) => {
    const nextOverrides = { ...overrides, [decision.id]: candidate.transformation };
    commitPlan(spec, nextOverrides);
    setSelectedDecisionId(decision.id);
    setInspectBeat(decision.atBeat);
    setNotice(`Override applied at ${decision.sectionLabel}: ${candidate.label}. The complete downstream trajectory was regenerated.`);
  };

  const handlePlay = async () => {
    try {
      await compositionPlayer.play(plan, inspectBeat >= plan.durationBeats - 0.05 ? 0 : inspectBeat);
      setNotice('Playing through M8str0’s master audio and analyser chain.');
    } catch (error) {
      setNotice(`Playback could not start: ${(error as Error).message}`);
    }
  };

  const handleStop = () => {
    compositionPlayer.stop();
    audioEngine.cancelMasterRecording();
    setNotice(isRecording ? 'WAV capture stopped before completion.' : 'Playback stopped at the current inspection position.');
  };

  const handleExport = () => {
    const result = exportCompositionBundle(plan);
    setNotice(`Exported ${result.jsonFileName} and ${result.midiFileName} with ${result.noteCount} MIDI notes across ${result.trackCount} voices.`);
  };

  const handleRecord = async () => {
    if (isRecording) return;
    setIsRecording(true);
    setNotice(`Capturing ${formatTime(durationSeconds)} of master audio in real time…`);
    try {
      await compositionPlayer.play(plan, 0);
      const result = await audioEngine.recordMasterLoop({
        bars: plan.spec.bars,
        bpm: plan.spec.bpm,
        beatsPerBar: plan.spec.beatsPerBar,
        startAtTime: compositionPlayer.scheduledStartTime,
        tailSeconds: 0.8,
        fileStem: plan.spec.title,
      });
      downloadBlob(result.fileName, result.blob);
      const peakDb = result.peak > 0 ? 20 * Math.log10(result.peak) : -Infinity;
      setNotice(`Saved ${result.fileName} · peak ${Number.isFinite(peakDb) ? peakDb.toFixed(1) : '-∞'} dBFS · ${result.clippedSamples} clipped samples.`);
    } catch (error) {
      setNotice((error as Error).message === 'Recording cancelled'
        ? 'WAV capture stopped before completion.'
        : `WAV capture failed: ${(error as Error).message}`);
    } finally {
      setIsRecording(false);
    }
  };

  const handleSeek = (beat: number) => {
    if (playback.isPlaying) compositionPlayer.stop();
    setInspectBeat(beat);
    const decision = decisionAtBeat(plan, beat);
    if (decision) setSelectedDecisionId(decision.id);
  };

  return (
    <main className="composer-workspace">
      <section className="composer-hero">
        <div className="composer-hero-copy">
          <span className="eyebrow">CANON COMPOSER · GOAL → CANDIDATES → VIABLE TRAJECTORY → SOUND</span>
          <h1>{plan.spec.title}</h1>
          <p>{plan.spec.goal}</p>
        </div>
        <div className="composer-summary">
          <SummaryStat value={`${plan.spec.bpm}`} label="BPM" />
          <SummaryStat value={`${plan.spec.bars}`} label="BARS" />
          <SummaryStat value={formatTime(durationSeconds)} label="DURATION" />
          <SummaryStat value={`${voiceCount}`} label="VOICES" />
        </div>
      </section>

      <section className="composer-control-deck">
        <div className="control-group example-group">
          <label htmlFor="composer-example">Song library</label>
          <select id="composer-example" value={COMPOSITION_EXAMPLES.some((entry) => entry.id === spec.id) ? spec.id : ''} onChange={(event) => handleExample(event.target.value)}>
            <option value="" disabled>Custom composition</option>
            {COMPOSITION_EXAMPLES.map((example) => (
              <option key={example.id} value={example.id}>{example.title} · {example.tonic} {example.mode}</option>
            ))}
          </select>
        </div>

        <Control label="Title">
          <input value={spec.title} onChange={(event) => updateSpec('title', event.target.value)} />
        </Control>
        <Control label="Tonic">
          <select value={spec.tonic} onChange={(event) => updateSpec('tonic', event.target.value)}>
            {TONICS.map((tonic) => <option key={tonic}>{tonic}</option>)}
          </select>
        </Control>
        <Control label="Mode">
          <select value={spec.mode} onChange={(event) => updateSpec('mode', event.target.value as MusicalMode)}>
            <option value="major">Major</option><option value="minor">Minor</option><option value="dorian">Dorian</option>
          </select>
        </Control>
        <Control label="Character">
          <select value={spec.style} onChange={(event) => updateSpec('style', event.target.value as CompositionStyle)}>
            <option value="cinematic">Cinematic</option><option value="pulse">Pulse</option><option value="ambient">Ambient</option><option value="nocturne">Nocturne</option>
          </select>
        </Control>
        <Control label="Tempo">
          <input type="number" min="40" max="180" value={spec.bpm} onChange={(event) => updateSpec('bpm', Number(event.target.value))} />
        </Control>
        <Control label="Bars">
          <input type="number" min="4" max="64" value={spec.bars} onChange={(event) => updateSpec('bars', Number(event.target.value))} />
        </Control>
        <Control label="Seed">
          <input value={spec.seed} onChange={(event) => updateSpec('seed', event.target.value)} />
        </Control>

        <div className="composer-actions">
          <button className="primary-action" onClick={() => commitPlan(spec, overrides)}>{draftChanged ? 'Generate changes' : 'Regenerate'}</button>
          <button onClick={handleNewVariation}>New variation</button>
        </div>
      </section>

      <section className="composer-brief">
        <label>
          <span>Preserved musical goal</span>
          <textarea value={spec.goal} onChange={(event) => updateSpec('goal', event.target.value)} rows={2} />
        </label>
        <label>
          <span>Invariants · one per line</span>
          <textarea
            value={(spec.invariants ?? []).join('\n')}
            onChange={(event) => updateSpec('invariants', event.target.value.split('\n').filter(Boolean))}
            rows={2}
          />
        </label>
        <div className="brief-form">
          <span>Form trajectory</span>
          <div>{spec.form.map((section, index) => <b key={`${section}-${index}`}>{section}<i style={{ height: `${Math.max(16, (spec.energyArc[index] ?? 0.5) * 34)}px` }} /></b>)}</div>
        </div>
      </section>

      <section className="composer-transport" aria-label="Composition playback">
        <button className="transport-play" onClick={handlePlay} disabled={playback.isPlaying || isRecording}>▶ Play</button>
        <button onClick={handleStop} disabled={!playback.isPlaying && !isRecording}>■ Stop</button>
        <div className="transport-position">
          <span>{formatBeat(displayBeat, plan.spec.beatsPerBar)}</span>
          <input
            aria-label="Composition playhead"
            type="range" min="0" max={plan.durationBeats} step="0.05" value={Math.min(displayBeat, plan.durationBeats)}
            onChange={(event) => handleSeek(Number(event.target.value))}
          />
          <span>{formatTime(durationSeconds)}</span>
        </div>
        <div className="composer-output-actions" aria-label="Composition output">
          <button onClick={handleExport}>⇩ Plan + MIDI</button>
          <button className={isRecording ? 'recording' : ''} onClick={handleRecord} disabled={isRecording}>● {isRecording ? 'Recording…' : 'Capture WAV'}</button>
        </div>
        <div className="view-switcher" aria-label="CANON view orientation">
          {(['both', 'transverse', 'side'] as ViewMode[]).map((view) => (
            <button key={view} className={viewMode === view ? 'active' : ''} onClick={() => setViewMode(view)}>
              {view === 'both' ? 'Split view' : view === 'transverse' ? 'Transverse' : 'Side'}
            </button>
          ))}
        </div>
      </section>

      <div className={viewMode === 'both' ? 'canon-views split' : 'canon-views'}>
        {(viewMode === 'both' || viewMode === 'transverse') && <CanonTransverseView plan={plan} beat={displayBeat} state={currentState} />}
        {(viewMode === 'both' || viewMode === 'side') && <CanonSideView plan={plan} beat={displayBeat} state={currentState} onSeek={handleSeek} />}
      </div>

      <section className="composer-bottom-grid">
        <div className="composer-card decision-card">
          <header className="composer-card-header">
            <div><span className="eyebrow">CANDIDATE FUTURES</span><h2>Why this transition?</h2></div>
            <div className="decision-tabs">
              {plan.decisions.map((decision) => (
                <button
                  key={decision.id}
                  className={activeDecision?.id === decision.id ? 'active' : ''}
                  onClick={() => { setSelectedDecisionId(decision.id); handleSeek(decision.atBeat); }}
                >{decision.sectionLabel}</button>
              ))}
            </div>
          </header>
          {activeDecision ? (
            <>
              <p className="trajectory-goal">{activeDecision.trajectoryGoal}</p>
              <div className="candidate-grid">
                {activeDecision.candidates.map((candidate) => (
                  <CandidateCard
                    key={candidate.id}
                    candidate={candidate}
                    constraints={plan.constraints}
                    invariants={plan.invariants}
                    onChoose={() => handleCandidate(activeDecision, candidate)}
                  />
                ))}
              </div>
            </>
          ) : <p className="empty-copy">The opening establishes the invariant set; candidate governance begins at the next section.</p>}
        </div>

        <aside className="composer-card inspector-card">
          <span className="eyebrow">PRESENTATION SLICE x̂(t)</span>
          <h2>{currentState.sectionLabel} · {currentState.chord}</h2>
          <p className="presentation-note">
            Canonical samples {currentState.presentation.fromBeat.toFixed(1)} → {currentState.presentation.toBeat.toFixed(1)} beats · {VISUAL_DAMPING_MS}ms visual damping
          </p>
          <div className="state-inspector-grid">
            <StateDatum label="Energy" value={currentState.energy} />
            <StateDatum label="Density" value={currentState.density} />
            <StateDatum label="Spectrum" value={currentState.spectralWidth} />
            <StateDatum label="Tension" value={currentState.tension} />
            <StateDatum label="Motif" value={currentState.motifSimilarity} />
            <StateDatum label="Headroom" value={currentState.metrics.headroom} />
            <StateDatum label="Mismatch Γ" value={currentState.metrics.mismatchGradient} />
            <StateDatum label="Pressure Π" value={currentState.metrics.pressure} />
          </div>
          <div className="state-context-strip">
            <span><b>H</b> {currentState.history.motifRecurrenceCount} recalls · {currentState.history.barsSinceMotifRecall.toFixed(1)} bars since reference</span>
            <span><b>K</b> {currentState.constraintEvaluations.filter((item) => item.active && item.status === 'satisfied').length}/{currentState.constraintEvaluations.filter((item) => item.active).length} active boundaries clear</span>
          </div>
          <details className="inspector-details">
            <summary>History H · path dependence</summary>
            <ul>{currentState.history.summary.map((item) => <li key={item}>{item}</li>)}</ul>
            <div className="history-facts">
              <span>density trend <b>{signedPercent(currentState.history.densityTrend)}</b></span>
              <span>tension trend <b>{signedPercent(currentState.history.tensionTrend)}</b></span>
              <span>unresolved tension <b>{percent(currentState.history.unresolvedTension)}</b></span>
              <span>register persistence <b>{percent(currentState.history.registerPersistence)}</b></span>
            </div>
          </details>
          <details className="inspector-details">
            <summary>Invariant set · constraint set K</summary>
            <div className="invariant-list">
              {currentState.invariantEvaluations.map((evaluation) => {
                const invariant = plan.invariants.find((item) => item.id === evaluation.invariantId);
                return (
                  <div key={evaluation.invariantId} className={`status-${evaluation.status}`}>
                    <i />
                    <span><b>{invariant?.label ?? evaluation.invariantId}</b><small>{evaluation.note}</small></span>
                    <strong>{evaluation.status}</strong>
                  </div>
                );
              })}
            </div>
            <div className="constraint-list">
              {currentState.constraintEvaluations.filter((evaluation) => evaluation.active).map((evaluation) => (
                <div key={evaluation.constraintId} className={`status-${evaluation.status}`}>
                  <span>{plan.constraints.find((item) => item.id === evaluation.constraintId)?.label ?? evaluation.constraintId}</span>
                  <strong>{evaluation.currentValue === undefined ? 'structural' : percent(evaluation.currentValue)} · {evaluation.targetLabel}</strong>
                </div>
              ))}
            </div>
          </details>
          <details className="inspector-details">
            <summary>Projection observability L<sub>P</sub></summary>
            <p className="projection-intro">Each view preserves different evidence. L<sub>P</sub> is an educational omission proxy, not a universal information score.</p>
            <div className="projection-list">
              {plan.observability.map((projection) => (
                <div key={projection.id}>
                  <span>{projection.label}</span>
                  <strong>{projection.lossEstimate === undefined ? 'qualitative' : `~${Math.round(projection.lossEstimate * 100)}% omitted`}</strong>
                  <small>{projection.caveat}</small>
                </div>
              ))}
            </div>
          </details>
          <div className="form-strip">
            {plan.sections.map((section) => (
              <button key={section.id} style={{ borderColor: `var(--composer-section-${section.visualIndex % 6})` }} onClick={() => handleSeek(section.startBeat)}>
                <b>{section.label}</b><span>{section.transformation}</span>
              </button>
            ))}
          </div>
          <p className="notice" role="status">{notice}</p>
        </aside>
      </section>
    </main>
  );
}

function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="control-group"><span>{label}</span>{children}</label>;
}

function SummaryStat({ value, label }: { value: string; label: string }) {
  return <div><strong>{value}</strong><span>{label}</span></div>;
}

function CandidateCard({
  candidate, constraints, invariants, onChoose,
}: {
  candidate: CandidateTransition;
  constraints: MusicalConstraint[];
  invariants: OperationalInvariant[];
  onChoose: () => void;
}) {
  const hardInvalid = candidate.constraintEvaluations.some((evaluation) => evaluation.hardViolation);
  return (
    <article className={`${candidate.selected ? 'candidate-card selected' : 'candidate-card'}${hardInvalid ? ' hard-invalid' : ''}`}>
      <div className="candidate-title"><div><span>{candidate.transformation}</span><h3>{candidate.label}</h3></div><strong>{Math.round(candidate.score * 100)}</strong></div>
      <p>{candidate.description}</p>
      <FutureCone candidate={candidate} />
      <div className="candidate-metrics">
        <MiniMetric label="Cₓ" value={candidate.metrics.coherence} />
        <MiniMetric label="Aₛ" value={candidate.metrics.accessibleFutures} />
        <MiniMetric label="Ωᵥ" value={candidate.metrics.headroom} />
        <MiniMetric label="Π" value={candidate.metrics.pressure} />
        <MiniMetric label="Γ" value={candidate.metrics.mismatchGradient} />
      </div>
      <details className="candidate-details">
        <summary>Inspect musical change and K</summary>
        <DetailGroup label="What changes" items={candidate.changed} />
        <DetailGroup label="Why proposed" items={candidate.rationale} />
        <div className="candidate-invariants">
          <b>Invariant effects</b>
          {candidate.invariantEffects.map((effect) => (
            <span key={effect.invariantId} className={`status-${effect.status}`}>
              {invariants.find((item) => item.id === effect.invariantId)?.label ?? effect.invariantId}
              <i>{effect.status}</i>
            </span>
          ))}
        </div>
        <div className="candidate-constraints">
          <b>Constraint proximity</b>
          {candidate.constraintEvaluations.filter((evaluation) => evaluation.active && evaluation.status !== 'satisfied').map((evaluation) => (
            <span key={evaluation.constraintId} className={`status-${evaluation.status}`}>
              {constraints.find((item) => item.id === evaluation.constraintId)?.label ?? evaluation.constraintId}
              <i>{evaluation.currentValue === undefined ? 'structural' : percent(evaluation.currentValue)} · {evaluation.targetLabel}</i>
            </span>
          ))}
          {candidate.constraintEvaluations.every((evaluation) => !evaluation.active || evaluation.status === 'satisfied') && <em>All active boundaries have clear margin.</em>}
        </div>
        <div className="metric-deltas">
          <b>Change from current state</b>
          <span>Cₓ {signedPercent(candidate.metricDeltas.coherence)}</span>
          <span>Aₛ {signedPercent(candidate.metricDeltas.accessibleFutures)}</span>
          <span>Ωᵥ {signedPercent(candidate.metricDeltas.headroom)}</span>
          <span>Π {signedPercent(candidate.metricDeltas.pressure)}</span>
          <span>Γ {signedPercent(candidate.metricDeltas.mismatchGradient)}</span>
        </div>
      </details>
      {candidate.corrections.slice(0, 1).map((correction) => <small key={correction}>↳ {correction}</small>)}
      {candidate.violations.slice(0, 1).map((violation) => <small className="violation" key={violation}>! {violation}</small>)}
      <button onClick={onChoose} disabled={candidate.selected}>{candidate.selected ? 'Selected trajectory' : hardInvalid ? 'Override outside K' : 'Use this future'}</button>
    </article>
  );
}

function FutureCone({ candidate }: { candidate: CandidateTransition }) {
  return (
    <div className="future-cone" aria-label={`${candidate.futureSpace.viable} viable and ${candidate.futureSpace.constrainedOut} constrained-out sampled futures`}>
      <span className="future-origin" />
      <i />
      <div>
        {candidate.futureSpace.nodes.map((node) => <b key={node.id} className={node.viable ? 'viable' : 'outside'} title={`${node.transformation} ${node.variant + 1}: ${node.viable ? 'inside K' : 'outside K'}`} />)}
      </div>
      <small>{candidate.futureSpace.viable}/{candidate.futureSpace.total} viable · {Math.round(candidate.futureSpace.diversity * 100)}% diversity</small>
    </div>
  );
}

function DetailGroup({ label, items }: { label: string; items: string[] }) {
  return <div className="detail-group"><b>{label}</b><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return <div><span>{label}</span><i><b style={{ width: `${value * 100}%` }} /></i><strong>{Math.round(value * 100)}</strong></div>;
}

function StateDatum({ label, value }: { label: string; value: number }) {
  return <div><span>{label}</span><strong>{Math.round(value * 100)}</strong><i><b style={{ width: `${value * 100}%` }} /></i></div>;
}

function isCurrentPlan(plan: CompositionPlan | undefined): plan is CompositionPlan {
  return Boolean(
    plan
    && plan.schemaVersion === 'm8str0.plan.v2'
    && Array.isArray(plan.constraints)
    && Array.isArray(plan.invariants)
    && Array.isArray(plan.phrases)
    && plan.states[0]?.metrics?.coherenceComponents
    && plan.events.every((event) => event.expression),
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function signedPercent(value: number): string {
  const points = Math.round(value * 100);
  return `${points > 0 ? '+' : ''}${points}pp`;
}

function formatBeat(beat: number, beatsPerBar: number): string {
  const bar = Math.floor(beat / beatsPerBar) + 1;
  const localBeat = Math.floor(beat % beatsPerBar) + 1;
  return `${bar}.${localBeat}`;
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${remainder.toString().padStart(2, '0')}`;
}

function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
