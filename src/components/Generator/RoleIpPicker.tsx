import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Sparkles, X } from 'lucide-react';
import { IP_ROLES, IP_STAGE_LABELS, type IpRoleSpec, type IpStage } from '../../data/videoCourseware/ipRoles';
import './roleIpPicker.css';

interface RoleIpPickerProps {
  disabled?: boolean;
  selected?: { roleId: IpRoleSpec['id']; stage: IpStage } | null;
  onSelect: (value: { roleId: IpRoleSpec['id']; stage: IpStage } | null) => void;
}

export default function RoleIpPicker({ disabled, selected, onSelect }: RoleIpPickerProps) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<IpStage>(selected?.stage || 'lower');
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const currentRole = selected ? IP_ROLES.find(r => r.id === selected.roleId) : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`rip-trigger ${selected ? 'is-selected' : ''}`}
        disabled={disabled}
        onClick={() => { setStage(selected?.stage || 'lower'); setOpen(true); }}
        title="指定官方 IP 角色与学段"
      >
        <Sparkles size={14} />
        <span>{currentRole ? `${currentRole.name}·${IP_STAGE_LABELS[selected!.stage]}` : '角色 IP'}</span>
      </button>

      {open && createPortal(
        <div className="rip-mask" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <section className="rip-modal" role="dialog" aria-modal="true" aria-label="选择官方角色 IP">
            <header className="rip-header">
              <div>
                <strong>选择官方角色 IP</strong>
                <small>仅按选中角色或别名精确匹配，只写“一只小象”不会误认布布</small>
              </div>
              <button type="button" className="rip-close" onClick={() => setOpen(false)} aria-label="关闭"><X size={18} /></button>
            </header>

            <div className="rip-stage-bar">
              <span>学段：</span>
              {(['preschool', 'lower', 'upper'] as IpStage[]).map(st => (
                <button
                  key={st}
                  type="button"
                  className={stage === st ? 'is-active' : ''}
                  onClick={() => setStage(st)}
                >
                  {IP_STAGE_LABELS[st]}
                </button>
              ))}
            </div>

            <div className="rip-grid">
              {IP_ROLES.map(role => {
                const isSel = selected?.roleId === role.id && selected?.stage === stage;
                return (
                  <button
                    key={role.id}
                    type="button"
                    className={`rip-card ${isSel ? 'is-selected' : ''}`}
                    onClick={() => { onSelect({ roleId: role.id, stage }); setOpen(false); }}
                  >
                    <img src={role.views[stage].front} alt={role.name} />
                    <div className="rip-copy">
                      <div className="rip-name">
                        <b>{role.name}</b>
                        <span className="rip-sys">{role.system}</span>
                        {isSel && <Check size={14} className="rip-check" />}
                      </div>
                      <span className={`rip-status ${role.voiceStatus === 'ready' ? 'ok' : 'warn'}`}>{role.voiceStatusLabel}</span>
                      <p>{role.voiceNote}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <footer className="rip-footer">
              <span>未选择角色时默认不主动强加官方 IP。</span>
              <div>
                {selected && <button type="button" className="rip-btn" onClick={() => { onSelect(null); setOpen(false); }}>清除选择</button>}
                <button type="button" className="rip-btn" onClick={() => setOpen(false)}>取消</button>
              </div>
            </footer>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
