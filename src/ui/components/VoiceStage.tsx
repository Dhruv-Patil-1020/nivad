export type VoiceStageState = 'idle' | 'speaking' | 'listening' | 'confirmed';

type VoiceStageProps = {
  state?: VoiceStageState;
  /** 0 to 1, from the existing microphone meter. Omitted while the app is quiet. */
  level?: number;
};

/** Warm glow for the home screen. The scan screen keeps its own listen ring. */
export function VoiceStage({ state = 'idle', level = 0 }: VoiceStageProps) {
  const amp = Math.min(1, Math.max(0, level));
  return (
    <div
      className="voice-stage"
      data-voice-stage={state}
      style={{ ['--voice-amp' as string]: String(amp) }}
      aria-hidden="true"
    >
      <span className="voice-orb" />
      <span className="voice-ring voice-ring-a" />
      <span className="voice-ring voice-ring-b" />
    </div>
  );
}
