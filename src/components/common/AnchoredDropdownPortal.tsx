import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface AnchoredDropdownPortalProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  onClose: () => void;
  children: React.ReactNode;
  minWidth?: number;
  maxWidth?: number;
  preferredHeight?: number;
  matchAnchorWidth?: boolean;
  className?: string;
}

interface DropdownPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export const AnchoredDropdownPortal: React.FC<AnchoredDropdownPortalProps> = ({
  isOpen,
  anchorEl,
  onClose,
  children,
  minWidth = 340,
  maxWidth = 480,
  preferredHeight = 280,
  matchAnchorWidth = false,
  className = '',
}) => {
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<DropdownPosition | null>(null);

  const updatePosition = () => {
    if (!isOpen || !anchorEl || typeof window === 'undefined') {
      setPos(null);
      return;
    }

    const rect = anchorEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 8;

    const targetWidth = matchAnchorWidth
      ? Math.min(rect.width, viewportWidth - margin * 2)
      : Math.min(Math.max(rect.width, minWidth), maxWidth, viewportWidth - margin * 2);

    const left = Math.max(margin, Math.min(rect.left, viewportWidth - targetWidth - margin));

    const spaceBelow = viewportHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    // Prefer opening below if there is comfortable room (or more room below than above);
    // otherwise flip cleanly above the input so the user never has to scroll down.
    const openAbove = spaceBelow < Math.min(preferredHeight, 210) && spaceAbove > spaceBelow;

    if (openAbove) {
      setPos({
        left,
        width: targetWidth,
        bottom: viewportHeight - rect.top + 4,
        maxHeight: Math.max(140, Math.min(preferredHeight, spaceAbove - 4)),
      });
    } else {
      setPos({
        left,
        width: targetWidth,
        top: rect.bottom + 4,
        maxHeight: Math.max(140, Math.min(preferredHeight, spaceBelow - 4)),
      });
    }
  };

  useLayoutEffect(() => {
    if (!isOpen || !anchorEl) {
      setPos(null);
      return;
    }
    updatePosition();
  }, [isOpen, anchorEl, minWidth, maxWidth, preferredHeight, matchAnchorWidth]);

  useEffect(() => {
    if (!isOpen || !anchorEl) return;

    const handleReposition = () => updatePosition();
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (anchorEl.contains(target)) return;
      if (dropdownRef.current && dropdownRef.current.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, anchorEl, onClose]);

  if (!isOpen || !anchorEl || !pos || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={dropdownRef}
      style={{
        position: 'fixed',
        left: `${pos.left}px`,
        width: `${pos.width}px`,
        top: pos.top !== undefined ? `${pos.top}px` : undefined,
        bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
        maxHeight: `${pos.maxHeight}px`,
        zIndex: 9999,
      }}
      className={`overflow-y-auto bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-[#DCD6FE] dark:border-slate-700 py-1.5 ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};
