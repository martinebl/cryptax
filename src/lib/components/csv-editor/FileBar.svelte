<script lang="ts">
  import { BODY, CARD, FIELD_TITLE, GHOST_BUTTON, PANEL_TITLE, SECONDARY_BUTTON } from '$lib/components/common/styles';
  import Icon from '$lib/components/common/Icon.svelte';

  interface Props {
    /** The loaded file, if any: its name and a line about it ("366 rows · 7 columns · comma-separated"). */
    file: { name: string; meta: string } | undefined;
    /** Small label before the name ("Sample", "File"). */
    label: string;
    /** The file input's accessible name; "{label} file" when not given. */
    inputLabel?: string;
    /** That the file is only read here. */
    note: string;
    replaceLabel: string;
    /** The empty drop area's title, text and button. */
    empty: { title: string; text: string; button: string };
    /** A large drop area for a fresh start, a slim one otherwise. */
    large: boolean;
    onload: (file: File) => void;
    /** Offers a Remove button when given. */
    onremove?: () => void;
  }

  const { file, label, inputLabel = `${label} file`, note, replaceLabel, empty, large, onload, onremove }: Props = $props();

  /** File types the picker offers: CSV exports, some of which are saved as plain text. */
  const ACCEPT = '.csv,text/csv,text/plain';

  const pick = (e: Event & { currentTarget: HTMLInputElement }) => {
    const chosen = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (chosen) onload(chosen);
  };
</script>

<!-- The CSV an editor reads: a bar once loaded, else a drop area. Files are only read in the browser. -->
{#if file}
  <div class="{CARD} mb-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3">
    <span class={PANEL_TITLE}>{label}</span>
    <span class="font-mono text-sm font-medium text-text-heading">{file.name}</span>
    <span class="text-sm text-text">{file.meta}</span>
    <span class="flex-1"></span>
    <span class="text-xs text-text-muted">{note}</span>
    <label class="{SECONDARY_BUTTON} inline-block">
      {replaceLabel}
      <input type="file" accept={ACCEPT} class="sr-only" onchange={pick} />
    </label>
    {#if onremove}<button type="button" class={GHOST_BUTTON} onclick={onremove}>Remove</button>{/if}
  </div>
{:else}
  <label
    class="relative mb-5 flex cursor-pointer flex-wrap items-center gap-3.5 rounded-xl border-2 border-dashed border-border bg-bg-card transition-colors hover:border-accent
      {large ? 'px-6 py-7' : 'px-5 py-4'}"
  >
    <input type="file" accept={ACCEPT} class="sr-only" aria-label={inputLabel} onchange={pick} />
    <Icon name="upload" class="size-6 text-text-muted" />
    <span class="min-w-60 flex-1">
      <span class="mb-0.5 block {FIELD_TITLE}">{empty.title}</span>
      <span class="block {BODY}">{empty.text}</span>
    </span>
    <span class={SECONDARY_BUTTON}>{empty.button}</span>
  </label>
{/if}
