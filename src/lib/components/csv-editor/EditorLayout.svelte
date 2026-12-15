<script lang="ts">
  import type { Snippet } from 'svelte';
  import { BODY, PAGE_BLEED, PAGE_GUTTER, PRIMARY_BUTTON, SECONDARY_BUTTON } from '$lib/components/common/styles';

  interface Props {
    /** The back link's text ("← All importers"). */
    back: string;
    title: string;
    /** Small text beside the title. */
    titleNote?: Snippet;
    /** One line under the title. */
    intro: string;
    /** Above the two columns: notices and the file bar. */
    top: Snippet;
    /** The numbered sections. */
    children: Snippet;
    /** The sticky side panel: status, preview. */
    aside: Snippet;
    saveLabel: string;
    saveDisabled: boolean;
    /** The save bar's note, and whether it reports a problem. */
    note: string;
    noteDanger: boolean;
    onSave: () => void;
    onCancel: () => void;
  }

  const { back, title, titleNote, intro, top, children, aside, saveLabel, saveDisabled, note, noteDanger, onSave, onCancel }: Props = $props();
</script>

<!--
  The frame both CSV editors share: the form on the left, a sticky panel on the right that
  checks it against the file, and a sticky save bar. Below the editor breakpoint it is one column.
-->
<div>
  <button type="button" class="cursor-pointer border-none bg-transparent p-0 text-sm text-text hover:text-text-heading" onclick={onCancel}>
    {back}
  </button>
  <div class="mt-2 mb-1 flex flex-wrap items-baseline gap-x-3.5 gap-y-2">
    <h2 class="font-heading text-2xl font-medium text-text-heading">{title}</h2>
    {#if titleNote}<span class="text-xs text-text">{@render titleNote()}</span>{/if}
  </div>
  <p class="mb-5 max-w-2xl {BODY}">{intro}</p>

  {@render top()}

  <div class="flex flex-col gap-5 lg:flex-row lg:items-start">
    <div class="flex min-w-0 flex-1 flex-col gap-4">
      {@render children()}
    </div>
    <aside
      aria-label="Check and preview"
      class="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4 lg:max-h-editor-aside-max lg:w-editor-aside lg:shrink-0 lg:overflow-y-auto"
    >
      {@render aside()}
    </aside>
  </div>

  <div class="full-bleed-bar sticky bottom-0 z-10 mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-2.5 py-3 {PAGE_BLEED} {PAGE_GUTTER}">
    <span class="mr-auto text-sm {noteDanger ? 'text-danger' : 'text-text'}">{note}</span>
    <button type="button" class={SECONDARY_BUTTON} onclick={onCancel}>Cancel</button>
    <button type="button" class={PRIMARY_BUTTON} disabled={saveDisabled} onclick={onSave}>{saveLabel}</button>
  </div>
</div>
