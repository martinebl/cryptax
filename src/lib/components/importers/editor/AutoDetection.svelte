<script lang="ts">
  import type { Detection } from '$lib/importers/custom';
  import { SEV_ICON } from '$lib/components/csv-editor/labels';
  import { plural } from '$lib/text';
  import { BODY, CARD, PANEL_TITLE, TONE_TEXT } from '$lib/components/common/styles';

  interface Props {
    hasSample: boolean;
    detection: Detection | undefined;
    requiredCount: number;
    name: string;
  }

  const { hasSample, detection, requiredCount, name }: Props = $props();
</script>

<!-- Whether the Import page would recognise the sample as this importer. -->
<div class="{CARD} px-4 py-3.5">
  <p class="{PANEL_TITLE} mb-1.5">Auto-detection</p>
  <p class="flex items-start gap-2 {BODY}">
    {#if requiredCount === 0}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.neutral}">○</span>
      <span>Give columns their roles to decide how files in this format are recognised.</span>
    {:else if !hasSample || !detection}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.neutral}">○</span>
      <span>Files with all {plural(requiredCount, 'required column')} will be recognised as this format. Load a sample to check one.</span>
    {:else if detection.recognised}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.success}">✓</span>
      <span>Your sample would be recognised as {name.trim() || 'this importer'} on the Import page. It has all {plural(requiredCount, 'required column')}.</span>
    {:else}
      <span aria-hidden="true" class="font-bold {TONE_TEXT.danger}">{SEV_ICON.error}</span>
      <span>
        Your sample would not be recognised: it has no {detection.missing.map((c) => `“${c}”`).join(', ')}
        {detection.missing.length === 1 ? 'column' : 'columns'}.
      </span>
    {/if}
  </p>
</div>
