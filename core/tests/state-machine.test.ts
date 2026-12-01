import { describe, expect, it } from 'vitest';
import { DetectionStateMachine } from '../src/state-machine';

const obs = (confidence: number, timestamp: number) => ({ confidence, timestamp });
const machine = (cooldown = 600) =>
  new DetectionStateMachine({ threshold: 0.7, hysteresis: 0.1, confirmationDuration: 1.5, cooldown });

describe('transitions', () => {
  it('idle -> candidate at threshold', () => {
    const m = machine();
    expect(m.process(obs(0.7, 0))).toBeNull();
    expect(m.state).toEqual({ kind: 'candidate', since: 0 });
  });

  it('below threshold stays idle', () => {
    const m = machine();
    m.process(obs(0.69, 0));
    expect(m.state).toEqual({ kind: 'idle' });
  });

  it('flicker does not confirm', () => {
    const m = machine();
    m.process(obs(0.9, 0));
    m.process(obs(0.2, 1));
    expect(m.state).toEqual({ kind: 'idle' });
    expect(m.process(obs(0.9, 2))).toBeNull();
    expect(m.process(obs(0.9, 3.0))).toBeNull(); // only 1.0 s since new candidate
  });

  it('hysteresis keeps candidate', () => {
    const m = machine();
    m.process(obs(0.9, 0));
    m.process(obs(0.62, 1));
    expect(m.state).toEqual({ kind: 'candidate', since: 0 });
  });

  it('confirms after duration and emits one event', () => {
    const m = machine();
    m.process(obs(0.9, 0));
    expect(m.process(obs(0.9, 1.4))).toBeNull();
    expect(m.process(obs(0.9, 1.5))).toBe('reminderDue');
    expect(m.state).toEqual({ kind: 'confirmed', at: 1.5 });
    expect(m.process(obs(0.9, 2))).toBeNull();
    expect(m.state).toEqual({ kind: 'cooldown', until: 1.5 + 600 });
  });

  it('reset returns to idle', () => {
    const m = machine();
    m.process(obs(0.9, 0));
    m.reset();
    expect(m.state).toEqual({ kind: 'idle' });
  });

  it('threshold boundary', () => {
    const m = machine();
    m.config.threshold = 0.85;
    m.process(obs(0.8499, 0));
    expect(m.state).toEqual({ kind: 'idle' });
    m.process(obs(0.85, 1));
    expect(m.state).toEqual({ kind: 'candidate', since: 1 });
  });
});

describe('cooldown', () => {
  const confirm = (m: DetectionStateMachine, at: number) => {
    m.process(obs(0.9, at));
    expect(m.process(obs(0.9, at + 1.5))).toBe('reminderDue');
  };

  it('emits no events during cooldown', () => {
    const m = machine(60);
    confirm(m, 0);
    for (let s = 3; s < 60; s += 3) {
      expect(m.process(obs(1.0, s)), `t=${s}`).toBeNull();
    }
  });

  it('emits again after cooldown expires at the exact boundary', () => {
    const m = machine(60);
    confirm(m, 0); // confirmed at 1.5, cooldown until 61.5
    m.process(obs(1.0, 2));
    expect(m.process(obs(1.0, 61.4))).toBeNull();
    expect(m.state).toEqual({ kind: 'cooldown', until: 61.5 });
    m.process(obs(1.0, 61.5));
    expect(m.state).toEqual({ kind: 'candidate', since: 61.5 });
    expect(m.process(obs(1.0, 63))).toBe('reminderDue');
  });

  it('a changed cooldown applies to the next confirmation', () => {
    const m = machine(60);
    confirm(m, 0);
    m.process(obs(0.0, 2));
    m.config.cooldown = 300;
    m.process(obs(1.0, 100));
    expect(m.process(obs(1.0, 101.5))).toBe('reminderDue');
    m.process(obs(1.0, 102));
    expect(m.state).toEqual({ kind: 'cooldown', until: 101.5 + 300 });
  });

  it('reset during cooldown clears it', () => {
    const m = machine(600);
    confirm(m, 0);
    m.reset();
    m.process(obs(1.0, 10));
    expect(m.process(obs(1.0, 11.5))).toBe('reminderDue');
  });
});
