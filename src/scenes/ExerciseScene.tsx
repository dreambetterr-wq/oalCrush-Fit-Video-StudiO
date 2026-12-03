import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {brand, format} from '../brand/theme';
import {Captions} from '../components/Captions';
import {LineChart, Panel} from '../components/Diagrams';
import {AnimatedNumber, Headline} from '../components/Typography';
import {AnatomyFigure} from '../engine/AnatomyFigure';
import {useAnatomy} from '../engine/anatomy';
import {CameraState, orbit} from '../engine/camera';
import {Stage} from '../engine/Stage';
import {clamp01, envelope, progress, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

const CHART_AT = 150;

/** Heart-beat envelope: sharp systole spike, soft decay, at `bpm`. */
const beat = (frame: number, bpm: number) => {
  const period = (60 / bpm) * 30;
  const ph = (frame % period) / period;
  return Math.exp(-ph * 9) + 0.4 * Math.exp(-Math.abs(ph - 0.18) * 30);
};

const Meter: React.FC<{label: string; value: React.ReactNode; unit: string; start: number; end: number; accent?: string; pulse?: number}> = ({label, value, unit, start, end, accent = brand.colors.green, pulse = 0}) => {
  const frame = useCurrentFrame();
  const o = envelope(frame, start, end, 16, 12);
  return (
    <Panel style={{opacity: o, transform: `translateY(${(1 - o) * 30}px)`, padding: '20px 26px', minWidth: 300}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 10, fontFamily: brand.fonts.mono, fontSize: 20, letterSpacing: '0.2em', color: brand.colors.muted, textTransform: 'uppercase'}}>
        <span style={{width: 12, height: 12, borderRadius: 6, background: accent, boxShadow: `0 0 ${8 + pulse * 18}px ${accent}`, transform: `scale(${1 + pulse * 0.5})`}} />
        {label}
      </div>
      <div style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: 76, color: brand.colors.white, letterSpacing: '-0.03em', lineHeight: 1.05}}>
        {value}
        <span style={{fontSize: 30, color: accent, marginLeft: 10, fontWeight: 500}}>{unit}</span>
      </div>
    </Panel>
  );
};

/**
 * 06 — Muscles activating during exercise. Activation travels legs → core →
 * upper body in waves synced to a rising heart rate, while fat deposits on
 * the holographic skin recede. Then the fat-oxidation curve draws in.
 */
export const ExerciseScene: React.FC<{scene: SceneOf<'exercise'>}> = ({scene}) => {
  const frame = useCurrentFrame();
  const anatomy = useAnatomy();
  const D = scene.durationInFrames;

  const bpm = track([{at: 0, value: scene.heartRate[0]}, {at: 140, value: scene.heartRate[1], ease: 'power2.inOut'}], frame);
  const pulse = beat(frame, bpm);
  const angle = track([{at: 0, value: -0.6}, {at: D, value: 0.7, ease: 'sine.inOut'}], frame);
  // after the chart enters, lift the figure into the upper half of frame
  const lift = progress(frame, CHART_AT - 20, CHART_AT + 30, 'power3.inOut');
  const camera: CameraState = {
    position: orbit([0, 0, 0], 6.4 + lift * 5.1, angle, 1.3 - lift * 0.4),
    target: [0, 1.0 - lift * 1.55, 0],
    fov: 30,
  };
  const wave = (from: number) => clamp01((frame - from) / 25) * (0.65 + 0.35 * pulse);
  const activation = {
    legs: wave(20),
    core: wave(60),
    back: wave(80),
    arms: wave(100),
    shoulders: wave(100),
    chest: wave(110),
  };
  const fat = 1 - progress(frame, 60, D - 30, 'power1.inOut');

  return (
    <AbsoluteFill>
      <Stage camera={camera}>
        {anatomy ? <AnatomyFigure anatomy={anatomy} look={{muscles: 1, hologram: 0.32, fat, fatTint: 1, grid: 0.25, activation, pulse}} /> : null}
      </Stage>
      <AbsoluteFill style={{top: format.safe.top + 60, alignItems: 'center'}}>
        <Headline text={scene.headline} start={6} end={CHART_AT} size={84} />
      </AbsoluteFill>
      <div style={{position: 'absolute', left: format.safe.side, top: 560}}>
        <Meter
          label="Heart rate"
          value={<span style={{fontVariantNumeric: 'tabular-nums'}}>{Math.round(bpm)}</span>}
          unit="bpm"
          start={24}
          end={CHART_AT}
          accent={brand.colors.warning}
          pulse={pulse}
        />
      </div>
      <div style={{position: 'absolute', right: format.safe.side, top: 820}}>
        <Meter label="Energy used" value={<AnimatedNumber value={scene.kcal} start={30} duration={240} easing="power1.inOut" />} unit="kcal" start={40} end={CHART_AT} />
      </div>
      {/* Activation legend */}
      <div style={{position: 'absolute', left: format.safe.side, top: 1100, opacity: envelope(frame, 30, CHART_AT, 16, 12), display: 'flex', flexDirection: 'column', gap: 10}}>
        {[
          ['Legs', 20],
          ['Core', 60],
          ['Upper body', 100],
        ].map(([l, at]) => {
          const on = clamp01((frame - (at as number)) / 15);
          return (
            <div key={l as string} style={{display: 'flex', alignItems: 'center', gap: 12, fontFamily: brand.fonts.mono, fontSize: 22, letterSpacing: '0.16em', textTransform: 'uppercase', color: on > 0.5 ? brand.colors.white : brand.colors.faint}}>
              <span style={{width: 34, height: 6, borderRadius: 3, background: on > 0.5 ? brand.colors.green : 'rgba(255,255,255,0.2)', boxShadow: on > 0.5 ? `0 0 10px ${brand.colors.green}` : 'none'}} />
              {l as string} {on > 0.5 ? '· active' : ''}
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, top: 800, display: "flex", flexDirection: "column", alignItems: "center"}}>
        <LineChart
          start={CHART_AT + 10}
          end={D}
          width={880}
          height={400}
          title={scene.chart.title}
          xLabel={scene.chart.xLabel}
          yLabel={scene.chart.yLabel}
          points={scene.chart.points as [number, number][]}
          highlightX={scene.chart.highlightX}
          highlightLabel={scene.chart.highlightLabel}
        />
        <div style={{marginTop: 10, fontFamily: brand.fonts.mono, fontSize: 18, letterSpacing: '0.1em', color: brand.colors.faint, opacity: envelope(frame, CHART_AT + 40, D, 16, 12)}}>
          {scene.chart.footnote}
        </div>
      </div>
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
