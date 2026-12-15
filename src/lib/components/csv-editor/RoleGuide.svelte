<script lang="ts">
  import type { RoleGuideEntry } from '$lib/components/csv-editor/columns';
  import { BODY, FIELD_DESC, FIELD_TITLE, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    entries: RoleGuideEntry[];
    /** Open when first shown. */
    open: boolean;
    /** A column's first value in the user's file, or undefined when there is none to show. */
    firstValue: (column: string) => string | undefined;
  }

  const { entries, open, firstValue }: Props = $props();

  /** A term beside its definition; stacked on narrow screens. */
  const ROW = 'grid grid-cols-1 gap-x-3.5 gap-y-1 border-t border-border py-2.5 sm:grid-cols-[--spacing(30)_minmax(0,1fr)]';

  const shown = $derived(
    entries.map((e) => {
      const own = e.column === undefined ? undefined : firstValue(e.column);
      return { ...e, exampleLabel: own === undefined ? 'Example:' : `In your file (${e.column}):`, shownExample: own ?? e.example };
    }),
  );
</script>

<!-- "What each role means": a definition per role, with an example from the user's own file once it has one. -->
<details class="group mb-3.5 rounded-lg border border-border bg-bg-card" {open}>
  <summary class="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 {FIELD_TITLE} [&::-webkit-details-marker]:hidden">
    <span aria-hidden="true" class="inline-flex size-4.5 items-center justify-center rounded-full border-2 border-text text-xs font-bold text-text">?</span>
    <span class="flex-1">What each role means</span>
    <span aria-hidden="true" class="text-xs text-text transition-transform group-open:rotate-180">▼</span>
  </summary>
  <dl class="px-3.5 pb-2">
    {#each shown as e (e.label)}
      <div class={ROW}>
        <dt class={FIELD_TITLE}>
          {e.label}
          {#if e.required}<span class="block {FIELD_DESC}">Always needed</span>{/if}
        </dt>
        <dd class={BODY}>
          {e.text}
          {#if e.shownExample !== undefined}
            <span class="mt-1 block {FIELD_DESC}">
              {e.exampleLabel} <span class={MONO_VALUE}>{e.shownExample}</span>
            </span>
          {/if}
        </dd>
      </div>
    {/each}
  </dl>
</details>
