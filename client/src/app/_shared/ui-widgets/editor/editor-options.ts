export type EditorCommand =
  'bold' | 'italic' | 'underline' | 'strikeThrough' | 'code';

export type BlockType = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'pre';

export type ListType = 'ul' | 'ol' | 'checklist';

export type Position = { top: number; left: number };

export type SlashCommand = {
  label: string;
  icon: string;
  group: string;
  apply: () => void;
};

export type SlashGroup = {
  label: string;
  items: readonly { command: SlashCommand; index: number }[];
};

export const CODE_BLOCK_CLASS = 'code-block';
export const TABLE_CLASS = 'editor-table';

export const TEXT_TYPES: readonly {
  value: BlockType;
  label: string;
  icon: string;
}[] = [
  { value: 'p', label: 'Regular text', icon: 'lucideALargeSmall' },
  { value: 'h1', label: 'Heading 1', icon: 'lucideHeading1' },
  { value: 'h2', label: 'Heading 2', icon: 'lucideHeading2' },
  { value: 'h3', label: 'Heading 3', icon: 'lucideHeading3' },
  { value: 'h4', label: 'Heading 4', icon: 'lucideHeading4' },
  { value: 'pre', label: 'Code block', icon: 'lucideSquareCode' },
];

export const LIST_TYPES: readonly {
  value: ListType;
  label: string;
  icon: string;
}[] = [
  { value: 'ul', label: 'Bullet list', icon: 'lucideList' },
  { value: 'ol', label: 'Number list', icon: 'lucideListOrdered' },
  { value: 'checklist', label: 'Checklist', icon: 'lucideListChecks' },
];
