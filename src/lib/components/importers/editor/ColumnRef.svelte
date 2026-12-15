<script lang="ts">
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    /** The column set in Columns; empty when none is chosen yet. */
    column: string;
  }

  const { column }: Props = $props();
</script>

<!-- A column that is chosen in the Columns table, shown read-only where it is used. -->
<span class="text-sm text-text">
  Column:
  <span class={column ? MONO_VALUE : 'font-mono text-xs font-medium text-danger'}>{column || 'none chosen yet'}</span>
  <a href="#{SECTION_IDS.columns}" class="ml-1 text-xs text-accent">change in Columns</a>
</span>
