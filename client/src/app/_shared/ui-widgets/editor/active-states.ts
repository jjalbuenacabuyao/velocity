import { EditorSelection } from './editor-selection';
import { listTypeOf } from './lists';

/** Which marks and blocks the toolbar should show as on. */
export type ActiveStates = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  code: boolean;
  codeBlock: boolean;
  orderedList: boolean;
  unorderedList: boolean;
  checklist: boolean;
  link: boolean;
  table: boolean;
};

export const NO_ACTIVE_STATES: ActiveStates = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  code: false,
  codeBlock: false,
  orderedList: false,
  unorderedList: false,
  checklist: false,
  link: false,
  table: false,
};

export function readActiveStates(selection: EditorSelection): ActiveStates {
  const current = window.getSelection();
  if (!current || !selection.isInside(current)) {
    return { ...NO_ACTIVE_STATES };
  }

  const codeBlock = !!selection.codeBlockAncestor();
  const list = selection.closestList(selection.currentBlock());
  const listType = list ? listTypeOf(list) : null;

  return {
    bold: !codeBlock && queryCommandState('bold'),
    italic: !codeBlock && queryCommandState('italic'),
    underline: !codeBlock && queryCommandState('underline'),
    strikeThrough: !codeBlock && queryCommandState('strikeThrough'),
    code: !!selection.inlineCode(),
    codeBlock,
    orderedList: listType === 'ol',
    unorderedList: listType === 'ul',
    checklist: listType === 'checklist',
    link: !codeBlock && !!selection.closestLink(),
    table: !!selection.cellAncestor(),
  };
}

function queryCommandState(command: string): boolean {
  try {
    return document.queryCommandState(command);
  } catch {
    return false;
  }
}
