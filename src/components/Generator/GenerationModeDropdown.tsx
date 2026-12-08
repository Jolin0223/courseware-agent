import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight, Presentation, MessagesSquare, Sparkles, SlidersHorizontal } from 'lucide-react';
import { generationModeOptions } from '../../data/augustDemoData';
import './augustDemo.css';

interface GenerationModeDropdownProps {
  value?: string;
  onChange: (modeId: string) => void;
  disabled?: boolean;
  workMode?: 'generate' | 'discuss';
  onWorkModeChange?: (mode: 'generate' | 'discuss') => void;
  variant?: 'adjust' | 'input';
}

export default function GenerationModeDropdown({
  value,
  onChange,
  disabled,
  variant = 'adjust',
  workMode,
  onWorkModeChange,
}: GenerationModeDropdownProps) {
  const [open, setOpen] = useState(false);
  const [tiersOpen, setTiersOpen] = useState(false);
  const [tierStyle, setTierStyle] = useState<CSSProperties>({});
  const generationRef = useRef<HTMLButtonElement>(null);
  const tierRef = useRef<HTMLDivElement>(null);
  const openTiers = () => {
    const rect = generationRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuRect = popoverRef.current!.getBoundingClientRect();
    const width = Math.min(164, window.innerWidth - 24);
    const left = menuRect.right + width + 6 <= window.innerWidth - 12
      ? menuRect.right + 4 : Math.max(12, menuRect.left - width - 4);
    setTierStyle({left, top:Math.max(12, Math.min(rect.top - 5, window.innerHeight - 144)), width});
    setTiersOpen(true);
  };
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});
  const selectedMode = generationModeOptions.find(mode => mode.id === value)
    || generationModeOptions.find(mode => mode.id === 'smart')
    || generationModeOptions[0];

  const discussing = workMode === 'discuss';
  const workLabel = discussing ? '对话模式' : '生成课件';
  const close = () => { setTiersOpen(false); setOpen(false); triggerRef.current?.focus(); };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(workMode ? 210 : 320, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.right - width), Math.max(12, window.innerWidth - width - 12));
    // Choose the side by actual available space, including the input toolbar.
    const above = Math.max(0, rect.top - 18);
    const below = Math.max(0, window.innerHeight - rect.bottom - 18);
    const menuHeight = (popoverRef.current?.scrollHeight ?? 320) + 2;
    const openUpward = below < menuHeight && above > below;
    setPopoverStyle({
      left,
      width,
      maxHeight: openUpward ? above : below,
      overflowY: 'auto',
      boxSizing: 'border-box',
      overscrollBehavior: 'contain',
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
    });
  }, [workMode]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft' && tierRef.current?.contains(document.activeElement)) {
        event.preventDefault(); setTiersOpen(false); generationRef.current?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const menu = document.activeElement?.closest('[role="menu"]') || popoverRef.current;
        const buttons = Array.from(menu?.querySelectorAll<HTMLButtonElement>('button') || []).filter(button => button.closest('[role="menu"]') === menu);
        if (!buttons.length) return;
        event.preventDefault();
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
      }
    };
    const handlePositionChange = () => { setTiersOpen(false); updatePosition(); };
    updatePosition();
    popoverRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({preventScroll:true});
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handlePositionChange);
    window.addEventListener('scroll', handlePositionChange, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handlePositionChange);
      window.removeEventListener('scroll', handlePositionChange, true);
    };
  }, [open, updatePosition]);

  return (
    <div className={variant === 'input' ? 'aug-input-mode-control' : 'aug-adjust-mode-control'}>
      <button
        ref={triggerRef}
        type="button"
        className={variant === 'input' ? 'aug-input-mode-trigger' : 'aug-adjust-mode-trigger'}
        disabled={disabled}
        onClick={() => {
          setTiersOpen(false);
          if (!open) updatePosition();
          setOpen(current => !current);
        }}
        aria-label={workMode ? `工作模式：${workLabel}${discussing ? '' : '，' + selectedMode.name}` : variant === 'input' ? `生成模式：${selectedMode.name}` : `生成设置，当前${selectedMode.name}`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {workMode ? (discussing ? <MessagesSquare size={15} /> : <Presentation size={15} />) : variant === 'input' ? <Sparkles size={15} /> : <SlidersHorizontal size={14} />}
        <span>{workMode ? workLabel : variant === 'input' ? selectedMode.name : '生成设置'}</span>
        {workMode && !discussing && <small className="nv-tier-label">{selectedMode.name.replace('生成','')}</small>}
        {variant === 'input' && <ChevronDown size={13} />}
      </button>
      {open && createPortal(
        <div
          ref={popoverRef}
          className={workMode ? 'nv-work-menu' : 'aug-mode-popover aug-adjust-mode-popover'}
          role="menu"
          aria-label={workMode ? '工作模式' : variant === 'input' ? '选择生成模式' : '调整风格生成模式'}
          style={popoverStyle}
        >
          {variant === 'adjust' && (
            <div className="aug-adjust-mode-popover-header">
              <span>
                <b>生成模式</b>
                <small>默认沿用当前课件，无需修改</small>
              </span>
              <em>{selectedMode.name}</em>
            </div>
          )}
          {workMode && <>
            <div className="nv-work-generate">
              <button ref={generationRef} type="button" role="menuitem" aria-haspopup="menu" aria-expanded={tiersOpen}
                onMouseEnter={openTiers} onClick={openTiers}
                onKeyDown={event => {
                  if (event.key === 'ArrowRight') {
                    event.preventDefault(); openTiers();
                    requestAnimationFrame(() => tierRef.current?.querySelector<HTMLButtonElement>('button')?.focus());
                  }
                }}>
                <Presentation size={16}/>生成课件
                <ChevronRight size={14} className="nv-cascade-arrow"/>
              </button>
              {tiersOpen && <div ref={tierRef} className="nv-work-submenu" role="menu" aria-label="生成档位" style={tierStyle}>
                {generationModeOptions.map(mode => (
                  <button key={mode.id} type="button" role="menuitemradio"
                    aria-label={mode.name} aria-checked={!discussing && mode.id === selectedMode.id}
                    onClick={() => { onWorkModeChange?.('generate'); onChange(mode.id); close(); }}>
                    {mode.name}
                    {!discussing && mode.id === selectedMode.id && <Check size={14}/>}
                  </button>
                ))}
              </div>}
            </div>
            <div className="nv-work-discuss" onMouseEnter={() => setTiersOpen(false)}>
              <button type="button" role="menuitemradio" aria-checked={discussing}
                onClick={() => { onWorkModeChange?.('discuss'); close(); }}>
                <MessagesSquare size={16}/>对话模式
                {discussing && <Check size={14}/>}
              </button>
            </div>
          </>}
          {!workMode && <div className="aug-tier-list" role="group" aria-label="生成档位">
          {generationModeOptions.map(mode => {
            const selected = mode.id === selectedMode.id;
            return (
              <button
                key={mode.id}
                type="button"
                className={selected ? 'is-selected' : ''}
                onClick={() => {
                  onChange(mode.id);
                  close();
                }}
                role="menuitemradio"
                aria-checked={selected}
              >
                <span>
                  <b>{mode.name}</b>
                  {!workMode && <small>{mode.description}</small>}
                </span>
                {!workMode && <em>{mode.tag}</em>}
                {selected && <Check size={15} />}
              </button>
            );
          })}</div>}
        </div>,
        document.body,
      )}
    </div>
  );
}
