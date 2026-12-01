import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  ElementRef,
  type OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  ButtonComponent,
  ButtonGroupComponent,
  IconComponent,
  RowMenuComponent,
  UiKitTranslatePipe,
  type RowMenuItem,
  type RowMenuSection,
  type UiKitTextKey,
  UI_KIT_INTL,
  placeBelow,
  showInTopLayer,
  watchAnchoredPopover,
} from '@stupa-makers/ui-kit';
import { Editor } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { Focus, Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { AutoBlackout } from './auto-blackout.extension';
import { Blackout, BlackoutBlock, inBlackoutBlock } from './blackout.extension';
import type { KnownName } from '@stupa-makers/ui-kit';
import { TimeNote } from './time-note.extension';
import {
  DOCUMENT_UPLOAD_TYPES,
  DocumentRef,
  type MarkdownDocumentRef,
  isMediaDocumentSrc,
} from './document.extension';
import { BlockMathMarkdown, InlineMathMarkdown } from './math.extension';
import {
  IMAGE_UPLOAD_TYPES,
  MarkdownImage,
  MarkdownTable,
  MarkdownTableCell,
  MarkdownTableHeader,
  MarkdownTableRow,
  isMediaImageSrc,
  stripForeignImages,
} from './media.extension';
import {
  SELECTION_TOOLS,
  type SelectionBarPlace,
  measureSelectionBar,
} from './selection-bar';
import { SlashMenu, type SlashCommand } from './slash-menu';
import { type TableControls, appendToTable, measureTableControls } from './table-controls';
import {
  VoteCallout,
  type VoteCalloutResolver,
  type VoteCalloutView,
} from './vote-callout.extension';

/** How often the open slash menu reads the place of the caret again. */
const SLASH_FOLLOW_MS = 100;

// A formula with an error shows the source in red instead of failing the render.
const KATEX_OPTIONS = { throwOnError: false };

/**
 * A format that a toolbar of the consumer can switch: a heading (level 2, because level 1
 * is the heading of the document), bold, italic and a bullet list.
 */
export type MarkdownFormat = 'heading' | 'bold' | 'italic' | 'bulletList' | 'blockquote' | 'blackout';

const FORMATS: readonly MarkdownFormat[] = ['heading', 'bold', 'italic', 'bulletList', 'blockquote', 'blackout'];

/** An image that an upload stored: its canonical path and its alt text. */
export interface MarkdownImageRef {
  readonly src: string;
  readonly alt: string;
}

/**
 * Upload one image file and resolve to its reference. The uploader reports its own
 * errors to the user; a rejected promise inserts nothing.
 */
export type MarkdownImageUploader = (file: File) => Promise<MarkdownImageRef>;

/**
 * Upload one PDF file and resolve to its reference. The uploader reports its own
 * errors to the user; a rejected promise inserts nothing.
 */
export type MarkdownDocumentUploader = (file: File) => Promise<MarkdownDocumentRef>;

/** Resolve the page count of an embedded PDF, or null when unknown. */
export type MarkdownDocumentInfo = (src: string) => Promise<number | null>;

/** An edit of the table at the cursor, for a toolbar of the consumer. */
export type MarkdownTableCommand =
  | 'addRowBefore'
  | 'addRowAfter'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteRow'
  | 'deleteColumn'
  | 'deleteTable';

/** One item of a table menu: its command, its text and its icon. */
interface TableMenuItem {
  readonly id: MarkdownTableCommand;
  readonly label: UiKitTextKey;
  readonly icon: RowMenuItem['icon'];
  readonly danger?: boolean;
}

const COLUMN_ITEMS: readonly TableMenuItem[] = [
  { id: 'addColumnBefore', label: 'editorTable.insertColumnLeft', icon: 'plus' },
  { id: 'addColumnAfter', label: 'editorTable.insertColumnRight', icon: 'plus' },
  { id: 'deleteColumn', label: 'editorTable.deleteColumn', icon: 'minus' },
];
const ROW_ITEMS: readonly TableMenuItem[] = [
  { id: 'addRowBefore', label: 'editorTable.insertRowAbove', icon: 'plus' },
  { id: 'addRowAfter', label: 'editorTable.insertRowBelow', icon: 'plus' },
  { id: 'deleteRow', label: 'editorTable.deleteRow', icon: 'minus' },
];
const TABLE_ITEMS: readonly TableMenuItem[] = [
  { id: 'deleteTable', label: 'editorTable.delete', icon: 'trash', danger: true },
];

/**
 * A link target that the editor sets: `http:`, `https:`, `mailto:`, a path of the
 * platform or an anchor. A protocol-relative `//host` is not a path.
 */
function isSafeHref(href: string): boolean {
  if (/^(https?:\/\/|mailto:)\S+$/i.test(href)) return true;
  return /^(\/(?!\/)|#)\S*$/.test(href);
}

/** The image files of a paste or a drop. Other files are ignored. */
function imageFiles(list: FileList | null | undefined): readonly File[] {
  return Array.from(list ?? []).filter((f) => IMAGE_UPLOAD_TYPES.includes(f.type));
}

/** A file input of the browser that takes several files of the given types. */
function filePicker(types: readonly string[]): HTMLInputElement {
  const picker = document.createElement('input');
  picker.setAttribute('type', 'file');
  picker.setAttribute('accept', types.join(','));
  picker.toggleAttribute('multiple', true);
  return picker;
}

/** The PDF files of a paste or a drop. Other files are ignored. */
function documentFiles(list: FileList | null | undefined): readonly File[] {
  return Array.from(list ?? []).filter((f) => DOCUMENT_UPLOAD_TYPES.includes(f.type));
}

/** The node or mark name and the attributes that `isActive` checks for a format. */
const ACTIVE_CHECK: Record<MarkdownFormat, { readonly name: string; readonly attrs?: Record<string, unknown> }> = {
  heading: { name: 'heading', attrs: { level: 2 } },
  bold: { name: 'bold' },
  italic: { name: 'italic' },
  bulletList: { name: 'bulletList' },
  blockquote: { name: 'blockquote' },
  blackout: { name: 'blackout' },
};

/** Set an attribute, or remove it for `null`. */
function setAttr(el: HTMLElement, name: string, value: string | null): void {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

/**
 * WYSIWYG-Markdown-Editor (Tiptap) im Stil von Nextcloud Collectives: man tippt
 * Markdown-Kürzel (`# `, `- `, `**fett**`) und sieht **sofort** das gerenderte
 * Ergebnis — kein separater Vorschau-Bereich. Ein- und Ausgabe sind Markdown.
 *
 * Imperativ angebunden: Tiptap mountet in das Host-`div`. ``docKey`` identifiziert
 * das aktuell editierte Dokument (z. B. ein TOP); ändert es sich, wird der Inhalt
 * neu geladen, ohne die Eingabe während des Tippens zu überschreiben.
 *
 * GFM tables and images are part of the document (`media.extension.ts`). A table
 * keeps its column alignment; a cell holds one line of inline text. An image shows only
 * with the canonical path `/api/media/images/<uuid>`; any other image reference stays
 * unchanged in the Markdown and shows its alt text. Links `[label](target)` keep their
 * target (web, `mailto:`, a path of the platform); markdown-it keeps a `javascript:` or
 * `data:` target as plain text. With `imageUpload`, a paste or a drop of image files
 * uploads them; `insertImage`, `insertTable`, `insertTimeNote`, `tableCommand`, `pickImage`,
 * `setLink` and `unsetLink` serve a toolbar of the consumer. With `documentUpload`, a
 * paste or a drop of PDF files uploads them, and `pickDocument` and `insertDocument`
 * insert a PDF; the PDF shows as a file badge (`document.extension.ts`) that emits
 * `documentOpen` on a click. A time note
 * (`time-note.extension.ts`) is one grey, centered line with an editable time.
 *
 * While an editable editor has the focus and the cursor is in a table, the table shows
 * its own controls: a grip on the top edge of the cursor's column and one on the start
 * edge of its row, each with a menu (insert before, insert after, delete), a bar below
 * the table that adds a row, a bar at its end that adds a column, and the table menu
 * above that bar (delete the table).
 *
 * With `selectionBar`, a text selection shows a small format bar (`selection-bar.ts`):
 * Fett, Kursiv and Schwärzung below the selection, or above it at the bottom of the
 * visible area. The bar waits while a pointer drags the selection. Alt+F10 moves the
 * focus into the bar, the arrow keys move between its buttons, Esc hides it.
 */
@Component({
  selector: 'app-markdown-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Tiptap creates the editor nodes outside the Angular template, so the emulated
  // scope attribute never reaches them. Every rule is prefixed with `.mde__host` or
  // the element name instead.
  encapsulation: ViewEncapsulation.None,
  imports: [ButtonComponent, ButtonGroupComponent, IconComponent, RowMenuComponent, UiKitTranslatePipe],
  // The controls of a table are placed against the editor element.
  host: {
    '(focusin)': 'focusWithin.set(true)',
    '(focusout)': 'onFocusOut($event)',
  },
  templateUrl: './markdown-editor.component.html',
  styleUrl: './markdown-editor.component.scss',
})
export class MarkdownEditorComponent implements OnDestroy {
  /** Anfangs-/Soll-Markdown des aktuellen Dokuments. */
  readonly value = input<string>('');
  /** Dokument-Schlüssel: ändert er sich, wird ``value`` neu in den Editor geladen. */
  readonly docKey = input<string>('');
  readonly disabled = input<boolean>(false);
  /** Text of the empty document. */
  readonly placeholder = input<string>('');
  /** The tooltip of a segment that the public protocol blacks out. */
  readonly blackoutTitle = input<string>('');
  /** The text after the time of a time note, for example "Uhr". */
  readonly timeNoteSuffix = input<string>('Uhr');
  /** The accessible name of the time field of a time note. */
  readonly timeNoteLabel = input<string>('');
  /**
   * The accessible name of the editable area. The area is a `role="textbox"`, so a
   * screen reader needs a name for it (WCAG 4.1.2).
   */
  readonly ariaLabel = input<string>('');
  /**
   * Text of the empty last line of a document that has content. It shows where the
   * writing continues, the way Nextcloud Collectives does it. Empty means no hint.
   */
  readonly hint = input<string>('');
  /**
   * Find what the consumer knows about the vote of a vote callout, by its question: the
   * caption, the result and the labels (`VoteCalloutInfo`). The cards render again when
   * the resolver changes. `null` shows the plain card.
   */
  readonly voteInfo = input<VoteCalloutResolver | null>(null);
  /**
   * Upload an image file. When set, a paste or a drop of PNG, JPEG, GIF or WebP files
   * uploads each file and inserts the image. `null` ignores image files.
   */
  readonly imageUpload = input<MarkdownImageUploader | null>(null);
  /**
   * Upload a PDF file. When set, a paste or a drop of PDF files uploads each file and
   * inserts its badge. `null` ignores PDF files.
   */
  readonly documentUpload = input<MarkdownDocumentUploader | null>(null);
  /** The page count of an embedded PDF for its badge; `null` shows no count. */
  readonly documentInfo = input<MarkdownDocumentInfo | null>(null);
  /**
   * The known names for the automatic blackout (000969): the editor puts the blackout
   * mark around a known name right after it is typed. The editor reads the function at
   * each typed character, so a list that loads later takes effect. `null` turns it off.
   */
  readonly knownNames = input<(() => readonly KnownName[]) | null>(null);
  /**
   * The commands of the slash menu (spec 002769). A typed `/` at the start of a word shows
   * them at the cursor, and a run emits `slashCommand`. Without commands `/` is plain text.
   */
  readonly slashCommands = input<readonly SlashCommand[]>([]);
  /**
   * Show the format bar at a text selection (app specs 002780-002783): Fett, Kursiv and
   * Schwärzung below the selection, above it at the bottom of the visible area. Alt+F10
   * moves the focus into the bar, Esc hides it.
   */
  readonly selectionBar = input<boolean>(false);
  /** A click, Enter or Space on the badge of an embedded PDF. */
  readonly documentOpen = output<MarkdownDocumentRef>();
  /** The person ran a slash command. The cursor stays where the slash text was. */
  readonly slashCommand = output<string>();

  /** Emittiert das serialisierte Markdown bei jeder Änderung. */
  readonly valueChange = output<string>();

  /**
   * The formats at the cursor or on the selection. A toolbar of the consumer reads it to
   * show a format button as pressed. It changes with every transaction of the editor.
   */
  readonly activeFormats = signal<ReadonlySet<MarkdownFormat>>(new Set());
  /** The cursor is in a table, so a toolbar can show the table edits. */
  readonly inTable = signal(false);
  /** The number of image uploads that still run. */
  readonly uploading = signal(0);

  /** The focus is in the editor or in one of its table controls. */
  protected readonly focusWithin = signal(false);
  /** Where the controls of the table at the cursor go; `null` outside a table. */
  private readonly tablePlace = signal<TableControls | null>(null);
  /** The editable state that the controls follow. */
  private readonly editable = signal(false);
  /** The table controls, while they show. */
  protected readonly tableControls = computed(() =>
    this.editable() && this.focusWithin() ? this.tablePlace() : null,
  );

  /** Where the format bar of the selection goes; `null` without a text selection. */
  private readonly selectionPlace = signal<SelectionBarPlace | null>(null);
  /** A pointer drags a selection: the bar waits for the release (002782). */
  private readonly pointerDown = signal(false);
  /** Esc hid the bar; a new selection shows it again. */
  private readonly barDismissed = signal(false);
  /** The selection the bar was last placed for, to see a new selection. */
  private lastSelection = '';
  /** The size of the bar as it rendered last, for the flip and the clamp. */
  private barSize = { width: 136, height: 48 };
  /** The format bar of the selection, while it shows. */
  protected readonly selectionBarPlace = computed(() =>
    this.selectionBar() &&
    this.editable() &&
    this.focusWithin() &&
    !this.pointerDown() &&
    !this.barDismissed()
      ? this.selectionPlace()
      : null,
  );
  protected readonly selectionTools = SELECTION_TOOLS;
  private readonly selectionBarEl = viewChild<ElementRef<HTMLElement>>('selectionBar');

  /** The slash menu (spec 002769): its state follows the transactions of the editor. */
  protected readonly slash = new SlashMenu(
    () => this.slashCommands(),
    (id) => this.slashCommand.emit(id),
  );
  /** The slash menu, while it shows. */
  protected readonly slashMenu = computed(() =>
    this.editable() && this.focusWithin() ? this.slash.state() : null,
  );
  /** The ID of the list box, one per editor on the page. */
  protected readonly slashId = `mde-slash-${Math.random().toString(36).slice(2, 10)}`;
  /** Counts the scrolls and resizes while the slash menu is open. */
  private readonly slashScrolled = signal(0);
  private readonly slashList = viewChild<ElementRef<HTMLElement>>('slashList');

  private readonly intl = inject(UI_KIT_INTL);
  protected readonly columnMenu = computed(() => this.menuOf(COLUMN_ITEMS));
  protected readonly rowMenu = computed(() => this.menuOf(ROW_ITEMS));
  protected readonly tableMenu = computed(() => this.menuOf(TABLE_ITEMS));

  private readonly frame = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  /** Places the table controls again when the text or the width changes. */
  private resize: ResizeObserver | null = null;
  private editor: Editor | null = null;
  private loadedKey: string | null = null;
  private emitting = false;
  /** The vote cards on screen, to render them again with a new resolver. */
  private readonly voteViews = new Set<VoteCalloutView>();

  constructor() {
    // A wide table scrolls sideways in its wrapper. A scroll does not bubble, so the
    // listener catches it on the way down.
    const onScroll = (): void => {
      this.placeTableControls();
      this.placeSelectionBar();
    };
    this.frame.nativeElement.addEventListener('scroll', onScroll, { capture: true, passive: true });
    // The bar of a selection shows when the pointer that drags the selection is released,
    // also outside the editor.
    const doc = this.frame.nativeElement.ownerDocument;
    doc.addEventListener('pointerup', this.onPointerUp, { passive: true });
    doc.addEventListener('pointercancel', this.onPointerUp, { passive: true });
    // The buttons of the bar are not in the Tab order (002783): Alt+F10 reaches them. The
    // size of the rendered bar corrects its place at the edges.
    afterRenderEffect(() => {
      const bar = this.selectionBarEl()?.nativeElement;
      if (!bar) return;
      bar.querySelectorAll('button').forEach((button) => (button.tabIndex = -1));
      const size = { width: bar.offsetWidth, height: bar.offsetHeight };
      if (size.width === this.barSize.width && size.height === this.barSize.height) return;
      this.barSize = size;
      this.placeSelectionBar();
    });
    // A press outside the slash menu closes it, and a scroll places it at the caret again.
    watchAnchoredPopover({
      isOpen: () => this.slash.state() !== null,
      inside: () => [this.slashList()?.nativeElement],
      close: () => this.slash.close(),
      follow: () => this.slashScrolled.update((n) => n + 1),
    });
    // Editor lazy aufbauen, sobald das Host-Element existiert, und auf
    // docKey/disabled reagieren.
    effect(() => {
      const el = this.host().nativeElement;
      const key = this.docKey();
      const disabled = this.disabled();
      if (!this.editor) {
        this.editor = new Editor({
          element: el,
          extensions: [
            StarterKit,
            Markdown.configure({ html: false }),
            // Every empty paragraph gets the text as `data-placeholder`. The styles
            // show the text on the first line of an empty document. In a document
            // with content they show the hint on the empty line of the cursor while
            // the editor has the focus (`has-focus`), else on the empty last line.
            // All only while editable.
            Placeholder.configure({
              showOnlyCurrent: false,
              placeholder: ({ editor }) => (editor.isEmpty ? this.placeholder() : this.hint()),
            }),
            // The top-level block of the cursor, while the editor has the focus. The
            // class of the placeholder cannot carry it: the placeholder updates only
            // the changed range and keeps the class of the line the cursor left.
            Focus.configure({ mode: 'shallowest' }),
            VoteCallout.configure({
              resolver: () => this.voteInfo(),
              views: this.voteViews,
            }),
            InlineMathMarkdown.configure({ katexOptions: KATEX_OPTIONS }),
            BlockMathMarkdown.configure({ katexOptions: KATEX_OPTIONS }),
            MarkdownTable,
            MarkdownTableRow,
            MarkdownTableHeader,
            MarkdownTableCell,
            MarkdownImage,
            Blackout.configure({ title: () => this.blackoutTitle() }),
            BlackoutBlock.configure({ title: () => this.blackoutTitle() }),
            AutoBlackout.configure({ names: () => this.knownNames()?.() ?? null }),
            TimeNote.configure({
              suffix: () => this.timeNoteSuffix(),
              timeLabel: () => this.timeNoteLabel(),
            }),
            DocumentRef.configure({
              info: () => this.documentInfo(),
              open: (ref) => this.documentOpen.emit(ref),
              pagesText: (n) =>
                n === 1
                  ? this.intl.translate('editorDocument.page')
                  : this.intl.translate('editorDocument.pages', { n }),
              openLabel: (name) => this.intl.translate('editorDocument.open', { name }),
            }),
          ],
          editorProps: {
            transformPastedHTML: (html) => stripForeignImages(html),
            handlePaste: (_view, event) => this.onPasteFiles(event),
            handleKeyDown: (view, event) =>
              this.slash.onKeyDown(view, event) || this.onSelectionKey(event),
            handleDOMEvents: {
              pointerdown: (_view, event) => {
                if (event.button === 0) this.pointerDown.set(true);
                return false;
              },
            },
            handleDrop: (view, event, _slice, moved) => this.onDropFiles(view, event, moved),
          },
          content: this.value(),
          editable: !disabled,
          onUpdate: ({ editor }) => {
            if (this.emitting) return;
            this.valueChange.emit(this.toMarkdown(editor));
          },
          onTransaction: ({ editor, transaction }) => {
            this.readFormats(editor);
            this.slash.onTransaction(editor.view, transaction);
          },
        });
        this.loadedKey = key;
        this.editable.set(!disabled);
        this.ensureTrailingLine();
        if (typeof ResizeObserver !== 'undefined') {
          this.resize = new ResizeObserver(() => {
            this.placeTableControls();
            this.placeSelectionBar();
          });
          this.resize.observe(this.editor.view.dom);
        }
        return;
      }
      this.editable.set(!disabled);
      // `false`: no update event. Tiptap emits one by default, and this effect runs on
      // every change of the document key, before the new content loads: the old text then
      // went out as a change of the new document, also from an editor that is read-only.
      if (this.editor.isEditable === disabled) this.editor.setEditable(!disabled, false);
      // Dokument gewechselt → Inhalt neu laden (ohne valueChange auszulösen).
      if (key !== this.loadedKey) {
        this.loadedKey = key;
        this.emitting = true;
        this.editor.commands.setContent(this.value());
        this.emitting = false;
        this.ensureTrailingLine();
      }
    });
    // An editable editor is a multi-line `role="textbox"` with the accessible name. A
    // read-only editor is plain content, as the Markdown view is, because a name or a
    // textbox role on content that nobody can edit only confuses a screen reader.
    // ProseMirror resets only the attributes it set itself, and this effect comes after
    // the one that creates the editor and sets `editable`, so it has the last word.
    effect(() => {
      const label = this.ariaLabel();
      const editable = !this.disabled();
      const dom = this.editor?.view.dom;
      if (!dom) return;
      setAttr(dom, 'role', editable ? 'textbox' : null);
      setAttr(dom, 'aria-multiline', editable ? 'true' : null);
      setAttr(dom, 'aria-label', editable && label ? label : null);
    });
  }

  /**
   * The slash menu goes into the top layer and below the caret, or above it when it does
   * not fit below. It runs after the render, so the place follows the height of the list,
   * and again after a scroll: the editor scrolls the caret into view after a key press.
   */
  private readonly slashPlace = afterRenderEffect((onCleanup) => {
    this.slashScrolled();
    const menu = this.slashMenu();
    const el = this.slashList()?.nativeElement;
    const view = this.editor?.view;
    const dom = view?.dom;
    if (dom) {
      setAttr(dom, 'aria-controls', menu ? this.slashId : null);
      setAttr(dom, 'aria-activedescendant', menu ? `${this.slashId}-${menu.active}` : null);
    }
    if (!menu || !el || !view) return;
    showInTopLayer(el);
    const place = (): void => {
      const { left, top, bottom } = view.coordsAtPos(menu.from);
      const at = placeBelow({ left, right: left, top, bottom } as DOMRect, el.getBoundingClientRect(), {
        gap: 6,
      });
      el.style.setProperty('left', `${at.left}px`);
      el.style.setProperty('top', `${at.top}px`);
    };
    place();
    // The text can move without a scroll or a resize, for example when a line above it
    // changes its height, so the menu follows the caret while it is open.
    const timer = setInterval(place, SLASH_FOLLOW_MS);
    onCleanup(() => clearInterval(timer));
  });

  /** Run the command of a pressed row of the slash menu. */
  protected runSlash(id: string): void {
    const view = this.editor?.view;
    if (view) this.slash.pick(view, id);
  }

  /**
   * A card reads the resolver when it renders. A new resolver (for example after a vote
   * closed) renders the cards on screen again; the document does not change.
   */
  private readonly voteInfoEffect = effect(() => {
    this.voteInfo();
    for (const view of this.voteViews) view.render();
  });

  /**
   * Switch a format at the cursor or on the selection, as the Markdown shortcuts do. The
   * edit goes through the normal update path, so `valueChange` emits the new Markdown. A
   * read-only editor does nothing.
   */
  toggleFormat(format: MarkdownFormat): void {
    this.runFormat(format, true);
  }

  /**
   * Switch a format; `focus` moves the focus to the text first. A button of the format
   * bar keeps the focus where it is, so a keyboard user stays in the bar (002783).
   */
  private runFormat(format: MarkdownFormat, focus: boolean): void {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return;
    const chain = focus ? editor.chain().focus() : editor.chain();
    switch (format) {
      case 'heading':
        chain.toggleHeading({ level: 2 }).run();
        break;
      case 'bold':
        chain.toggleBold().run();
        break;
      case 'italic':
        chain.toggleItalic().run();
        break;
      case 'bulletList':
        chain.toggleBulletList().run();
        break;
      case 'blockquote':
        chain.toggleBlockquote().run();
        break;
      case 'blackout':
        chain.toggleBlackout().run();
        break;
    }
  }

  /**
   * Insert an image at the cursor. Only the canonical path `/api/media/images/<uuid>`
   * is accepted; any other source inserts nothing and returns false.
   */
  insertImage(src: string, alt = ''): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable || !isMediaImageSrc(src)) return false;
    return editor
      .chain()
      .focus()
      .insertContent({ type: 'image', attrs: { src, alt } })
      .run();
  }

  /**
   * Make the selection a link to `href`, or change the link at the cursor. Only
   * `http:`, `https:`, `mailto:`, a path of the platform (`/antraege/123`) and an anchor
   * (`#top`) are accepted; any other target (`javascript:`, `data:`, `//host`) changes
   * nothing and returns false. An empty selection outside a link inserts the target as
   * its own label.
   */
  setLink(href: string): boolean {
    const editor = this.editor;
    const target = href.trim();
    if (!editor || !editor.isEditable || !isSafeHref(target)) return false;
    const chain = editor.chain().focus();
    if (editor.state.selection.empty && !editor.isActive('link')) {
      return chain
        .insertContent({ type: 'text', text: target, marks: [{ type: 'link', attrs: { href: target } }] })
        .run();
    }
    return chain.extendMarkRange('link').setLink({ href: target }).run();
  }

  /** Remove the link at the cursor or on the selection; the text stays. */
  unsetLink(): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return false;
    return editor.chain().focus().extendMarkRange('link').unsetLink().run();
  }

  /**
   * Insert a time note (`> [!anmerkung HH:MM]`) after the block of the cursor and put the
   * cursor in its text. A time that is no `HH:MM` inserts nothing and returns false.
   */
  insertTimeNote(time: string): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return false;
    return editor.chain().focus().insertTimeNote(time).run();
  }

  /** Insert a table with a header row at the cursor. */
  insertTable(rows = 3, cols = 3): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return false;
    return editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
  }

  /** Edit the table at the cursor. Outside a table it does nothing and returns false. */
  tableCommand(command: MarkdownTableCommand): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return false;
    const chain = editor.chain().focus();
    switch (command) {
      case 'addRowBefore':
        return chain.addRowBefore().run();
      case 'addRowAfter':
        return chain.addRowAfter().run();
      case 'addColumnBefore':
        return chain.addColumnBefore().run();
      case 'addColumnAfter':
        return chain.addColumnAfter().run();
      case 'deleteRow':
        return chain.deleteRow().run();
      case 'deleteColumn':
        return chain.deleteColumn().run();
      case 'deleteTable':
        return chain.deleteTable().run();
    }
  }

  /** A table control ran its command: rows, columns or the whole table. */
  protected onTableMenu(item: RowMenuItem): void {
    this.tableCommand(item.id as MarkdownTableCommand);
  }

  /** A bar of the table: add a row below the table or a column at its end. */
  protected appendTable(what: 'row' | 'column'): void {
    const editor = this.editor;
    if (!editor || !editor.isEditable) return;
    appendToTable(editor, what);
  }

  /** The focus left the editor and its table controls: the controls hide. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && this.frame.nativeElement.contains(next)) return;
    this.focusWithin.set(false);
    this.pointerDown.set(false);
    this.slash.close();
  }

  /** A button of the format bar: switch its format on the selection (002781). */
  protected onSelectionTool(format: MarkdownFormat): void {
    this.runFormat(format, false);
  }

  /**
   * Keys in the text for the format bar (002783): Esc hides the bar, Alt+F10 moves the
   * focus to its first button.
   */
  private onSelectionKey(event: KeyboardEvent): boolean {
    if (!this.selectionBarPlace()) return false;
    if (event.key === 'Escape') {
      this.barDismissed.set(true);
      return true;
    }
    if (event.key === 'F10' && event.altKey) {
      this.selectionButtons()[0]?.focus();
      return true;
    }
    return false;
  }

  /**
   * Keys in the format bar (002783): the arrow keys, Home and End move the focus between
   * the buttons, Esc hides the bar and returns to the text with the same selection.
   */
  protected onSelectionBarKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.editor?.commands.focus();
      this.barDismissed.set(true);
      return;
    }
    const buttons = this.selectionButtons();
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    const n = buttons.length;
    const moves: Record<string, number> = {
      ArrowRight: (at + 1) % n,
      ArrowDown: (at + 1) % n,
      ArrowLeft: (at - 1 + n) % n,
      ArrowUp: (at - 1 + n) % n,
      Home: 0,
      End: n - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons[next]?.focus();
  }

  /** The buttons of the format bar, in their order. */
  private selectionButtons(): HTMLButtonElement[] {
    const bar = this.selectionBarEl()?.nativeElement;
    return bar ? Array.from(bar.querySelectorAll('button')) : [];
  }

  /** The pointer that dragged a selection is released: the bar may show. */
  private readonly onPointerUp = (): void => {
    if (!this.pointerDown()) return;
    this.pointerDown.set(false);
    this.placeSelectionBar();
  };

  /** Measure where the format bar of the selection goes (002782). */
  private placeSelectionBar(): void {
    const editor = this.editor;
    if (!editor || !this.selectionBar()) {
      if (this.selectionPlace()) this.selectionPlace.set(null);
      return;
    }
    const { from, to } = editor.state.selection;
    const key = `${from}:${to}`;
    if (key !== this.lastSelection) {
      this.lastSelection = key;
      if (this.barDismissed()) this.barDismissed.set(false);
    }
    const next = measureSelectionBar(editor, this.frame.nativeElement, this.barSize);
    const prev = this.selectionPlace();
    if (prev === next) return;
    if (prev && next && prev.left === next.left && prev.top === next.top && prev.above === next.above) {
      return;
    }
    this.selectionPlace.set(next);
  }

  /** Measure where the controls of the table at the cursor go. */
  protected placeTableControls(): void {
    const editor = this.editor;
    const next = editor ? measureTableControls(editor, this.frame.nativeElement) : null;
    const prev = this.tablePlace();
    if (prev === next) return;
    if (prev && next && (Object.keys(next) as (keyof TableControls)[]).every((k) => prev[k] === next[k])) {
      return;
    }
    this.tablePlace.set(next);
  }

  private menuOf(items: readonly TableMenuItem[]): RowMenuSection[] {
    this.intl.lang();
    return [
      {
        items: items.map((item) => ({
          id: item.id,
          icon: item.icon,
          danger: item.danger,
          label: this.intl.translate(item.label),
        })),
      },
    ];
  }

  /** Open the file dialog of the browser and upload the chosen images (`imageUpload`). */
  pickImage(): void {
    if (!this.imageUpload() || !this.editor?.isEditable) return;
    const picker = filePicker(IMAGE_UPLOAD_TYPES);
    picker.addEventListener('change', () => void this.uploadImages(imageFiles(picker.files)));
    picker.click();
  }

  /**
   * Upload image files one after the other and insert each image when its upload ends:
   * at `pos`, or at the cursor. Files of another type are ignored. Resolves to the
   * number of inserted images.
   */
  async uploadImages(files: readonly File[], pos?: number): Promise<number> {
    const upload = this.imageUpload();
    const images = files.filter((f) => IMAGE_UPLOAD_TYPES.includes(f.type));
    if (!upload || !images.length) return 0;
    let at = pos;
    let inserted = 0;
    this.uploading.update((n) => n + images.length);
    for (const file of images) {
      try {
        const ref = await upload(file);
        const editor = this.editor;
        if (!editor || !editor.isEditable || !isMediaImageSrc(ref.src)) continue;
        const node = { type: 'image', attrs: { src: ref.src, alt: ref.alt } };
        if (at === undefined) {
          if (editor.chain().focus().insertContent(node).run()) inserted++;
        } else {
          at = Math.min(at, editor.state.doc.content.size);
          const before = editor.state.doc.content.size;
          if (editor.chain().insertContentAt(at, node).run()) {
            inserted++;
            at += editor.state.doc.content.size - before;
          }
        }
      } catch {
        // The uploader reported the error; the image is not inserted.
      } finally {
        this.uploading.update((n) => n - 1);
      }
    }
    return inserted;
  }

  /** The files of a paste or a drop that an uploader of the consumer takes. */
  private uploadable(list: FileList | null | undefined): {
    readonly images: readonly File[];
    readonly documents: readonly File[];
  } {
    return {
      images: this.imageUpload() ? imageFiles(list) : [],
      documents: this.documentUpload() ? documentFiles(list) : [],
    };
  }

  /** A paste with image or PDF files uploads them instead of the pasted content. */
  private onPasteFiles(event: ClipboardEvent): boolean {
    const { images, documents } = this.uploadable(event.clipboardData?.files);
    if (!images.length && !documents.length) return false;
    event.preventDefault();
    void this.uploadImages(images).then(() => this.uploadDocuments(documents));
    return true;
  }

  /** A drop of image or PDF files from outside uploads them at the drop position. */
  private onDropFiles(view: EditorView, event: DragEvent, moved: boolean): boolean {
    if (moved) return false;
    const { images, documents } = this.uploadable(event.dataTransfer?.files);
    if (!images.length && !documents.length) return false;
    event.preventDefault();
    const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
    void this.uploadImages(images, pos).then(() => this.uploadDocuments(documents, pos));
    return true;
  }

  /** Open the file dialog of the browser and upload the chosen PDFs (`documentUpload`). */
  pickDocument(): void {
    if (!this.documentUpload() || !this.editor?.isEditable) return;
    const picker = filePicker(DOCUMENT_UPLOAD_TYPES);
    picker.addEventListener('change', () => void this.uploadDocuments(documentFiles(picker.files)));
    picker.click();
  }

  /**
   * Upload PDF files one after the other and insert the badge of each when its upload
   * ends: at `pos`, or at the cursor. Files of another type are ignored. Resolves to the
   * number of inserted badges.
   */
  async uploadDocuments(files: readonly File[], pos?: number): Promise<number> {
    const upload = this.documentUpload();
    const pdfs = files.filter((f) => DOCUMENT_UPLOAD_TYPES.includes(f.type));
    if (!upload || !pdfs.length) return 0;
    this.uploading.update((n) => n + pdfs.length);
    const results = await pdfs.reduce<Promise<readonly (MarkdownDocumentRef | null)[]>>(
      async (done, file) => {
        const list = await done;
        const ref = await upload(file).catch(() => null);
        this.uploading.update((n) => n - 1);
        if (ref && this.insertDocumentAt(ref, pos)) return [...list, ref];
        return list;
      },
      Promise.resolve([]),
    );
    return results.length;
  }

  /**
   * Insert the badge of an embedded PDF at the cursor, or at `pos`. Only the canonical
   * path `/api/media/documents/<uuid>` is accepted; any other source inserts nothing.
   */
  insertDocument(src: string, name: string): boolean {
    return this.insertDocumentAt({ src, name });
  }

  private insertDocumentAt(ref: MarkdownDocumentRef, pos?: number): boolean {
    const editor = this.editor;
    if (!editor || !editor.isEditable || !isMediaDocumentSrc(ref.src)) return false;
    const content = [
      { type: 'documentRef', attrs: { src: ref.src, name: ref.name } },
      { type: 'text', text: ' ' },
    ];
    if (pos === undefined) return editor.chain().focus().insertContent(content).run();
    return editor
      .chain()
      .insertContentAt(Math.min(pos, editor.state.doc.content.size), content)
      .run();
  }

  /** Read the formats at the cursor into `activeFormats`. */
  private readFormats(editor: Editor): void {
    this.placeTableControls();
    this.placeSelectionBar();
    const inTable = editor.isActive('table');
    if (inTable !== this.inTable()) this.inTable.set(inTable);
    const next = new Set(
      FORMATS.filter(
        (f) =>
          editor.isActive(ACTIVE_CHECK[f].name, ACTIVE_CHECK[f].attrs ?? {}) ||
          (f === 'blackout' && inBlackoutBlock(editor.state)),
      ),
    );
    const prev = this.activeFormats();
    if (FORMATS.every((f) => next.has(f) === prev.has(f))) return;
    this.activeFormats.set(next);
  }

  /**
   * End the document with an empty paragraph. `TrailingNode` adds it on the first
   * edit only, so a freshly loaded document would show no line to continue on.
   */
  private ensureTrailingLine(): void {
    const editor = this.editor;
    if (!editor) return;
    const last = editor.state.doc.lastChild;
    if (last?.type.name === 'paragraph' && last.content.size === 0) return;
    const paragraph = editor.schema.nodes['paragraph'].create();
    this.emitting = true;
    editor.view.dispatch(editor.state.tr.insert(editor.state.doc.content.size, paragraph));
    this.emitting = false;
  }

  ngOnDestroy(): void {
    const doc = this.frame.nativeElement.ownerDocument;
    doc.removeEventListener('pointerup', this.onPointerUp);
    doc.removeEventListener('pointercancel', this.onPointerUp);
    this.resize?.disconnect();
    this.resize = null;
    this.editor?.destroy();
    this.editor = null;
  }

  /** Markdown aus dem Tiptap-Markdown-Storage holen (untypisiert in Tiptap). */
  private toMarkdown(editor: Editor): string {
    const storage = editor.storage as unknown as Record<
      string,
      { getMarkdown?: () => string }
    >;
    return storage['markdown']?.getMarkdown?.() ?? '';
  }
}
