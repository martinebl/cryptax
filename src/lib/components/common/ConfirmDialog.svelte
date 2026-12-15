<script lang="ts">
  import type { Snippet } from 'svelte';
  import Modal from '$lib/components/common/Modal.svelte';
  import { DANGER_BUTTON, SECONDARY_BUTTON } from '$lib/components/common/styles';

  interface Props {
    open: boolean;
    title: string;
    /** The confirming button's label ("Delete", "Remove prices"). */
    confirmLabel: string;
    /** Shown under the text when confirming failed. */
    error?: string;
    onConfirm: () => void;
    onCancel: () => void;
    children: Snippet;
  }

  const { open, title, confirmLabel, error = '', onConfirm, onCancel, children }: Props = $props();
</script>

<!-- Asks before something that can't be undone; the confirm button is the destructive one. -->
<Modal {open} {title} onClose={onCancel}>
  <p class="text-sm leading-relaxed text-text">{@render children()}</p>
  {#if error}<p class="mt-2 text-sm text-danger">{error}</p>{/if}
  <div class="mt-5 flex justify-end gap-3">
    <button type="button" class={SECONDARY_BUTTON} onclick={onCancel}>Cancel</button>
    <button type="button" class={DANGER_BUTTON} onclick={onConfirm}>{confirmLabel}</button>
  </div>
</Modal>
