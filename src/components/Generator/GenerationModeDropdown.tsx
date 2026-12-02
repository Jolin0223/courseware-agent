import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Presentation, MessagesSquare, Sparkles, SlidersHorizontal } from 'lucide-react';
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
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});
  const selectedMode = generationModeOptions.find(mode => mode.id === value)
    || generationModeOptions.find(mode => mode.id === 'smart')
    || generationModeOptions[0];

  const discussing = workMode === 'discuss';
  const workLabel = discussing ? '对话模式' : '生成课件';
  const close = () => { setOpen(false); triggerRef.current?.focus(); };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(workMode ? 210 : 320, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.right - width), Math.max(12, window.innerWidth - width - 12));
    const openUpward = (workMode || variant === 'adjust') && rect.top > window.innerHeight - rect.bottom && window.innerHeight - rect.bottom < 320;
    setPopoverStyle({
      left,
      width,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
    });
  }, [variant, workMode]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const buttons = Array.from(popoverRef.current?.querySelectorAll<HTMLButtonElement>('button') || []);
        if (!buttons.length) return;
        event.preventDefault();
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
      }
    };
    const handlePositionChange = () => updatePosition();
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
          {workMode && <div role="group" aria-label="工作模式">
            {(['generate', 'discuss'] as const).map(mode => (
              <button key={mode} role="menuitemradio" aria-checked={mode === workMode}
                onClick={() => { onWorkModeChange?.(mode); close(); }}>
                {mode === 'generate' ? <Presentation size={16}/> : <MessagesSquare size={16}/>}
                {mode === 'generate' ? '生成课件' : '对话模式'}
                {workMode === mode && <Check size={14}/>}
              </button>
            ))}
          </div>}
          {!discussing && <div className={workMode ? 'nv-work-tiers' : 'aug-tier-list'} role="group" aria-label="生成档位">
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
