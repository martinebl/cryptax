<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Tone } from '$lib/components/common/styles';
  import { TONE_BOX, TONE_TEXT } from '$lib/components/common/styles';

  type CalloutTone = Exclude<Tone, 'neutral'> | 'accent' | 'info';

  interface Props {
    tone: CalloutTone;
    /** A short mark before the text (✓, ⚠, i…). */
    icon: string;
    /** `alert` for errors, `status` for live updates, `note` otherwise. */
    role?: 'alert' | 'status' | 'note';
    /** Colour the text in the tone too, not only the icon. */
    tinted?: boolean;
    /** Spacing around the box, set by the caller. */
    class?: string;
    children: Snippet;
    /** A button at the end, wrapping under the text on narrow screens. */
    action?: Snippet;
  }

  const { tone, icon, role = 'note', tinted = false, class: spacing = '', children, action }: Props = $props();

  const BOX: Record<CalloutTone, string> = {
    ...TONE_BOX,
    accent: 'border-accent-border bg-accent-bg',
    info: 'border-badge-blue-border bg-badge-blue-bg',
  };
  const MARK: Record<CalloutTone, string> = { ...TONE_TEXT, accent: 'text-accent', info: 'text-badge-blue' };
</script>

<div {role} class="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-lg border px-3.5 py-2.5 {BOX[tone]} {spacing}">
  <span aria-hidden="true" class="shrink-0 self-start font-bold {MARK[tone]}">{icon}</span>
  <div class="min-w-0 flex-1 basis-64 text-sm leading-relaxed {tinted ? MARK[tone] : 'text-text-heading'}">
    {@render children()}
  </div>
  {@render action?.()}
</div>
