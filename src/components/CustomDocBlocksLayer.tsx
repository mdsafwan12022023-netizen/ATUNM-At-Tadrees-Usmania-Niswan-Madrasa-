import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { GripVertical, Trash2 } from 'lucide-react';
import { CustomDocBlock } from '../types/erp';

interface CustomDocBlocksLayerProps {
  pages: HTMLElement[];
  blocks: CustomDocBlock[];
  editingActive: boolean;
  selectedBlockId: string | null;
  zoomFactor?: number;
  onSelectBlock: (blockId: string) => void;
  onUpdateBlock: (blockId: string, patch: Partial<CustomDocBlock>) => void;
  onDeleteBlock: (blockId: string) => void;
}

export const CustomDocBlocksLayer: React.FC<CustomDocBlocksLayerProps> = ({
  pages,
  blocks,
  editingActive,
  selectedBlockId,
  zoomFactor = 1,
  onSelectBlock,
  onUpdateBlock,
  onDeleteBlock,
}) => {
  const dragState = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (blocks.length === 0 || pages.length === 0) return null;

  const startDrag = (e: React.PointerEvent, block: CustomDocBlock) => {
    if (!editingActive) return;
    e.stopPropagation();
    onSelectBlock(block.id);
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture?.(e.pointerId);
    dragState.current = {
      id: block.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: block.x,
      origY: block.y,
    };
  };

  const onPointerMove = (e: React.PointerEvent, block: CustomDocBlock) => {
    const st = dragState.current;
    if (!st || st.id !== block.id) return;
    const dx = (e.clientX - st.startX) / (zoomFactor || 1);
    const dy = (e.clientY - st.startY) / (zoomFactor || 1);
    onUpdateBlock(block.id, {
      x: Math.max(0, Math.round(st.origX + dx)),
      y: Math.max(0, Math.round(st.origY + dy)),
    });
  };

  const endDrag = (e: React.PointerEvent) => {
    if (dragState.current) {
      dragState.current = null;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore release error
      }
    }
  };

  return (
    <>
      {blocks.map((block) => {
        const pageEl = pages[block.pageIndex] || pages[0];
        if (!pageEl) return null;
        const isSelected = editingActive && selectedBlockId === block.id;

        const blockNode = (
          <div
            key={block.id}
            data-ve-custom-id={block.id}
            onClick={(e) => {
              if (!editingActive) return;
              e.stopPropagation();
              onSelectBlock(block.id);
            }}
            style={{
              position: 'absolute',
              left: `${block.x}px`,
              top: `${block.y}px`,
              width: block.width ? `${block.width}px` : undefined,
              zIndex: isSelected ? 45 : 35,
              fontSize: `${block.fontSizePx}px`,
              fontWeight: block.fontWeight || (block.kind === 'badge' ? '700' : '600'),
              fontStyle: block.fontStyle || 'normal',
              textDecoration: block.textDecoration || 'none',
              textAlign: block.textAlign || 'left',
              lineHeight: block.lineHeight || 1.45,
              color: block.color,
              backgroundColor: block.bgColor && block.bgColor !== 'transparent' ? block.bgColor : undefined,
              borderColor: block.borderColor || undefined,
              borderWidth: block.borderWidthPx ? `${block.borderWidthPx}px` : undefined,
              borderStyle: block.borderWidthPx ? 'solid' : undefined,
              borderRadius: block.borderRadiusPx !== undefined ? `${block.borderRadiusPx}px` : undefined,
              padding: block.paddingPx !== undefined ? `${block.paddingPx}px` : undefined,
              fontFamily: 'var(--erp-font-family)',
              whiteSpace: 'pre-wrap',
              outline: isSelected
                ? '2px solid #0d9488'
                : editingActive
                ? '1px dashed rgba(13, 148, 136, 0.5)'
                : 'none',
              outlineOffset: '2px',
              boxSizing: 'border-box',
              cursor: editingActive ? 'move' : 'default',
            }}
            className="ve-custom-block select-none print:outline-none"
          >
            {isSelected && (
              <div
                className="no-print ve-editor-chrome absolute -top-6 right-0 flex items-center gap-1 bg-teal-700 text-white rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-md z-50"
                onClick={(e) => e.stopPropagation()}
              >
                <span
                  onPointerDown={(e) => startDrag(e, block)}
                  onPointerMove={(e) => onPointerMove(e, block)}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="cursor-grab active:cursor-grabbing flex items-center gap-0.5 px-0.5"
                  title="Drag to move"
                >
                  <GripVertical className="w-3 h-3" />
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteBlock(block.id);
                  }}
                  className="hover:text-rose-200 p-0.5"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {block.kind === 'image' && block.imageSrc ? (
              <img
                src={block.imageSrc}
                alt="Custom"
                draggable={false}
                onPointerDown={(e) => startDrag(e, block)}
                onPointerMove={(e) => onPointerMove(e, block)}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{ width: '100%', height: 'auto', display: 'block', borderRadius: block.borderRadiusPx ? `${block.borderRadiusPx}px` : undefined }}
              />
            ) : (
              <div
                contentEditable={editingActive}
                suppressContentEditableWarning
                onPointerDown={(e) => {
                  // Drag when holding Alt or clicking non-focused block wrapper; allow click-to-type inside
                  if (document.activeElement !== e.currentTarget) {
                    startDrag(e, block);
                  }
                }}
                onPointerMove={(e) => onPointerMove(e, block)}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onInput={(e) => {
                  const nextText = (e.currentTarget.innerText ?? e.currentTarget.textContent ?? '').replace(/\r\n/g, '\n');
                  onUpdateBlock(block.id, { text: nextText });
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const plain = e.clipboardData.getData('text/plain');
                  document.execCommand('insertText', false, plain);
                }}
                className="outline-none cursor-text min-w-[24px] min-h-[16px]"
              >
                {block.text}
              </div>
            )}
          </div>
        );

        return createPortal(blockNode, pageEl);
      })}
    </>
  );
};
