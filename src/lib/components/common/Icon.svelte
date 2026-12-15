<script lang="ts" module>
  /** Every file in `$lib/icons`, by name: `eye.svg` is `eye`. Read as text so it can be drawn inline. */
  const FILES = import.meta.glob<string>('$lib/icons/*.svg', { query: '?raw', import: 'default', eager: true });
  const ICONS: Record<string, string> = Object.fromEntries(
    Object.entries(FILES).map(([path, svg]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), svg]),
  );

  /** Add a name here when adding a file to `$lib/icons`. */
  export type IconName = 'chevron-right' | 'eye' | 'lock' | 'menu' | 'upload' | 'x';
</script>

<script lang="ts">
  interface Props {
    /** The icon's file name in `$lib/icons`, without `.svg`. */
    name: IconName;
    /** Size and colour; the icon draws in the text colour. */
    class?: string;
  }

  const { name, class: className = '' }: Props = $props();
</script>

<!-- Decorative: the text next to an icon says what it means. Inline (not <img>) so it takes the text colour.
     {@html} is safe here: the markup is our own files from $lib/icons, never user input. -->
<span aria-hidden="true" class="inline-block shrink-0 [&>svg]:size-full {className}">{@html ICONS[name]}</span>
