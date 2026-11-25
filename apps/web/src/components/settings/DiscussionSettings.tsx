import {
  AuthSettingsWriteScope,
  DEFAULT_DISCUSSION_END_OF_SPEECH_MS,
  DEFAULT_VOICE_SYNTHESIS_SETTINGS,
  type DiscussionMicMode,
  type EnvironmentId,
  isSecretReference,
  type SecretReference,
  type VoiceSynthesisSettings,
} from "@t3tools/contracts";
import { msg, T, useGT, useMessages } from "gt-react";
import { type CSSProperties, useState } from "react";

import {
  updateClientSettings,
  useClientSettings,
  useEnvironmentSettings,
  useUpdateEnvironmentSettings,
} from "../../hooks/useSettings";
import { useEnvironmentScope } from "../../state/session";
import { Button } from "../ui/button";
import { DraftInput } from "../ui/draft-input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting, type SettingsSearchItemId } from "./settingsSearch";
import { useOptionalSettingsScope } from "./SettingsScopeContext";
import { SecretSourceInput, useSecretSources } from "./SecretSourceInput";

const MIC_MODE_LABELS = {
  open: msg("Open mic"),
  push: msg("Push to talk"),
} satisfies Record<DiscussionMicMode, string>;
const MIN_END_OF_SPEECH_MS = 300;
const MAX_END_OF_SPEECH_MS = 1_500;

function ElevenLabsKeyControl({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const saved = useEnvironmentSettings(
    environmentId,
    (settings) => settings.voiceSynthesis.elevenlabs,
  );
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  const canManage = useEnvironmentScope(environmentId, AuthSettingsWriteScope);
  const sources = useSecretSources(environmentId);
  const save = (elevenlabs: string | SecretReference) =>
    updateSettings({ voiceSynthesis: { elevenlabs } });
  return (
    <div className="flex w-full min-w-0 items-center gap-1.5 sm:w-80">
      <SecretSourceInput
        aria-label={gt("ElevenLabs API key")}
        className="min-w-0 flex-1"
        value={isSecretReference(saved) ? saved : ""}
        sources={sources}
        configured={typeof saved === "string" && saved !== ""}
        disabled={!canManage}
        placeholder={gt("Enter API key")}
        onCommit={(next) => {
          if (next.trim()) save(next.trim());
        }}
        onSecretChange={(secret) => save(secret ?? "")}
      />
      {saved !== "" && canManage ? (
        <Button size="xs" variant="ghost-destructive" onClick={() => save("")}>
          <T>Remove</T>
        </Button>
      ) : null}
    </div>
  );
}

function VoiceIdControl({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const voiceId = useEnvironmentSettings(
    environmentId,
    (settings) => settings.voiceSynthesis.voiceId,
  );
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  const canManage = useEnvironmentScope(environmentId, AuthSettingsWriteScope);
  return (
    <DraftInput
      aria-label={gt("ElevenLabs voice ID")}
      className="w-full sm:w-56"
      size="sm"
      font="mono"
      value={voiceId}
      placeholder={gt("Default voice")}
      disabled={!canManage}
      spellCheck={false}
      autoComplete="off"
      onCommit={(next) => {
        const trimmed = next.trim();
        if (trimmed !== voiceId) updateSettings({ voiceSynthesis: { voiceId: trimmed } });
      }}
    />
  );
}

type VoiceSliderField = "stability" | "similarity" | "cloneStrength";

const VOICE_SLIDERS = [
  {
    field: "stability",
    searchId: "discussion-voice-stability",
    title: msg("Stability"),
    resetLabel: msg("Reset stability to default"),
    description: msg("Lower sounds more expressive; higher sounds steadier."),
  },
  {
    field: "similarity",
    searchId: "discussion-voice-similarity",
    title: msg("Similarity"),
    resetLabel: msg("Reset similarity to default"),
    description: msg("How closely the voice keeps to the original voice."),
  },
  {
    field: "cloneStrength",
    searchId: "discussion-voice-clone-strength",
    title: msg("Clone strength"),
    resetLabel: msg("Reset clone strength to default"),
    description: msg(
      "For a professional voice clone, how closely it matches the clone's samples. Other voices ignore it.",
    ),
  },
] as const satisfies ReadonlyArray<{
  field: VoiceSliderField;
  searchId: SettingsSearchItemId;
  title: string;
  resetLabel: string;
  description: string;
}>;

/** Environment settings: drag locally and save once on release, not an RPC per step. */
function VoiceSliderRow({
  environmentId,
  slider,
}: {
  readonly environmentId: EnvironmentId;
  readonly slider: (typeof VOICE_SLIDERS)[number];
}) {
  const { field, searchId, title, resetLabel, description } = slider;
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const saved = useEnvironmentSettings(
    environmentId,
    (settings): VoiceSynthesisSettings[VoiceSliderField] => settings.voiceSynthesis[field],
  );
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  const canManage = useEnvironmentScope(environmentId, AuthSettingsWriteScope);
  // A draft belongs to the saved value it was dragged from, so it lapses once a save lands.
  const [draft, setDraft] = useState<{ readonly base: number; readonly value: number } | null>(
    null,
  );
  const value = draft !== null && draft.base === saved ? draft.value : saved;
  const defaultValue = DEFAULT_VOICE_SYNTHESIS_SETTINGS[field];
  const save = (next: number) => {
    if (next !== saved)
      updateSettings({ voiceSynthesis: { [field]: next } }, { onFailed: () => setDraft(null) });
  };
  const commit = () => save(value);
  const inputId = `discussion-${field}`;
  return (
    <SettingsRow
      {...searchableSetting(searchId)}
      title={m(title)}
      description={m(description)}
      resetAction={
        value !== defaultValue && canManage ? (
          <SettingResetButton
            ariaLabel={m(resetLabel)}
            onClick={() => {
              setDraft(null);
              save(defaultValue);
            }}
          />
        ) : null
      }
      control={
        <div className="flex w-full items-center gap-3 sm:w-52">
          <output
            className="min-w-16 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
            htmlFor={inputId}
          >
            {value}%
          </output>
          <input
            aria-label={m(title)}
            className="settings-slider min-w-0 flex-1"
            id={inputId}
            min={0}
            max={100}
            step={1}
            disabled={!canManage}
            style={
              {
                "--settings-slider-progress": `${value}%`,
                "--settings-slider-fill-offset": `${0.5 - value / 100}rem`,
              } as CSSProperties
            }
            type="range"
            value={value}
            onChange={(event) =>
              setDraft({ base: saved, value: Number(event.currentTarget.value) })
            }
            onPointerUp={commit}
            onKeyUp={commit}
            onBlur={commit}
          />
        </div>
      }
    />
  );
}

/** Settings → Voice → Discussions: the voice the agent answers in, and how the mic takes turns. */
export function DiscussionSettings() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const micMode = useClientSettings((settings) => settings.discussionMicMode);
  const endOfSpeechMs = useClientSettings((settings) => settings.discussionEndOfSpeechMs);
  const environment = useOptionalSettingsScope()?.environment ?? null;
  const ratio =
    (endOfSpeechMs - MIN_END_OF_SPEECH_MS) / (MAX_END_OF_SPEECH_MS - MIN_END_OF_SPEECH_MS);
  const sliderStyle = {
    "--settings-slider-progress": `${ratio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - ratio}rem`,
  } as CSSProperties;

  return (
    <SettingsSection id={searchableSetting("voice-discussions").id} title={gt("Discussions")}>
      <SettingsRow
        {...searchableSetting("discussion-elevenlabs-key")}
        title={gt("ElevenLabs API key")}
        description={
          environment
            ? gt(
                "The agent answers in an ElevenLabs voice. The key stays on {environment}, and anyone who can start a discussion there uses it.",
                { environment: environment.label },
              )
            : gt("Connect an environment to add the ElevenLabs key its discussions speak with.")
        }
        control={
          environment ? <ElevenLabsKeyControl environmentId={environment.environmentId} /> : null
        }
      />
      {environment ? (
        <SettingsRow
          {...searchableSetting("discussion-voice-id")}
          title={gt("Voice ID")}
          description={gt(
            "An ElevenLabs voice ID, from the voice's page in ElevenLabs. Leave blank for the default voice.",
          )}
          control={<VoiceIdControl environmentId={environment.environmentId} />}
        />
      ) : null}
      {environment
        ? VOICE_SLIDERS.map((slider) => (
            <VoiceSliderRow
              key={slider.field}
              environmentId={environment.environmentId}
              slider={slider}
            />
          ))
        : null}
      <SettingsRow
        {...searchableSetting("discussion-mic-mode")}
        title={gt("Microphone")}
        description={gt(
          "Open mic hears when you start and stop talking, and talking over the agent cuts it off; use headphones. Push to talk listens only while you hold the dictation shortcut or the strip's button.",
        )}
        control={
          <Select
            value={micMode}
            onValueChange={(value) => {
              if (value) void updateClientSettings({ discussionMicMode: value });
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label={gt("Discussion microphone mode")}
              className="max-w-48"
            >
              <SelectValue>{m(MIC_MODE_LABELS[micMode])}</SelectValue>
            </SelectTrigger>
            <SelectPopup align="end" alignItemWithTrigger={false}>
              {(Object.keys(MIC_MODE_LABELS) as DiscussionMicMode[]).map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {m(MIC_MODE_LABELS[mode])}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        }
      />
      <SettingsRow
        {...searchableSetting("discussion-end-of-speech")}
        title={gt("End of speech")}
        description={gt(
          "On open mic, how long a pause ends what you are saying. Shorter answers sooner; longer lets you pause to think.",
        )}
        resetAction={
          endOfSpeechMs !== DEFAULT_DISCUSSION_END_OF_SPEECH_MS ? (
            <SettingResetButton
              ariaLabel={gt("Reset end of speech to default")}
              onClick={() =>
                void updateClientSettings({
                  discussionEndOfSpeechMs: DEFAULT_DISCUSSION_END_OF_SPEECH_MS,
                })
              }
            />
          ) : null
        }
        control={
          <div className="flex w-full items-center gap-3 sm:w-52">
            <output
              className="min-w-16 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
              htmlFor="discussion-end-of-speech"
            >
              {endOfSpeechMs} ms
            </output>
            <input
              aria-label={gt("End of speech")}
              className="settings-slider min-w-0 flex-1"
              id="discussion-end-of-speech"
              min={MIN_END_OF_SPEECH_MS}
              max={MAX_END_OF_SPEECH_MS}
              step={100}
              disabled={micMode !== "open"}
              style={sliderStyle}
              type="range"
              value={endOfSpeechMs}
              onChange={(event) => {
                const next = Number(event.currentTarget.value);
                if (
                  Number.isInteger(next) &&
                  next >= MIN_END_OF_SPEECH_MS &&
                  next <= MAX_END_OF_SPEECH_MS
                )
                  void updateClientSettings({ discussionEndOfSpeechMs: next });
              }}
            />
          </div>
        }
      />
    </SettingsSection>
  );
}
