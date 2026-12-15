<script lang="ts" generics="D">
  import type { EditorIssue, IssueFix } from '$lib/csv-editor';
  import Callout from '$lib/components/common/Callout.svelte';
  import { SECONDARY_BUTTON } from '$lib/components/common/styles';
  import { SEV_ICON, SEV_TONE } from '$lib/components/csv-editor/labels';

  interface Props {
    issue: EditorIssue<string, D>;
    /** Applies the issue's one-click fix to the draft. */
    onfix?: (fix: IssueFix<D>) => void;
  }

  const { issue, onfix }: Props = $props();
</script>

<!-- A problem at the top of an editor section, with its fix button when it has one. -->
<Callout tone={SEV_TONE[issue.sev]} icon={SEV_ICON[issue.sev]} role={issue.sev === 'error' ? 'alert' : 'status'} tinted class="mb-3">
  {issue.message}
  {#snippet action()}
    {#if issue.fix && onfix}
      {@const fix = issue.fix}
      <button type="button" class={SECONDARY_BUTTON} onclick={() => onfix(fix)}>{fix.label}</button>
    {/if}
  {/snippet}
</Callout>
