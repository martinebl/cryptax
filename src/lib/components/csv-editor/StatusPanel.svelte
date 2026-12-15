<script lang="ts">
  import type { EditorIssue, EditorStatus } from '$lib/csv-editor';
  import { SEV_ICON, SEV_TONE } from '$lib/components/csv-editor/labels';
  import { plural } from '$lib/text';
  import type { Tone } from '$lib/components/common/styles';
  import { FIELD_TITLE, TONE_BOX, TONE_FILL, TONE_TEXT } from '$lib/components/common/styles';

  interface Props {
    status: EditorStatus;
    /** The gentle to-do list; empty once it no longer applies. */
    items: { label: string; done: boolean; href: string }[];
    /** Problems shown now, each linking to its section. */
    issues: (Pick<EditorIssue<string>, 'sev' | 'message'> & { href: string; sectionLabel: string })[];
    /** The action the editor ends in: "save", "add". */
    verb: string;
    /** The headline when everything is ready and there are no warnings. */
    readyText: string;
  }

  const { status, items, issues, verb, readyText }: Props = $props();

  const verbing = $derived(`${verb.replace(/e$/, '')}ing`);

  const title = $derived(
    status.tone === 'problems'
      ? `${plural(status.errors, 'problem')} to fix before ${verbing}${status.warnings ? ` · ${plural(status.warnings, 'warning')}` : ''}`
      : status.tone === 'todo' ? `To finish · ${status.done} of ${status.total} done`
      : status.tone === 'warnings' ? `Ready to ${verb} · ${plural(status.warnings, 'warning')}`
      : readyText,
  );

  const TONES: Record<EditorStatus['tone'], Tone> = { problems: 'danger', todo: 'neutral', warnings: 'warning', ready: 'success' };
  const tone = $derived(TONES[status.tone]);
</script>

<!-- What the editor still needs before it can save: a to-do list at first, then the problems. -->
<div class="rounded-xl border px-4 py-3.5 {TONE_BOX[tone]}" role="status" aria-label="Status">
  <div class="flex items-center gap-2">
    <span aria-hidden="true" class="size-2.5 shrink-0 rounded-full {TONE_FILL[tone]}"></span>
    <span class={FIELD_TITLE}>{title}</span>
  </div>
  {#if items.length > 0 || issues.length > 0}
    <ul class="mt-2">
      {#each items as item (item.label)}
        <li>
          <a href={item.href} class="flex items-center gap-2 py-1 text-sm no-underline {item.done ? 'text-text-muted' : 'text-text'}">
            <span aria-hidden="true" class="w-3 shrink-0 font-bold {TONE_TEXT[item.done ? 'success' : 'neutral']}">{item.done ? '✓' : '○'}</span>
            <span>{item.label}</span><span class="sr-only">{item.done ? '(done)' : '(to do)'}</span>
          </a>
        </li>
      {/each}
      {#each issues as issue (issue.message)}
        <li>
          <a href={issue.href} class="flex items-start gap-2 border-t border-border-soft py-1.5 text-xs leading-relaxed text-text no-underline">
            <span aria-hidden="true" class="shrink-0 font-bold {TONE_TEXT[SEV_TONE[issue.sev]]}">{SEV_ICON[issue.sev]}</span>
            <span class="flex-1">{issue.message}</span>
            <span class="text-xs whitespace-nowrap text-text-muted">{issue.sectionLabel}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>
