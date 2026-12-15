<script lang="ts" generics="D">
  import type { Snippet } from 'svelte';
  import type { EditorIssue, IssueFix, SectionState } from '$lib/csv-editor';
  import Badge from '$lib/components/common/Badge.svelte';
  import ProblemBox from '$lib/components/csv-editor/ProblemBox.svelte';
  import { BODY, SECTION } from '$lib/components/common/styles';
  import { plural } from '$lib/text';

  interface Props {
    /** The section's anchor, linked from the status panel. */
    id: string;
    number: number;
    title: string;
    badge: SectionState;
    /** Issues to show at the top of the section. */
    issues: EditorIssue<string, D>[];
    onfix?: (fix: IssueFix<D>) => void;
    /** Running text under the title, above the problems. */
    intro?: Snippet;
    children: Snippet;
  }

  const { id, number, title, badge, issues, onfix, intro, children }: Props = $props();
</script>

<!-- A numbered step of a CSV editor: its state badge, its problems, then its fields. -->
<section {id} class="{SECTION} scroll-mt-4" aria-labelledby="{id}-title">
  <div class="mb-4 flex items-center gap-2.5">
    <span class="font-mono text-xs font-semibold text-accent">{number}</span>
    <h3 id="{id}-title" class="flex-1 font-heading text-base font-semibold text-text-heading">{title}</h3>
    {#if badge.tone === 'problems'}
      <Badge variant="outlined" color="danger">{plural(badge.count, 'problem')}</Badge>
    {:else if badge.tone === 'warnings'}
      <Badge variant="outlined" color="amber">{plural(badge.count, 'warning')}</Badge>
    {:else if badge.tone === 'todo'}
      <Badge variant="outlined" color="muted">To do</Badge>
    {:else}
      <span class="text-sm font-bold text-success" aria-label="Done">✓</span>
    {/if}
  </div>
  {#if intro}
    <p class="-mt-2 mb-3.5 {BODY}">{@render intro()}</p>
  {/if}
  {#each issues as issue (issue.message)}
    <ProblemBox {issue} {onfix} />
  {/each}
  {@render children()}
</section>
